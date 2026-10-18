import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { addDays, isoDay } from "./dates";
import { CATEGORY_LABEL } from "./tests/engine";

/*
 * Progress engine.
 * Rules that keep the numbers honest:
 *  - bands from part/passage attempts are "projected" and weigh half as much as full tests
 *  - growth ("≈ +0.5 in Reading") is only reported with ≥2 comparable attempts in BOTH windows
 *  - repeating the same test is not treated as improvement: only first attempts of each test count
 *    towards the trend (repeats still appear in history)
 *  - AI writing scores are estimates; teacher/official scores take precedence
 */

export type Point = { at: string; band: number; weight: number; title: string; attemptId: string; full: boolean };
export type SkillTrend = {
  skill: "listening" | "reading" | "writing";
  points: Point[];
  latest: number | null;
  best: number | null;
  current: number | null; // weighted estimate from the last few attempts
  growth: { value: number; from: number; to: number; evidence: string } | null;
  growthNote: string;
};

type Row = {
  id: string;
  testId: string;
  skill: string;
  band: number | null;
  scopeKey: string;
  submittedAt: Date | null;
  attemptNo: number;
  title: string;
  result: unknown;
  mode: string;
};

async function loadRows(studentId: string, since?: Date): Promise<Row[]> {
  const db = await getDb();
  return db
    .select({
      id: schema.attempts.id,
      testId: schema.attempts.testId,
      skill: schema.attempts.skill,
      band: schema.attempts.band,
      scopeKey: schema.attempts.scopeKey,
      submittedAt: schema.attempts.submittedAt,
      attemptNo: schema.attempts.attemptNo,
      title: schema.tests.title,
      result: schema.attempts.result,
      mode: schema.attempts.mode,
    })
    .from(schema.attempts)
    .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
    .where(
      and(
        eq(schema.attempts.studentId, studentId),
        inArray(schema.attempts.status, ["submitted", "auto_submitted"]),
        ...(since ? [gte(schema.attempts.submittedAt, since)] : []),
      ),
    )
    .orderBy(asc(schema.attempts.submittedAt));
}

/** Writing bands come from assessments (official > teacher > ai). */
async function writingBands(studentId: string) {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.writingAssessments)
    .where(eq(schema.writingAssessments.studentId, studentId))
    .orderBy(desc(schema.writingAssessments.createdAt));
  const rank = { official: 3, teacher: 2, ai: 1 } as const;
  const best = new Map<string, { band: number; source: string; rank: number }>();
  for (const r of rows) {
    const key = `${r.attemptId}:${r.taskNumber}`;
    const cur = best.get(key);
    if (!cur || rank[r.source] > cur.rank) best.set(key, { band: r.band, source: r.source, rank: rank[r.source] });
  }
  const byAttempt = new Map<string, { t1: number | null; t2: number | null; source: string }>();
  for (const [key, v] of best) {
    const [att, task] = key.split(":");
    const e = byAttempt.get(att) ?? { t1: null, t2: null, source: v.source };
    if (task === "1") e.t1 = v.band;
    else e.t2 = v.band;
    if (rank[v.source as "ai"] < rank[e.source as "ai"]) e.source = v.source;
    byAttempt.set(att, e);
  }
  return byAttempt;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const half = (x: number) => Math.round(x * 2) / 2;

export async function skillTrends(studentId: string): Promise<SkillTrend[]> {
  const rows = await loadRows(studentId);
  const wb = await writingBands(studentId);
  const trends: SkillTrend[] = [];
  for (const skill of ["listening", "reading", "writing"] as const) {
    const pts: Point[] = [];
    const seenTest = new Set<string>();
    for (const r of rows) {
      if (r.skill !== skill || r.mode === "drill") continue;
      let band = r.band;
      if (skill === "writing") {
        const w = wb.get(r.id);
        if (!w) continue;
        const t1 = w.t1, t2 = w.t2;
        band = t1 !== null && t2 !== null ? half((t1 + 2 * t2) / 3) : (t2 ?? t1);
      }
      if (band === null || band === undefined) continue;
      const key = `${r.testId}:${r.scopeKey}`;
      const first = !seenTest.has(key);
      seenTest.add(key);
      if (!first) continue; // repeats don't count as growth evidence
      const full = r.scopeKey === "full";
      pts.push({ at: (r.submittedAt ?? new Date()).toISOString(), band: Number(band), weight: full ? 1 : 0.5, title: r.title, attemptId: r.id, full });
    }
    const latest = pts.length ? pts[pts.length - 1].band : null;
    const best = pts.length ? Math.max(...pts.map((p) => p.band)) : null;
    const lastFew = pts.slice(-4);
    const current = lastFew.length
      ? half(lastFew.reduce((a, p) => a + p.band * p.weight, 0) / lastFew.reduce((a, p) => a + p.weight, 0))
      : null;

    let growth: SkillTrend["growth"] = null;
    let growthNote = "";
    if (pts.length >= 4) {
      const k = Math.min(3, Math.floor(pts.length / 2));
      const early = pts.slice(0, k);
      const late = pts.slice(-k);
      const from = mean(early.map((p) => p.band));
      const to = mean(late.map((p) => p.band));
      const diff = to - from;
      growth = {
        value: Math.abs(diff) < 0.25 ? 0 : half(diff),
        from: half(from),
        to: half(to),
        evidence: `Average of your first ${k} vs last ${k} different ${skill} tests (${pts.length} in total; repeated tests excluded).`,
      };
    } else {
      growthNote = `Need ${4 - pts.length} more different ${skill} test${4 - pts.length === 1 ? "" : "s"} to measure growth reliably.`;
    }
    trends.push({ skill, points: pts, latest, best, current, growth, growthNote });
  }
  return trends;
}

export type CategoryStat = { category: string; label: string; correct: number; total: number; accuracy: number; recent: number | null; trend: number | null };

export async function categoryStats(studentId: string): Promise<CategoryStat[]> {
  const rows = await loadRows(studentId);
  const agg = new Map<string, { c: number; t: number; series: { c: number; t: number }[] }>();
  for (const r of rows) {
    const by = (r.result as { byCategory?: Record<string, { correct: number; total: number }> } | null)?.byCategory;
    if (!by) continue;
    for (const [k, v] of Object.entries(by)) {
      const e = agg.get(k) ?? { c: 0, t: 0, series: [] };
      e.c += v.correct;
      e.t += v.total;
      e.series.push({ c: v.correct, t: v.total });
      agg.set(k, e);
    }
  }
  return [...agg.entries()]
    .map(([category, v]) => {
      const half = Math.floor(v.series.length / 2);
      const acc = (xs: { c: number; t: number }[]) => (xs.reduce((a, x) => a + x.t, 0) ? xs.reduce((a, x) => a + x.c, 0) / xs.reduce((a, x) => a + x.t, 0) : null);
      const early = half ? acc(v.series.slice(0, half)) : null;
      const late = half ? acc(v.series.slice(-half)) : null;
      return {
        category,
        label: CATEGORY_LABEL[category] ?? category,
        correct: v.c,
        total: v.t,
        accuracy: v.c / v.t,
        recent: acc(v.series.slice(-3)),
        trend: early !== null && late !== null && v.series.length >= 4 ? late - early : null,
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy);
}

export type Period = "day" | "week" | "month";

export async function periodReport(studentId: string, period: Period) {
  const db = await getDb();
  const len = period === "day" ? 1 : period === "week" ? 7 : 30;
  const today = isoDay();
  const start = addDays(today, -(len - 1));
  const prevStart = addDays(start, -len);
  const startDate = new Date(`${prevStart}T00:00:00+05:00`);
  const rows = await loadRows(studentId, startDate);
  const inCur = (r: Row) => r.submittedAt && r.submittedAt >= new Date(`${start}T00:00:00+05:00`);
  const cur = rows.filter(inCur);
  const prev = rows.filter((r) => !inCur(r));

  const bandAvg = (rs: Row[], skill: string) => {
    const xs = rs.filter((r) => r.skill === skill && r.band !== null && r.mode !== "drill").map((r) => Number(r.band));
    return xs.length ? half(mean(xs)) : null;
  };
  const skills = (["listening", "reading", "writing"] as const).map((s) => ({
    skill: s,
    current: bandAvg(cur, s),
    previous: bandAvg(prev, s),
    count: cur.filter((r) => r.skill === s).length,
  }));

  const [tasks] = await db
    .select({
      done: sql<number>`count(*) filter (where ${schema.planTasks.status} = 'done')::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(schema.planTasks)
    .innerJoin(schema.plans, and(eq(schema.plans.id, schema.planTasks.planId), eq(schema.plans.status, "active")))
    .where(and(eq(schema.planTasks.studentId, studentId), gte(schema.planTasks.dueDate, start), sql`${schema.planTasks.dueDate} <= ${today}`));
  const [pts] = await db
    .select({ s: sql<number>`coalesce(sum(${schema.pointTransactions.amount}) filter (where ${schema.pointTransactions.amount} > 0), 0)::int` })
    .from(schema.pointTransactions)
    .where(and(eq(schema.pointTransactions.studentId, studentId), gte(schema.pointTransactions.createdAt, new Date(`${start}T00:00:00+05:00`))));
  const [words] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.vocabProgress)
    .where(and(eq(schema.vocabProgress.studentId, studentId), gte(schema.vocabProgress.lastSeenAt, new Date(`${start}T00:00:00+05:00`))));
  const [mins] = await db
    .select({ m: sql<number>`coalesce(sum(${schema.attempts.timeSpentSec}), 0)::int` })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), gte(schema.attempts.submittedAt, new Date(`${start}T00:00:00+05:00`))));

  return {
    period,
    from: start,
    to: today,
    testsDone: cur.length,
    minutes: Math.round(Number(mins?.m ?? 0) / 60),
    skills,
    tasksDone: Number(tasks?.done ?? 0),
    tasksTotal: Number(tasks?.total ?? 0),
    pointsEarned: Number(pts?.s ?? 0),
    wordsPracticed: Number(words?.n ?? 0),
  };
}

/** Plain-language explanation of a mock / test result: why it was high or low, and what to do next. */
export function explainResult(input: {
  skill: string;
  band: number | null;
  target: number | null;
  byCategory: Record<string, { correct: number; total: number }>;
  byPart?: Record<string, { correct: number; total: number }>;
  timeSpentSec?: number | null;
  durationMin?: number;
  blanks?: number;
}) {
  const lines: { tone: "good" | "bad" | "info"; text: string }[] = [];
  const { band, target } = input;
  if (band !== null && target) {
    if (band >= target) lines.push({ tone: "good", text: `${band.toFixed(1)} meets your target of ${target.toFixed(1)}. Keep the routine that got you here.` });
    else lines.push({ tone: "bad", text: `${band.toFixed(1)} is ${(target - band).toFixed(1)} below your target of ${target.toFixed(1)}.` });
  }
  const cats = Object.entries(input.byCategory)
    .filter(([, v]) => v.total >= 2)
    .map(([k, v]) => ({ k, acc: v.correct / v.total, ...v }))
    .sort((a, b) => a.acc - b.acc);
  const weakest = cats.filter((c) => c.acc < 0.6).slice(0, 2);
  const strongest = cats.filter((c) => c.acc >= 0.8).slice(-2);
  for (const w of weakest)
    lines.push({ tone: "bad", text: `${CATEGORY_LABEL[w.k] ?? w.k}: ${w.correct}/${w.total} correct — this cost you the most marks.` });
  for (const s of strongest) lines.push({ tone: "good", text: `${CATEGORY_LABEL[s.k] ?? s.k}: ${s.correct}/${s.total} — a real strength.` });
  if (input.byPart) {
    const parts = Object.entries(input.byPart).map(([p, v]) => ({ p, acc: v.correct / Math.max(1, v.total) }));
    if (parts.length >= 3) {
      const first = parts[0].acc;
      const last = parts[parts.length - 1].acc;
      if (first - last > 0.3)
        lines.push({ tone: "info", text: `Accuracy dropped from ${Math.round(first * 100)}% in Part 1 to ${Math.round(last * 100)}% in the last part — later parts are harder, but this gap often means time ran short.` });
    }
  }
  if (input.blanks && input.blanks >= 3)
    lines.push({ tone: "bad", text: `${input.blanks} questions were left blank. There is no penalty for guessing — always write an answer.` });
  if (input.timeSpentSec && input.durationMin && input.timeSpentSec < input.durationMin * 60 * 0.6)
    lines.push({ tone: "info", text: "You finished with lots of time left. Use spare minutes to re-check spelling and NOT GIVEN answers." });
  const next = weakest.length
    ? `Next: take the ${CATEGORY_LABEL[weakest[0].k] ?? weakest[0].k} focus drill, then one timed ${input.skill} section this week.`
    : `Next: move up a level — take a full ${input.skill} test under strict timing.`;
  return { lines, next };
}
