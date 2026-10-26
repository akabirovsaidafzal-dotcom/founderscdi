import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { PlanTaskRef } from "./db/schema";
import { newId } from "./ids";
import { addDays, daysBetween, isoDay, weekday } from "./dates";
import { award } from "./points";
import { getSettings } from "./settings";
import { CATEGORY_LABEL } from "./tests/engine";
import { LISTENING_TYPES, WRITING_FOCUS } from "./weakness";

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
  speakingFocus?: string[];
  age?: number;
  goals?: string[];
  /** Several skills can be the focus; "focus" keeps the first for older readers. */
  focusSkills?: MainSkill[];
  studyTimes?: ("morning" | "afternoon" | "evening" | "night")[];
};

const SELF_LEVEL_BAND = { beginner: 4.5, intermediate: 5.5, upper: 6.0, advanced: 6.5 } as const;
type MainSkill = "listening" | "reading" | "writing";
const SKILLS: MainSkill[] = ["listening", "reading", "writing"];

type TaskDraft = { title: string; skill: string | null; ref: PlanTaskRef; reason: string; minutes: number; points: number };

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

export async function generatePlan(studentId: string, q: Questionnaire, createdBy: string) {
  const db = await getDb();
  const s = await getSettings(db);
  const measured = await measuredBands(studentId);
  const weak = await weakCategories(studentId);

  const baseline: Record<MainSkill, number> = { listening: 5.5, reading: 5.5, writing: 5.5 };
  const rationale: string[] = [];
  for (const sk of SKILLS) {
    const m = measured[sk];
    const prev = q.previousIelts?.[sk];
    baseline[sk] = m ?? prev ?? SELF_LEVEL_BAND[q.selfLevel] - (sk === "writing" ? 0.5 : 0);
    rationale.push(
      `${cap(sk)} baseline ${baseline[sk].toFixed(1)} — ${m !== null ? "from your recent tests" : prev ? "from your previous IELTS result" : "estimated from your self-assessment (a diagnostic test will sharpen this)"}.`,
    );
  }

  const today = isoDay();
  // at least 13 weeks (≈3 months) of study, up to 26 weeks when the exam is further away;
  // an exam sooner than that ends the plan on exam day
  const MIN_DAYS = 91;
  const MAX_DAYS = 182;
  const toExam = q.examDate ? daysBetween(today, q.examDate) : null;
  const end = toExam !== null && toExam > 6 ? (toExam < MIN_DAYS ? q.examDate! : addDays(today, Math.min(MAX_DAYS, toExam))) : addDays(today, MIN_DAYS);
  rationale.push(
    toExam !== null && toExam > 6 && toExam < MIN_DAYS
      ? `Your exam is in ${Math.round(toExam / 7)} weeks, so the plan runs until exam day.`
      : `A ${Math.round(daysBetween(today, end) / 7)}-week plan: enough time for real progress, with a full test every week to measure it.`,
  );
  const days = q.days.length ? q.days : [1, 2, 3, 4, 5, 6];

  // Weight each skill by its gap to the target (+ the student's chosen focus).
  const weights: Record<MainSkill, number> = { listening: 1, reading: 1, writing: 1 };
  for (const sk of SKILLS) {
    const gap = Math.max(0, q.targetBand - baseline[sk]);
    weights[sk] = 1 + gap * 2 + (q.focus === sk || q.focusSkills?.includes(sk) ? 1 : 0);
  }
  const ordered = [...SKILLS].sort((a, b) => weights[b] - weights[a]);
  rationale.push(
    `Time is weighted towards ${ordered[0]} (gap ${Math.max(0, q.targetBand - baseline[ordered[0]]).toFixed(1)}), then ${ordered[1]}, then ${ordered[2]}.`,
  );

  // Question-type weaknesses: measured accuracy first (weakest first), then the questionnaire,
  // each tied to the skill it was reported for. Only types with real practice material are planned.
  const available = await drillSupply();
  const typeSkill = new Map<string, MainSkill>();
  for (const c of q.weakTypes?.reading ?? []) typeSkill.set(c, "reading");
  for (const c of q.weakTypes?.listening ?? []) if (!typeSkill.has(c)) typeSkill.set(c, "listening");
  const struggleCats = [...new Set([...(q.weakTypes?.reading ?? []), ...(q.weakTypes?.listening ?? []), ...q.struggles])].filter((x) => x in CATEGORY_LABEL);
  const measuredWeak = weak.filter((w) => w.accuracy < 0.65).map((w) => w.category);
  const wanted = [...new Set([...measuredWeak, ...struggleCats])];
  const drillCats = wanted.filter((c) => available.has(c)).slice(0, 5);
  const missing = wanted.filter((c) => !available.has(c));
  if (drillCats.length)
    rationale.push(`Focus drills target: ${drillCats.map((c) => CATEGORY_LABEL[c]).join(", ")}${measuredWeak.length ? " (measured from your answers)" : " (from your questionnaire)"}.`);
  if (missing.length)
    rationale.push(`No practice material for ${missing.map((c) => CATEGORY_LABEL[c]).join(", ")} yet — these are covered inside full tests until your teacher adds drills.`);
  if (q.writingFocus?.length) rationale.push(`Writing focus: ${q.writingFocus.map((w) => WRITING_FOCUS[w] ?? w).join(", ")}.`);
  // how many times each weak type has already been planned — later drills get harder (timed, then a test part)
  const drillCount: Record<string, number> = {};
  if (q.studyTimes?.length) rationale.push(`Study time: ${q.studyTimes.join(", ")}.`);
  if (q.struggles.includes("VOCABULARY")) rationale.push("Daily vocabulary sessions because you flagged vocabulary as a weakness.");
  if (q.struggles.includes("TIME_MANAGEMENT")) rationale.push("Timed passage practice to build speed — you said you run out of time.");

  const tasksByDay: { day: string; tasks: TaskDraft[] }[] = [];
  let cursor = today;
  let dayIndex = 0;
  let rot = 0;
  const pts = s.points.planTask;

  while (cursor <= end) {
    const wd = weekday(cursor);
    if (days.includes(wd)) {
      const budget = q.dailyMinutes;
      const list: TaskDraft[] = [];
      const weekNo = Math.floor(daysBetween(today, cursor) / 7);
      let used = 0;
      const push = (t: TaskDraft) => {
        list.push(t);
        used += t.minutes;
      };

      // Weekly full test (rotates skills, weakest first) on the last study day of the week, from week 1.
      const lastStudyDay = Math.max(...days.filter((d) => d !== 0), 6);
      if (wd === lastStudyDay && weekNo >= 0) {
        const sk = ordered[weekNo % 3];
        push({
          title: `Full ${cap(sk)} test (exam conditions)`,
          skill: sk,
          ref: { kind: "test", skill: sk, scope: "full" },
          reason: `Weekly checkpoint: a full ${sk} test measures real progress towards ${q.targetBand.toFixed(1)}.`,
          minutes: sk === "listening" ? 35 : 60,
          points: pts * 2,
        });
      }

      while (used < budget - 5 && list.length < 4) {
        const sk = pickWeighted(weights, rot++);
        const remaining = budget - used;
        if (drillCats.length && rot % 4 === 1 && remaining >= 10) {
          // the weakest type comes up most often
          const cat = drillCats[Math.min(drillCats.length - 1, ((dayIndex + list.length) % (drillCats.length + 1)) % drillCats.length)];
          const n = (drillCount[cat] = (drillCount[cat] ?? 0) + 1);
          const stage = n <= 2 ? "guided" : n <= 4 ? "timed" : "check";
          const acc = weak.find((w) => w.category === cat)?.accuracy;
          const why = measuredWeak.includes(cat) ? `Your accuracy on ${CATEGORY_LABEL[cat]} is ${Math.round((acc ?? 0) * 100)}%.` : `You marked ${CATEGORY_LABEL[cat]} as difficult.`;
          push({
            title: `${stage === "guided" ? "Guided drill" : stage === "timed" ? "Timed drill" : "Progress check"}: ${CATEGORY_LABEL[cat]}`,
            skill: typeSkill.get(cat) ?? CATEGORY_SKILL[cat] ?? null,
            ref: { kind: "drill", questionType: cat },
            reason:
              stage === "guided"
                ? `${why} Work through one set slowly and read every explanation.`
                : stage === "timed"
                  ? `${why} Now do one set against the clock — about a minute per question.`
                  : `${why} Check that the improvement holds: aim for 80% or more.`,
            minutes: stage === "check" ? 15 : 10,
            points: pts,
          });
          continue;
        }
        if (sk === "reading" && remaining >= 20) {
          push({
            title: "Reading passage practice",
            skill: "reading",
            ref: { kind: "test", skill: "reading", scope: "part", part: (dayIndex % 3) + 1 },
            reason: `Reading ${baseline.reading.toFixed(1)} → ${q.targetBand.toFixed(1)}: one timed passage (20 min) builds accuracy and speed.`,
            minutes: 20,
            points: pts,
          });
        } else if (sk === "listening" && remaining >= 10) {
          push({
            title: "Listening part practice",
            skill: "listening",
            ref: { kind: "test", skill: "listening", scope: "part", part: (dayIndex % 4) + 1 },
            reason: `Listening ${baseline.listening.toFixed(1)} → ${q.targetBand.toFixed(1)}: one section at a time trains focus on a single context.`,
            minutes: 10,
            points: pts,
          });
        } else if (sk === "writing" && remaining >= 20) {
          const wf = q.writingFocus ?? [];
          const preferT1 = wf.includes("TASK1") && !wf.includes("TASK2");
          const t2 = remaining >= 40 && (preferT1 ? dayIndex % 3 === 0 : dayIndex % 2 === 0 || wf.includes("TASK2"));
          const crit = wf.find((w) => ["TA", "CC", "LR", "GRA"].includes(w));
          push({
            title: t2 ? "Writing Task 2 essay" : "Writing Task 1 report",
            skill: "writing",
            ref: { kind: "test", skill: "writing", scope: "task", part: t2 ? 2 : 1 },
            reason:
              (t2
                ? "Task 2 is worth twice as much as Task 1 — weekly essays are the fastest route to a higher writing band."
                : "Task 1 practice: describe trends and comparisons in 20 minutes.") + (crit ? ` Focus while writing: ${WRITING_FOCUS[crit]}.` : ""),
            minutes: t2 ? 40 : 20,
            points: pts,
          });
        } else if (remaining >= 10) {
          const vocab = q.struggles.includes("VOCABULARY") || dayIndex % 2 === 0;
          push(
            vocab
              ? {
                  title: "Vocabulary: flashcards + word in context",
                  skill: null,
                  ref: { kind: "vocab", mode: dayIndex % 3 === 0 ? "context" : "flashcards" },
                  reason: "Topic vocabulary lifts Lexical Resource in Writing and speeds up Reading.",
                  minutes: 10,
                  points: Math.round(pts / 2),
                }
              : {
                  title: "Typing practice (model essay)",
                  skill: null,
                  ref: { kind: "typing", band: Math.min(9, Math.ceil(q.targetBand)) },
                  reason: "Typing a model essay builds speed for the computer-delivered test and absorbs Band-level phrasing.",
                  minutes: 10,
                  points: Math.round(pts / 2),
                },
          );
        } else break;
      }
      if (dayIndex % 6 === 5)
        list.push({
          title: "Review your mistakes",
          skill: null,
          ref: { kind: "review" },
          reason: "Re-reading your own mistakes is the cheapest way to stop repeating them.",
          minutes: 10,
          points: Math.round(pts / 2),
        });
      tasksByDay.push({ day: cursor, tasks: list });
      dayIndex++;
    }
    cursor = addDays(cursor, 1);
  }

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
      baseline,
      targetBand: q.targetBand,
      startDate: today,
      endDate: end,
      dailyMinutes: q.dailyMinutes,
      rationale,
      createdBy,
    });
    const rows = tasksByDay.flatMap(({ day, tasks }) =>
      tasks.map((t, i) => ({ id: newId("tsk"), planId, studentId, dueDate: day, sort: i, ...t })),
    );
    for (let i = 0; i < rows.length; i += 200) await tx.insert(schema.planTasks).values(rows.slice(i, i + 200));
    await tx
      .update(schema.users)
      .set({ onboarded: true, targetBand: q.targetBand, examDate: q.examDate })
      .where(eq(schema.users.id, studentId));
  });
  return planId;
}

function pickWeighted(w: Record<MainSkill, number>, seed: number): MainSkill {
  const total = SKILLS.reduce((a, s) => a + w[s], 0);
  // deterministic low-discrepancy sequence so the plan is stable and evenly spread
  const x = ((seed * 0.6180339887) % 1) * total;
  let acc = 0;
  for (const s of SKILLS) {
    acc += w[s];
    if (x < acc) return s;
  }
  return "reading";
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
    .where(and(eq(schema.planTasks.planId, plan.id), gte(schema.planTasks.dueDate, from), lte(schema.planTasks.dueDate, to)))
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
