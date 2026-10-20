import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { AttemptScope } from "./db/schema";
import { newId } from "./ids";
import { applyScope, scopeDuration, scopeKey, scoreAttempt } from "./tests/engine";
import type { Answers, AttemptResult, TestContent } from "./tests/types";
import { getSettings } from "./settings";
import { award } from "./points";
import { notify } from "./audit";
import { completeMatchingPlanTasks } from "./plan";
import { requestWritingAssessment } from "./writing";
import { after } from "next/server";
import { VipRequired, assertCanStart } from "./tier";
import { isoDay } from "./dates";

export class AttemptError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

type StartInput = { testId: string; scope: AttemptScope; mode?: "exam" | "practice" | "mock" | "drill"; assignmentId?: string | null };

/** Can this student open this test right now? Returns the assignment when access comes from one. */
export async function checkAccess(studentId: string, testId: string, assignmentId?: string | null) {
  const db = await getDb();
  const [test] = await db.select().from(schema.tests).where(eq(schema.tests.id, testId));
  if (!test || test.status !== "published") throw new AttemptError("This test is not available.", 404);
  if (assignmentId) {
    const [a] = await db.select().from(schema.assignments).where(eq(schema.assignments.id, assignmentId));
    const [link] = await db
      .select()
      .from(schema.assignmentStudents)
      .where(and(eq(schema.assignmentStudents.assignmentId, assignmentId), eq(schema.assignmentStudents.studentId, studentId)));
    if (!a || !link || a.archived) throw new AttemptError("This assignment is not available to you.", 403);
    if (!a.items.some((i) => i.testId === testId)) throw new AttemptError("This test is not part of the assignment.", 403);
    const now = Date.now();
    if (a.opensAt && now < new Date(a.opensAt).getTime()) throw new AttemptError("This exam has not opened yet.", 403);
    if (a.kind === "exam_mock" && a.dueAt && now > new Date(a.dueAt).getTime()) throw new AttemptError("This exam window has closed.", 403);
    return { test, assignment: a };
  }
  if (test.visibility === "mock_only") throw new AttemptError("This test is only available as an assigned exam mock.", 403);
  return { test, assignment: null };
}

export async function startAttempt(studentId: string, input: StartInput) {
  const db = await getDb();
  await finalizeExpired(studentId);
  const { test, assignment } = await checkAccess(studentId, input.testId, input.assignmentId);
  const [me] = await db.select({ id: schema.users.id, role: schema.users.role, tier: schema.users.tier }).from(schema.users).where(eq(schema.users.id, studentId));
  try {
    await assertCanStart(me, test, { assignment, scopeKind: (input.scope ?? { kind: "full" }).kind });
  } catch (e) {
    if (e instanceof VipRequired) throw new AttemptError(e.message, 403);
    throw e;
  }
  if (!test.currentVersionId) throw new AttemptError("This test has no published version.", 409);
  const [version] = await db.select().from(schema.testVersions).where(eq(schema.testVersions.id, test.currentVersionId));
  const content = version.content as TestContent;

  // Exam mocks: one attempt per section, sections in order.
  if (assignment?.kind === "exam_mock") {
    const prior = await db
      .select()
      .from(schema.attempts)
      .where(and(eq(schema.attempts.studentId, studentId), eq(schema.attempts.assignmentId, assignment.id)));
    if (prior.some((p) => p.testId === test.id && p.status !== "in_progress"))
      throw new AttemptError("You have already completed this section of the exam.", 409);
    const live = prior.find((p) => p.testId === test.id && p.status === "in_progress");
    if (live) return live;
  }

  const scope = input.scope ?? { kind: "full" };
  const minutes = assignment?.durationOverrideMin && scope.kind === "full" ? assignment.durationOverrideMin : scopeDuration(content, scope);
  const now = new Date();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), eq(schema.attempts.testId, test.id)));

  const mode = assignment?.kind === "exam_mock" ? "mock" : test.kind === "drill" || scope.kind === "questions" ? "drill" : input.mode ?? (scope.kind === "full" ? "exam" : "practice");
  const [row] = await db
    .insert(schema.attempts)
    .values({
      id: newId("att"),
      studentId,
      testId: test.id,
      versionId: version.id,
      skill: test.skill,
      scope,
      scopeKey: scopeKey(scope),
      mode,
      assignmentId: assignment?.id ?? null,
      startedAt: now,
      deadlineAt: new Date(now.getTime() + minutes * 60_000),
      attemptNo: Number(n) + 1,
    })
    .returning();

  if (assignment) {
    await db
      .update(schema.assignmentStudents)
      .set({ status: "started", startedAt: now })
      .where(
        and(
          eq(schema.assignmentStudents.assignmentId, assignment.id),
          eq(schema.assignmentStudents.studentId, studentId),
          eq(schema.assignmentStudents.status, "assigned"),
        ),
      );
  }
  return row;
}

export async function loadAttempt(attemptId: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, attemptId));
  if (!a) return null;
  const [v] = await db.select().from(schema.testVersions).where(eq(schema.testVersions.id, a.versionId));
  const [t] = await db.select().from(schema.tests).where(eq(schema.tests.id, a.testId));
  const full = v.content as TestContent;
  return { attempt: a, test: t, version: v, full, content: applyScope(full, a.scope) };
}

type SavePayload = { answers?: Answers; annotations?: unknown[]; flags?: string[]; violation?: boolean };

export async function saveProgress(attemptId: string, studentId: string, p: SavePayload) {
  const db = await getDb();
  const [a] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, attemptId));
  if (!a || a.studentId !== studentId) throw new AttemptError("Attempt not found.", 404);
  if (a.status !== "in_progress") {
    // annotations (notes / highlights) stay editable after submission for review
    if (p.annotations) await db.update(schema.attempts).set({ annotations: p.annotations }).where(eq(schema.attempts.id, attemptId));
    return { status: a.status };
  }
  const s = await getSettings(db);
  const late = Date.now() > new Date(a.deadlineAt).getTime() + s.exam.gracePeriodSec * 1000;
  if (late) {
    await submitAttempt(attemptId, studentId, { auto: true });
    return { status: "auto_submitted" };
  }
  const [row] = await db
    .update(schema.attempts)
    .set({
      ...(p.answers ? { answers: p.answers as Record<string, unknown> } : {}),
      ...(p.annotations ? { annotations: p.annotations } : {}),
      ...(p.flags ? { flags: p.flags } : {}),
      ...(p.violation ? { violations: sql`${schema.attempts.violations} + 1` } : {}),
    })
    .where(eq(schema.attempts.id, attemptId))
    .returning({ violations: schema.attempts.violations });
  // leaving the exam screen: two warnings, the third time the attempt ends with a score of 0
  if (p.violation && s.exam.requireFullscreen && row.violations >= MAX_VIOLATIONS) {
    await submitAttempt(attemptId, studentId, { forfeit: true });
    return { status: "forfeited", violations: row.violations };
  }
  return { status: "in_progress", violations: row.violations };
}

export const MAX_VIOLATIONS = 3;

export async function submitAttempt(
  attemptId: string,
  studentId: string,
  opts: { answers?: Answers; annotations?: unknown[]; auto?: boolean; forfeit?: boolean } = {},
) {
  const db = await getDb();
  const loaded = await loadAttempt(attemptId);
  if (!loaded || loaded.attempt.studentId !== studentId) throw new AttemptError("Attempt not found.", 404);
  const { attempt, content, test } = loaded;
  if (attempt.status !== "in_progress") return attempt;

  const s = await getSettings(db);
  const deadline = new Date(attempt.deadlineAt).getTime();
  const now = Date.now();
  // answers sent after the deadline (+grace) are ignored; the last autosave counts
  const acceptIncoming = now <= deadline + s.exam.gracePeriodSec * 1000;
  const answers = (opts.answers && acceptIncoming ? opts.answers : attempt.answers) as Answers;

  const result: AttemptResult = scoreAttempt(content, answers);
  const forfeit = Boolean(opts.forfeit);
  const status = forfeit ? "forfeited" : opts.auto || now > deadline ? "auto_submitted" : "submitted";
  const submittedAt = new Date(Math.min(now, deadline + s.exam.gracePeriodSec * 1000));
  const timeSpentSec = Math.max(1, Math.round((submittedAt.getTime() - new Date(attempt.startedAt).getTime()) / 1000));

  // conditional update = no double submission even if two requests race
  const [updated] = await db
    .update(schema.attempts)
    .set({
      status,
      submittedAt,
      answers: answers as Record<string, unknown>,
      ...(opts.annotations ? { annotations: opts.annotations } : {}),
      result,
      rawScore: forfeit ? 0 : result.raw,
      maxScore: result.max,
      band: forfeit ? (result.band === null ? null : 0) : result.band,
      timeSpentSec,
    })
    .where(and(eq(schema.attempts.id, attemptId), eq(schema.attempts.status, "in_progress")))
    .returning();
  if (!updated) {
    const [cur] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, attemptId));
    return cur;
  }

  if (attempt.assignmentId) await updateAssignmentStatus(attempt.assignmentId, studentId);
  if (forfeit) return updated;

  await rewardAttempt(updated, test.kind, s.points);
  await completeMatchingPlanTasks(studentId, updated);
  if (updated.skill === "writing") after(() => requestWritingAssessment(updated.id).catch((e) => console.error("writing assessment", e)));
  return updated;
}

async function rewardAttempt(a: typeof schema.attempts.$inferSelect, kind: string, rules: Awaited<ReturnType<typeof getSettings>>["points"]) {
  const db = await getDb();
  if (kind === "drill" || a.mode === "drill") {
    await award(a.studentId, rules.drillCompleted, "drill", `${a.testId}:${a.scopeKey}`);
    return;
  }
  const full = a.scopeKey === "full";
  await award(a.studentId, full ? rules.firstCompletionFull : rules.firstCompletionPart, "first_completion", `${a.testId}:${a.scopeKey}`);
  // Personal best: each new half-band level per skill pays once — repeating the same test can't farm points.
  if (a.band !== null && a.band !== undefined && full && a.skill !== "writing") {
    const [best] = await db
      .select({ best: sql<number | null>`max(${schema.attempts.band})` })
      .from(schema.attempts)
      .where(
        and(
          eq(schema.attempts.studentId, a.studentId),
          eq(schema.attempts.skill, a.skill),
          eq(schema.attempts.scopeKey, "full"),
          inArray(schema.attempts.status, ["submitted", "auto_submitted"]),
          sql`${schema.attempts.id} <> ${a.id}`,
        ),
      );
    const prev = best?.best === null || best?.best === undefined ? null : Number(best.best);
    if (prev !== null && a.band >= prev + 0.5) {
      const ok = await award(a.studentId, rules.improvement, "improvement", `${a.skill}:${a.band}`, `New personal best: ${a.skill} ${a.band}`);
      if (ok)
        await notify(a.studentId, {
          kind: "achievement",
          title: `New personal best in ${a.skill}: ${a.band.toFixed(1)}`,
          body: `Up from ${prev.toFixed(1)}. +${rules.improvement} IELTSPoints.`,
          link: `/student/history/${a.id}`,
        });
    }
  }
  // streak bonus: first submission of the day
  await award(a.studentId, rules.dailyStreak, "streak", isoDay());
}

export async function updateAssignmentStatus(assignmentId: string, studentId: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.assignments).where(eq(schema.assignments.id, assignmentId));
  if (!a) return;
  const atts = await db
    .select()
    .from(schema.attempts)
    .where(and(eq(schema.attempts.assignmentId, assignmentId), eq(schema.attempts.studentId, studentId)));
  const done = a.items.every((it) => atts.some((x) => x.testId === it.testId && x.status !== "in_progress"));
  if (done) {
    await db
      .update(schema.assignmentStudents)
      .set({ status: "submitted", submittedAt: new Date() })
      .where(and(eq(schema.assignmentStudents.assignmentId, assignmentId), eq(schema.assignmentStudents.studentId, studentId)));
    if (a.kind === "exam_mock" && !atts.some((x) => x.status === "forfeited")) {
      const s = await getSettings(db);
      await award(studentId, s.points.mockCompleted, "mock", assignmentId, a.title);
    }
  }
}

/** Auto-submit every in-progress attempt whose time has run out (lazy, called on reads + by cron). */
export async function finalizeExpired(studentId?: string) {
  const db = await getDb();
  const s = await getSettings(db);
  const cutoff = new Date(Date.now() - s.exam.gracePeriodSec * 1000);
  const rows = await db
    .select({ id: schema.attempts.id, studentId: schema.attempts.studentId })
    .from(schema.attempts)
    .where(
      and(
        eq(schema.attempts.status, "in_progress"),
        lt(schema.attempts.deadlineAt, cutoff),
        ...(studentId ? [eq(schema.attempts.studentId, studentId)] : []),
      ),
    )
    .limit(50);
  for (const r of rows) {
    try {
      await submitAttempt(r.id, r.studentId, { auto: true });
    } catch (e) {
      console.error("finalize failed", r.id, e);
    }
  }
  return rows.length;
}

export async function recentAttempts(studentId: string, limit = 10) {
  const db = await getDb();
  return db
    .select({
      id: schema.attempts.id,
      testId: schema.attempts.testId,
      skill: schema.attempts.skill,
      scope: schema.attempts.scope,
      scopeKey: schema.attempts.scopeKey,
      mode: schema.attempts.mode,
      status: schema.attempts.status,
      band: schema.attempts.band,
      rawScore: schema.attempts.rawScore,
      maxScore: schema.attempts.maxScore,
      startedAt: schema.attempts.startedAt,
      submittedAt: schema.attempts.submittedAt,
      attemptNo: schema.attempts.attemptNo,
      title: schema.tests.title,
      testKind: schema.tests.kind,
    })
    .from(schema.attempts)
    .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
    .where(eq(schema.attempts.studentId, studentId))
    .orderBy(desc(schema.attempts.startedAt))
    .limit(limit);
}
