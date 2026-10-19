import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "./db";
import { activePlan, resolveTaskHref } from "./plan";
import { getSettings } from "./settings";
import { normalizeAvatar, type AvatarConfig } from "@/components/world/avatar";
import { SPEAKING_FOCUS } from "./weakness";
import { isoDay } from "./dates";

/*
 * Founders Learning World — read model.
 * Everything here is derived from real data: the active plan's tasks, the attempts that completed
 * them, the student's saved avatar and the IELTS results they recorded. Nothing is invented:
 * the avatar stands on the last task the student actually completed.
 */

export type IslandKey = "reading" | "listening" | "writing";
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

export type IeltsResult = { overall: number; listening?: number; reading?: number; writing?: number; speaking?: number; testDate?: string; recordedAt: string };

export type Journey = {
  hasPlan: boolean;
  target: number | null;
  planEnds: string | null;
  avatar: AvatarConfig | null;
  islands: Record<IslandKey, Island>;
  current: IslandKey;
  speaking: { url: string; focus: { id: string; label: string }[] };
  results: IeltsResult[];
  summitReady: boolean;
};

const WINDOW_BEFORE = 3;
const WINDOW_SIZE = 8;

export function readResults(meta: Record<string, unknown> | null | undefined): IeltsResult[] {
  const raw = (meta?.ieltsResults as unknown[]) ?? [];
  return Array.isArray(raw) ? (raw.filter((r) => r && typeof r === "object" && typeof (r as IeltsResult).overall === "number") as IeltsResult[]) : [];
}

export async function getJourney(studentId: string): Promise<Journey> {
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, studentId));
  const meta = (user?.meta ?? {}) as Record<string, unknown>;
  const s = await getSettings(db);
  const plan = await activePlan(studentId);
  const target = plan?.targetBand ?? user?.targetBand ?? null;
  const q = (plan?.questionnaire ?? {}) as { speakingFocus?: string[] };

  const empty = (key: IslandKey): Island => ({ key, total: 0, done: 0, mastered: 0, checkpoints: [], position: -1, lastDoneId: null });
  const islands: Record<IslandKey, Island> = { reading: empty("reading"), listening: empty("listening"), writing: empty("writing") };
  let current: IslandKey = "reading";

  if (plan) {
    const tasks = await db
      .select()
      .from(schema.planTasks)
      .where(and(eq(schema.planTasks.planId, plan.id), inArray(schema.planTasks.skill, ["reading", "listening", "writing"])))
      .orderBy(asc(schema.planTasks.dueDate), asc(schema.planTasks.sort));

    // results of the attempts that completed tasks → mastered / needs practice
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
      // the avatar stands on the last completed checkpoint before the next one
      let pos = -1;
      cps.forEach((c, i) => {
        if (["mastered", "needs", "completed"].includes(c.status) && (nextIdx === -1 || i < nextIdx)) pos = i;
      });
      isl.checkpoints = cps;
      isl.position = pos;
      isl.lastDoneId = pos >= 0 ? cps[pos].id : null;
    }
    // where the student is: the island of their most recent real completion, else the first open task
    if (latestDone) current = latestDone.skill;
    else {
      const firstOpen = tasks.find((t) => t.status === "todo");
      if (firstOpen?.skill) current = firstOpen.skill as IslandKey;
    }
  }

  const totals = Object.values(islands).reduce((a, i) => ({ t: a.t + i.total, d: a.d + i.done }), { t: 0, d: 0 });
  return {
    hasPlan: !!plan,
    target,
    planEnds: plan?.endDate ?? null,
    avatar: meta.avatar ? normalizeAvatar(meta.avatar) : null,
    islands,
    current,
    speaking: {
      url: s.speaking.botUrl,
      focus: (q.speakingFocus?.length ? q.speakingFocus : ["PART1", "PART2", "PART3"]).filter((f) => SPEAKING_FOCUS[f]).map((f) => ({ id: f, label: SPEAKING_FOCUS[f] })),
    },
    results: readResults(meta),
    // the summit is always open for recording a real result; it is highlighted once most of the plan is done or the plan period is over
    summitReady: totals.t > 0 && (totals.d / totals.t >= 0.8 || (!!plan && plan.endDate <= isoDay())),
  };
}
