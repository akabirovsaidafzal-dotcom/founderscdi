import { and, asc, desc, eq, gte, inArray, lt, lte, ne, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { PlanTaskRef } from "./db/schema";
import { newId } from "./ids";
import { addDays, isoDay } from "./dates";
import { award } from "./points";
import { getSettings } from "./settings";
import { CATEGORY_LABEL } from "./tests/engine";
import { LISTENING_TYPES, WRITING_FOCUS } from "./weakness";
import { AREA_LABEL, AREAS, buildPlan, cefrForBand, shouldReplan, type Area, type PlannerInput, type Track } from "./planner";

/** Default skill for a question type when the student didn't say (listening-only types → listening). */
const CATEGORY_SKILL: Record<string, MainSkill> = Object.fromEntries(
  LISTENING_TYPES.filter((t) => ["MATCHING", "MAP_LABELING", "FORM_COMPLETION"].includes(t)).map((t) => [t, "listening" as MainSkill]),
);

/** Question types that have real practice material: a published drill, or practice tests containing that type. */
export async function drillSupply() {
  const db = await getDb();
  const drills = await db.select({ tags: schema.tests.tags }).from(schema.tests).where(and(eq(schema.tests.kind, "drill"), eq(schema.tests.status, "published")));
  const bank = await db
    .select({ types: schema.testVersions.questionTypes })
    .from(schema.tests)
    .innerJoin(schema.testVersions, eq(schema.testVersions.id, schema.tests.currentVersionId))
    .where(and(eq(schema.tests.kind, "test"), eq(schema.tests.status, "published"), eq(schema.tests.visibility, "practice")));
  return new Set([...drills.flatMap((d) => d.tags ?? []), ...bank.flatMap((b) => (b.types as string[] | null) ?? [])]);
}

/*
 * Personal plan engine — rules first, explainable always.
 * Every task stores a human-readable `reason`. Tasks reference *kinds* of work
 * ("an unseen reading passage", "a T/F/NG drill"), resolved to a concrete test only when
 * the student opens it — so plans keep working as the bank grows from 60 to 300+ tests.
 */

export type Questionnaire = {
  targetBand: number;
  examDate: string | null;
  goal: "university" | "work" | "immigration" | "personal";
  previousIelts: { listening: number; reading: number; writing: number } | null;
  selfLevel: "beginner" | "intermediate" | "upper" | "advanced";
  struggles: string[];
  dailyMinutes: number;
  days: number[]; // 0 = Sunday
  focus: "balanced" | "listening" | "reading" | "writing";
  /** Added later — optional so older plans stay valid. */
  weakTypes?: { reading?: string[]; listening?: string[] };
  writingFocus?: string[];
  age?: number;
  goals?: string[];
  /** Several skills can be the focus; "focus" keeps the first for older readers. */
  focusSkills?: MainSkill[];
  studyTimes?: ("morning" | "afternoon" | "evening" | "night")[];
  /** Added with the plan engine (optional so older plans stay valid). */
  track?: Track;
  /** Weeks available when there is no exam date. */
  weeks?: number | null;
  /** Band estimates from the placement check. */
  placement?: Partial<Record<"reading" | "listening" | "writing" | "vocabulary", number>>;
  weakest?: Area | null;
  /** Every area the student marked as weak (the first is `weakest`). Optional so older plans stay valid. */
  weakAreas?: Area[];
};

const SELF_LEVEL_BAND = { beginner: 4.5, intermediate: 5.5, upper: 6.0, advanced: 6.5 } as const;
type MainSkill = "listening" | "reading" | "writing";
const SKILLS: MainSkill[] = ["listening", "reading", "writing"];


/** Most recent evidence per skill: mean of the last two full-test bands, else projected part bands. */
export async function measuredBands(studentId: string) {
  const db = await getDb();
  const rows = await db
    .select({ skill: schema.attempts.skill, band: schema.attempts.band, scopeKey: schema.attempts.scopeKey })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), inArray(schema.attempts.status, ["submitted", "auto_submitted"]), sql`${schema.attempts.band} is not null`))
    .orderBy(desc(schema.attempts.submittedAt))
    .limit(60);
  const out: Record<MainSkill, number | null> = { listening: null, reading: null, writing: null };
  for (const s of SKILLS) {
    const full = rows.filter((r) => r.skill === s && r.scopeKey === "full").slice(0, 2);
    const any = rows.filter((r) => r.skill === s).slice(0, 3);
    const pick = full.length ? full : any;
    if (pick.length) out[s] = Math.round((pick.reduce((a, r) => a + Number(r.band), 0) / pick.length) * 2) / 2;
  }
  return out;
}

export async function weakCategories(studentId: string, min = 4) {
  const db = await getDb();
  const rows = await db
    .select({ result: schema.attempts.result })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), inArray(schema.attempts.status, ["submitted", "auto_submitted"])))
    .orderBy(desc(schema.attempts.submittedAt))
    .limit(30);
  const agg: Record<string, { c: number; t: number }> = {};
  for (const r of rows) {
    const by = (r.result as { byCategory?: Record<string, { correct: number; total: number }> } | null)?.byCategory ?? {};
    for (const [k, v] of Object.entries(by)) {
      agg[k] ??= { c: 0, t: 0 };
      agg[k].c += v.correct;
      agg[k].t += v.total;
    }
  }
  return Object.entries(agg)
    .filter(([, v]) => v.t >= min)
    .map(([k, v]) => ({ category: k, accuracy: v.c / v.t, total: v.t }))
    .sort((a, b) => a.accuracy - b.accuracy);
}

/** Everything the engine needs, from real data: measured bands, placement, questionnaire, due vocabulary, available drills. */
async function plannerInput(studentId: string, q: Questionnaire, today: string): Promise<{ input: PlannerInput; rationale: string[]; levels: Record<string, number> }> {
  const measured = await measuredBands(studentId);
  const weak = await weakCategories(studentId);
  const self = SELF_LEVEL_BAND[q.selfLevel] ?? 5.5;
  const levels: Record<string, number> = {};
  const rationale: string[] = [];
  for (const sk of [...SKILLS, "vocabulary"] as const) {
    const m = sk === "vocabulary" ? null : measured[sk];
    const placed = q.placement?.[sk];
    const prev = sk === "vocabulary" ? undefined : q.previousIelts?.[sk];
    levels[sk] = m ?? placed ?? prev ?? self - (sk === "writing" ? 0.5 : 0);
    rationale.push(
      `${cap(sk)} baseline ${levels[sk].toFixed(1)}: ${m !== null && m !== undefined ? "from your recent tests" : placed !== undefined ? "from your placement check" : prev ? "from your previous IELTS result" : "estimated from your self-assessment (your first tests will sharpen this)"}.`,
    );
  }
  const db = await getDb();
  const [{ due }] = await db
    .select({ due: sql<number>`count(*)::int` })
    .from(schema.vocabProgress)
    .where(and(eq(schema.vocabProgress.studentId, studentId), sql`${schema.vocabProgress.nextDueAt} <= now()`));

  // question-type drills: measured weaknesses first, then the questionnaire; only types with real material
  const available = await drillSupply();
  const measuredWeak = weak.filter((w) => w.accuracy < 0.65).map((w) => w.category);
  const readWanted = [...new Set([...measuredWeak, ...(q.weakTypes?.reading ?? []), ...q.struggles])].filter((c) => available.has(c) && c in CATEGORY_LABEL && CATEGORY_SKILL[c] !== "listening");
  const listenWanted = [...new Set([...measuredWeak, ...(q.weakTypes?.listening ?? [])])].filter((c) => available.has(c) && c in CATEGORY_LABEL);
  if (readWanted.length || listenWanted.length) rationale.push(`Drills target: ${[...new Set([...readWanted, ...listenWanted])].map((c) => CATEGORY_LABEL[c]).join(", ")}.`);
  if (q.writingFocus?.length) rationale.push(`Writing focus: ${q.writingFocus.map((w) => WRITING_FOCUS[w] ?? w).join(", ")}.`);

  const weakest: Area | null = q.weakest ?? q.focusSkills?.[0] ?? (q.focus !== "balanced" ? q.focus : null) ?? (q.struggles.includes("VOCABULARY") ? "vocabulary" : null);
  const input: PlannerInput = {
    today,
    examDate: q.examDate && q.examDate >= today ? q.examDate : null,
    weeks: q.weeks ?? 12,
    dailyMinutes: q.dailyMinutes,
    studyDays: q.days.length ? q.days : [1, 2, 3, 4, 5, 6],
    target: q.targetBand,
    levels: levels as PlannerInput["levels"],
    weakest,
    weakAreas: q.weakAreas ?? (weakest ? [weakest] : []),
    vocabDue: Number(due),
    drills: { reading: readWanted.slice(0, 4), listening: listenWanted.slice(0, 3) },
    labels: CATEGORY_LABEL,
    typingBand: Math.min(9, Math.ceil(q.targetBand)),
  };
  return { input, rationale, levels };
}

const taskRows = (planId: string, studentId: string, days: ReturnType<typeof buildPlan>["days"], pts: number) =>
  days.flatMap(({ day, tasks }) =>
    tasks.map((t, i) => ({ id: newId("tsk"), planId, studentId, dueDate: day, sort: i, title: t.title, skill: t.skill, ref: t.ref, reason: t.why, minutes: t.minutes, points: Math.max(5, Math.round((pts * t.minutes) / 20)) })),
  );

export async function generatePlan(studentId: string, q: Questionnaire, createdBy: string) {
  const db = await getDb();
  const s = await getSettings(db);
  const today = isoDay();
  const { input, rationale, levels } = await plannerInput(studentId, q, today);
  const built = buildPlan(input);
  const w1 = built.weeks[0];
  if (w1) rationale.push(`This week: ${AREAS.filter((a) => w1[a] > 0).map((a) => `${AREA_LABEL[a]} ${w1[a]} min`).join(" · ")}. More time goes where the gap to ${q.targetBand.toFixed(1)} is biggest.`);
  rationale.push(...built.notes);

  const [{ v }] = await db
    .select({ v: sql<number>`coalesce(max(${schema.plans.version}), 0)::int` })
    .from(schema.plans)
    .where(eq(schema.plans.studentId, studentId));

  const planId = newId("plan");
  await db.transaction(async (tx) => {
    await tx.update(schema.plans).set({ status: "archived" }).where(and(eq(schema.plans.studentId, studentId), eq(schema.plans.status, "active")));
    await tx.insert(schema.plans).values({
      id: planId,
      studentId,
      version: Number(v) + 1,
      questionnaire: q as unknown as Record<string, unknown>,
      baseline: levels,
      targetBand: q.targetBand,
      startDate: today,
      endDate: built.end,
      dailyMinutes: q.dailyMinutes,
      rationale,
      createdBy,
    });
    const rows = taskRows(planId, studentId, built.days, s.points.planTask);
    for (let i = 0; i < rows.length; i += 200) await tx.insert(schema.planTasks).values(rows.slice(i, i + 200));
    await tx
      .update(schema.users)
      .set({ onboarded: true, targetBand: q.targetBand, examDate: q.examDate })
      .where(eq(schema.users.id, studentId));
  });
  return planId;
}

/** Marker on tasks that a re-plan replaced (kept in the database, hidden from the map and the plan). */
export const REPLANNED = "replanned";

/**
 * Adaptive re-plan, in place: when two or more study days were missed, or a measured band moved by
 * half a band, the rest of the plan is rebuilt from today with the same end date. Nothing is deleted:
 * missed tasks become "skipped", replaced future tasks are marked and hidden. Completed tasks,
 * points and streaks are untouched.
 */
export async function maybeReplan(studentId: string, adjust?: Partial<Questionnaire>) {
  const plan = await activePlan(studentId);
  if (!plan) return null;
  const db = await getDb();
  const today = isoDay();
  const tasks = await db
    .select({ dueDate: schema.planTasks.dueDate, status: schema.planTasks.status })
    .from(schema.planTasks)
    .where(and(eq(schema.planTasks.planId, plan.id), sql`coalesce(${schema.planTasks.completedRef}, '') <> ${REPLANNED}`));
  const measured = await measuredBands(studentId);
  const r = adjust ? { replan: true as const, reason: "adjusted" as const } : shouldReplan({ tasks, today, baseline: plan.baseline as Partial<Record<Area, number>>, measured });
  if (!r.replan) return null;

  const q = { ...(plan.questionnaire as unknown as Questionnaire), ...adjust };
  const s = await getSettings(db);
  // a day the student has already started keeps its own tasks; the new plan begins tomorrow
  const startedToday = (await db.select({ id: schema.planTasks.id }).from(schema.planTasks).where(and(eq(schema.planTasks.planId, plan.id), eq(schema.planTasks.dueDate, today), eq(schema.planTasks.status, "done"))).limit(1)).length > 0;
  const from = startedToday ? addDays(today, 1) : today;
  const { input, levels } = await plannerInput(studentId, q, from);
  const built = buildPlan({ ...input, examDate: null, weeks: null, end: plan.endDate > from ? plan.endDate : addDays(from, 6) });
  const note =
    r.reason === "missed"
      ? `Welcome back: on ${today} the plan was reshuffled from today, same finish line.`
      : r.reason === "adjusted"
        ? `On ${today} you adjusted the plan (${q.dailyMinutes} min a day); the rest was rebuilt to match.`
        : `Your results moved, so on ${today} the plan was rebalanced to match.`;
  await db.transaction(async (tx) => {
    await tx
      .update(schema.planTasks)
      .set({ status: "skipped", completedRef: "missed" })
      .where(and(eq(schema.planTasks.planId, plan.id), eq(schema.planTasks.status, "todo"), lt(schema.planTasks.dueDate, today)));
    await tx
      .update(schema.planTasks)
      .set({ status: "skipped", completedRef: REPLANNED })
      .where(and(eq(schema.planTasks.planId, plan.id), eq(schema.planTasks.status, "todo"), gte(schema.planTasks.dueDate, from), ne(schema.planTasks.source, "teacher")));
    const rows = taskRows(plan.id, studentId, built.days, s.points.planTask);
    for (let i = 0; i < rows.length; i += 200) await tx.insert(schema.planTasks).values(rows.slice(i, i + 200));
    await tx
      .update(schema.plans)
      .set({ baseline: levels, endDate: built.end, rationale: [...(plan.rationale ?? []), note], ...(adjust ? { questionnaire: q as unknown as Record<string, unknown>, dailyMinutes: q.dailyMinutes, targetBand: q.targetBand } : {}) })
      .where(eq(schema.plans.id, plan.id));
  });
  return { reason: r.reason, note };
}

/** Upcoming milestone: share of the vocabulary at the target's CEFR level that is learned (box 3+). */
export async function vocabMilestone(studentId: string, target: number) {
  const db = await getDb();
  const level = cefrForBand(target);
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(schema.vocabWords).where(eq(schema.vocabWords.level, level));
  if (!Number(total)) return null;
  const [{ known }] = await db
    .select({ known: sql<number>`count(*)::int` })
    .from(schema.vocabProgress)
    .innerJoin(schema.vocabWords, eq(schema.vocabWords.id, schema.vocabProgress.wordId))
    .where(and(eq(schema.vocabProgress.studentId, studentId), eq(schema.vocabWords.level, level), gte(schema.vocabProgress.box, 3)));
  return { label: `Band ${target.toFixed(1)} vocabulary (${level})`, pct: Math.round((Number(known) / Number(total)) * 100) };
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export async function activePlan(studentId: string) {
  const db = await getDb();
  const [plan] = await db
    .select()
    .from(schema.plans)
    .where(and(eq(schema.plans.studentId, studentId), eq(schema.plans.status, "active")))
    .limit(1);
  return plan ?? null;
}

export async function tasksBetween(studentId: string, from: string, to: string) {
  const db = await getDb();
  const plan = await activePlan(studentId);
  if (!plan) return [];
  return db
    .select()
    .from(schema.planTasks)
    .where(and(eq(schema.planTasks.planId, plan.id), gte(schema.planTasks.dueDate, from), lte(schema.planTasks.dueDate, to), sql`coalesce(${schema.planTasks.completedRef}, '') <> ${REPLANNED}`))
    .orderBy(asc(schema.planTasks.dueDate), asc(schema.planTasks.sort));
}

async function markDone(task: typeof schema.planTasks.$inferSelect, ref: string) {
  const db = await getDb();
  const [u] = await db
    .update(schema.planTasks)
    .set({ status: "done", completedAt: new Date(), completedRef: ref })
    .where(and(eq(schema.planTasks.id, task.id), eq(schema.planTasks.status, "todo")))
    .returning();
  if (u) await award(task.studentId, task.points, "plan_task", task.id, task.title);
  return Boolean(u);
}

/** Find the earliest open task this activity satisfies (today or overdue first, else the next two days). */
async function findOpenTask(studentId: string, match: (r: PlanTaskRef) => boolean) {
  const db = await getDb();
  const plan = await activePlan(studentId);
  if (!plan) return null;
  const horizon = addDays(isoDay(), 2);
  const open = await db
    .select()
    .from(schema.planTasks)
    .where(and(eq(schema.planTasks.planId, plan.id), eq(schema.planTasks.status, "todo"), lte(schema.planTasks.dueDate, horizon)))
    .orderBy(asc(schema.planTasks.dueDate), asc(schema.planTasks.sort));
  return open.find((t) => match(t.ref)) ?? null;
}

export async function completeMatchingPlanTasks(studentId: string, attempt: typeof schema.attempts.$inferSelect) {
  const db = await getDb();
  const [test] = await db.select().from(schema.tests).where(eq(schema.tests.id, attempt.testId));
  const scope = attempt.scopeKey;
  const task = await findOpenTask(studentId, (r) => {
    if (r.kind === "drill") {
      if (test?.kind === "drill") return (test.tags ?? []).includes(r.questionType);
      // bank drills store the question category in the scope label
      return attempt.scope.kind === "questions" && attempt.scope.label === r.questionType;
    }
    if (r.kind !== "test" || r.skill !== attempt.skill) return false;
    if (r.testId && r.testId !== attempt.testId) return false;
    if (r.scope === "full") return scope === "full";
    if (r.scope === "part") return scope.startsWith("part:") || scope === "full";
    if (r.scope === "task") return scope.startsWith("task:") || scope === "full";
    return false;
  });
  if (task) await markDone(task, attempt.id);
}

export async function completePlanActivity(studentId: string, kind: "vocab" | "typing" | "review" | "library", ref: string) {
  const task = await findOpenTask(studentId, (r) => r.kind === kind);
  if (task) return markDone(task, ref);
  return false;
}

/** Where a plan task sends the student. Test tasks resolve to the next unseen test of that type. */
export async function resolveTaskHref(studentId: string, t: typeof schema.planTasks.$inferSelect): Promise<string> {
  const r = t.ref;
  if (r.kind === "vocab") return r.unitSlug ? `/student/vocabulary/${r.unitSlug}?mode=${r.mode ?? "flashcards"}&task=${t.id}` : `/student/vocabulary?task=${t.id}`;
  if (r.kind === "typing") return `/student/typing?band=${r.band ?? 7}&task=${t.id}`;
  if (r.kind === "review") return `/student/history?task=${t.id}`;
  if (r.kind === "library") return `/student/library`;
  if (r.kind === "drill") return `/student/drills/${r.questionType}?task=${t.id}`;
  const testId = r.testId ?? (await nextUnseenTest(studentId, r.skill, r.scope === "full" ? "full" : `${r.scope}:${r.part ?? 1}`));
  if (!testId) return `/student/tests?skill=${r.skill}`;
  const scope = r.scope === "full" ? "full" : `${r.scope}:${r.part ?? 1}`;
  return `/student/tests/${testId}/start?scope=${scope}&task=${t.id}`;
}

export async function nextUnseenTest(studentId: string, skill: string, scopeKeyWanted: string) {
  const db = await getDb();
  const tests = await db
    .select({ id: schema.tests.id })
    .from(schema.tests)
    .where(and(eq(schema.tests.skill, skill as "reading"), eq(schema.tests.kind, "test"), eq(schema.tests.status, "published"), eq(schema.tests.visibility, "practice")))
    .orderBy(asc(schema.tests.number));
  if (!tests.length) return null;
  const done = await db
    .select({ testId: schema.attempts.testId, scopeKey: schema.attempts.scopeKey })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), eq(schema.attempts.skill, skill as "reading")));
  const seen = new Set(done.filter((d) => d.scopeKey === scopeKeyWanted || d.scopeKey === "full").map((d) => d.testId));
  return (tests.find((t) => !seen.has(t.id)) ?? tests[Math.floor(Math.random() * tests.length)]).id;
}
