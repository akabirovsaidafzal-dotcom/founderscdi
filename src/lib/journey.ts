import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { activePlan, maybeReplan, REPLANNED, resolveTaskHref, vocabMilestone } from "./plan";
import { normalizeCharacter, type CharacterId } from "@/components/world/avatar";
import { isoDay } from "./dates";
import { activityStreak } from "./student";

/*
 * Founders Learning World — read model.
 * Everything here is derived from real data: the active plan's tasks, the attempts that completed
 * them, the student's saved avatar and the IELTS results they recorded. Nothing is invented:
 * the avatar stands on the last task the student actually completed.
 */

export type IslandKey = "reading" | "listening" | "writing";
/** Map places for the plan's other areas (each has its own landmark on the island). */
export type FeatureKey = "vocabulary" | "typing" | "library";
export type CheckpointStatus = "mastered" | "needs" | "completed" | "next" | "todo" | "skipped";

export type Checkpoint = {
  id: string;
  title: string;
  status: CheckpointStatus;
  minutes: number;
  due: string;
  reason: string;
  criterion: string | null;
  result: string | null;
  href: string;
};

export type Island = { key: IslandKey; total: number; done: number; mastered: number; checkpoints: Checkpoint[]; position: number; lastDoneId: string | null };

/** The student's own IELTS result. Older records may carry more fields; only these are read. */
export type IeltsResult = { overall: number; listening?: number; reading?: number; writing?: number; testDate?: string; recordedAt: string };

/** The one recommended step: the first open task for today (or overdue), else the next upcoming one. */
export type NextStep = { id: string; title: string; why: string; minutes: number; href: string; place: IslandKey | FeatureKey; due: string; checkpointId: string | null };
export type TodayTask = { id: string; title: string; minutes: number; done: boolean; place: IslandKey | FeatureKey | "review"; href: string };

export type Journey = {
  hasPlan: boolean;
  target: number | null;
  planEnds: string | null;
  avatar: CharacterId | null;
  islands: Record<IslandKey, Island>;
  current: IslandKey;
  next: NextStep | null;
  today: TodayTask[];
  streak: number;
  milestone: { label: string; pct: number } | null;
  /** Set when the plan was just reshuffled (missed days or new results). */
  replanned: string | null;
  results: IeltsResult[];
  summitReady: boolean;
};

const WINDOW_BEFORE = 3;
const WINDOW_SIZE = 8;

export function readResults(meta: Record<string, unknown> | null | undefined): IeltsResult[] {
  const raw = (meta?.ieltsResults as unknown[]) ?? [];
  if (!Array.isArray(raw)) return [];
  // only the fields the app shows today are read; anything else stored with a result is left as it is
  return raw
    .filter((r) => r && typeof r === "object" && typeof (r as IeltsResult).overall === "number")
    .map((r) => {
      const x = r as IeltsResult;
      return { overall: x.overall, listening: x.listening, reading: x.reading, writing: x.writing, testDate: x.testDate, recordedAt: x.recordedAt };
    });
}

/** Which place on the map a plan task belongs to. */
export function placeOf(t: { skill: string | null; ref: { kind: string; skill?: string } }): IslandKey | FeatureKey | "review" {
  if (t.skill === "reading" || t.skill === "listening" || t.skill === "writing") return t.skill;
  if (t.ref.kind === "vocab") return "vocabulary";
  if (t.ref.kind === "typing") return "typing";
  if (t.ref.kind === "library") return "library";
  return "review";
}

export async function getJourney(studentId: string): Promise<Journey> {
  // adaptive: a student who missed days (or whose results moved) gets a reshuffled plan, never a backlog
  const replan = await maybeReplan(studentId).catch(() => null);
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, studentId));
  const meta = (user?.meta ?? {}) as Record<string, unknown>;
  const plan = await activePlan(studentId);
  const target = plan?.targetBand ?? user?.targetBand ?? null;
  const today = isoDay();

  const empty = (key: IslandKey): Island => ({ key, total: 0, done: 0, mastered: 0, checkpoints: [], position: -1, lastDoneId: null });
  const islands: Record<IslandKey, Island> = { reading: empty("reading"), listening: empty("listening"), writing: empty("writing") };
  let current: IslandKey = "reading";
  let next: NextStep | null = null;
  const todayList: TodayTask[] = [];

  if (plan) {
    const visible = sql`coalesce(${schema.planTasks.completedRef}, '') <> ${REPLANNED}`;
    const all = await db
      .select()
      .from(schema.planTasks)
      .where(and(eq(schema.planTasks.planId, plan.id), visible))
      .orderBy(asc(schema.planTasks.dueDate), asc(schema.planTasks.sort));
    const tasks = all.filter((t) => t.skill === "reading" || t.skill === "listening" || t.skill === "writing");

    const refIds = tasks.map((t) => t.completedRef).filter((x): x is string => !!x && x.startsWith("att_"));
    const atts = refIds.length
      ? await db
          .select({ id: schema.attempts.id, band: schema.attempts.band, raw: schema.attempts.rawScore, max: schema.attempts.maxScore, skill: schema.attempts.skill })
          .from(schema.attempts)
          .where(inArray(schema.attempts.id, refIds))
      : [];
    const byId = new Map(atts.map((a) => [a.id, a]));
    const tgt = target ?? 6.5;

    let latestDone: { skill: IslandKey; at: number } | null = null;
    for (const key of ["reading", "listening", "writing"] as IslandKey[]) {
      const list = tasks.filter((t) => t.skill === key);
      const isl = islands[key];
      isl.total = list.length;
      isl.done = list.filter((t) => t.status === "done").length;
      const firstTodo = list.findIndex((t) => t.status === "todo");
      const anchor = firstTodo === -1 ? list.length : firstTodo;
      const start = Math.max(0, Math.min(anchor - WINDOW_BEFORE, list.length - WINDOW_SIZE));
      const win = list.slice(start, start + WINDOW_SIZE);
      for (const t of list)
        if (t.status === "done" && t.completedAt) {
          const at = new Date(t.completedAt).getTime();
          if (!latestDone || at > latestDone.at) latestDone = { skill: key, at };
        }
      const cps: Checkpoint[] = [];
      for (const t of win) {
        const a = t.completedRef ? byId.get(t.completedRef) : undefined;
        const isDrill = t.ref.kind === "drill";
        const criterion = isDrill ? "80% or more correct" : key === "writing" ? `Band ${tgt.toFixed(1)} when assessed` : `Band ${tgt.toFixed(1)} or higher`;
        let status: CheckpointStatus = t.status === "done" ? "completed" : t.status === "skipped" ? "skipped" : "todo";
        let result: string | null = null;
        if (t.status === "done" && a) {
          if (isDrill && a.max) {
            const acc = Number(a.raw ?? 0) / Number(a.max);
            result = `${a.raw}/${a.max} correct`;
            status = acc >= 0.8 ? "mastered" : "needs";
          } else if (a.band !== null && a.band !== undefined) {
            result = `Band ${Number(a.band).toFixed(1)}`;
            status = Number(a.band) >= tgt ? "mastered" : "needs";
          } else result = key === "writing" ? "Waiting for feedback" : null;
        }
        if (status === "mastered") isl.mastered++;
        cps.push({ id: t.id, title: t.title, status, minutes: t.minutes, due: t.dueDate, reason: t.reason, criterion, result, href: await resolveTaskHref(studentId, t) });
      }
      const nextIdx = cps.findIndex((c) => c.status === "todo");
      if (nextIdx >= 0) cps[nextIdx].status = "next";
      let pos = -1;
      cps.forEach((c, i) => {
        if (["mastered", "needs", "completed"].includes(c.status) && (nextIdx === -1 || i < nextIdx)) pos = i;
      });
      isl.checkpoints = cps;
      isl.position = pos;
      isl.lastDoneId = pos >= 0 ? cps[pos].id : null;
    }
    if (latestDone) current = latestDone.skill;
    else {
      const firstOpen = tasks.find((t) => t.status === "todo");
      if (firstOpen?.skill) current = firstOpen.skill as IslandKey;
    }

    // today's tasks (all areas), and the single next step
    for (const t of all.filter((x) => x.dueDate === today && x.status !== "skipped"))
      todayList.push({ id: t.id, title: t.title, minutes: t.minutes, done: t.status === "done", place: placeOf(t), href: await resolveTaskHref(studentId, t) });
    const open = all.find((t) => t.status === "todo" && t.dueDate <= today) ?? all.find((t) => t.status === "todo");
    if (open) {
      const place = placeOf(open);
      next = {
        id: open.id,
        title: open.title,
        why: open.reason,
        minutes: open.minutes,
        href: await resolveTaskHref(studentId, open),
        place: place === "review" ? current : place,
        due: open.dueDate,
        checkpointId: place === "reading" || place === "listening" || place === "writing" ? open.id : null,
      };
      if (next.checkpointId && (next.place === "reading" || next.place === "listening" || next.place === "writing")) current = next.place;
    }
  }

  const totals = Object.values(islands).reduce((a, i) => ({ t: a.t + i.total, d: a.d + i.done }), { t: 0, d: 0 });
  const [{ streak }, milestone] = await Promise.all([activityStreak(studentId), target ? vocabMilestone(studentId, target).catch(() => null) : Promise.resolve(null)]);
  return {
    hasPlan: !!plan,
    target,
    planEnds: plan?.endDate ?? null,
    avatar: normalizeCharacter(meta.avatar),
    islands,
    current,
    next,
    today: todayList,
    streak,
    milestone,
    replanned: replan ? (replan.reason === "missed" ? "Welcome back! We've reshuffled your week. Same finish line." : "Your results moved, so your plan was rebalanced.") : null,
    results: readResults(meta),
    summitReady: totals.t > 0 && (totals.d / totals.t >= 0.8 || (!!plan && plan.endDate <= isoDay())),
  };
}
