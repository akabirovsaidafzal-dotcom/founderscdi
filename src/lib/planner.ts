import { addDays, daysBetween, weekday } from "./dates";
import type { PlanTaskRef } from "./db/schema";

/*
 * Personal plan engine: the pure part (no database, no AI), so it can be unit-tested.
 * Rules, in order:
 *  1. Weekly minutes (daily budget × study days) are shared across six areas in proportion to the
 *     gap to the target, the student's weakest area and the days left; every area keeps a minimum
 *     slice each week (when the budget allows), so nothing is silently dropped.
 *  2. Each study day adds up to exactly the daily budget, in tasks of 5–20 minutes.
 *  3. Vocabulary reviews (spaced repetition) always come first in the day.
 *  4. Every task carries a one-line "why".
 * `generatePlan` in plan.ts feeds this with real data and stores the result.
 */

export const AREAS = ["vocabulary", "reading", "listening", "writing", "typing", "library"] as const;
export type Area = (typeof AREAS)[number];
export type Track = "ielts" | "general" | "school";
export const AREA_LABEL: Record<Area, string> = {
  vocabulary: "Vocabulary",
  reading: "Reading",
  listening: "Listening",
  writing: "Writing",
  typing: "Typing",
  library: "Library",
};
/** Areas measured on the band scale (typing and the library support them). */
const BANDED: Area[] = ["vocabulary", "reading", "listening", "writing"];

export const DAILY_OPTIONS = [10, 20, 40, 60] as const;
export const MIN_TASK = 5;
export const MAX_TASK = 20;
const MIN_SLICE = 5;
const DEFAULT_WEEKS = 12;

export type PlannerInput = {
  today: string;
  examDate: string | null;
  /** Weeks available when there is no exam date. */
  weeks?: number | null;
  /** Fixed last day (re-planning keeps the original finish line). */
  end?: string | null;
  dailyMinutes: number;
  studyDays: number[]; // 0 = Sunday
  target: number;
  /** Current band estimate per area (placement test, recent results or self-assessment). */
  levels: Partial<Record<Area, number>>;
  weakest?: Area | null;
  /** All areas the student marked as weak; each gets a smaller boost than `weakest`. */
  weakAreas?: Area[];
  /** Vocabulary cards due today (spaced repetition). */
  vocabDue?: number;
  /** Question types that have drills, per skill, with display labels. */
  drills?: { reading: string[]; listening: string[] };
  labels?: Record<string, string>;
  typingBand?: number;
};

export type PlannedTask = {
  day: string;
  area: Area;
  minutes: number;
  title: string;
  why: string;
  ref: PlanTaskRef;
  skill: "reading" | "listening" | "writing" | null;
};

export type PlannedDay = { day: string; tasks: PlannedTask[] };
export type PlanResult = { start: string; end: string; days: PlannedDay[]; weeks: Record<Area, number>[]; notes: string[] };

const round5 = (n: number) => Math.floor(n / 5) * 5;

/** The plan's last day: exam day, else today + the weeks available (12 by default). */
export function planEnd(input: Pick<PlannerInput, "today" | "examDate" | "weeks" | "end">) {
  if (input.end && input.end >= input.today) return input.end;
  if (input.examDate && daysBetween(input.today, input.examDate) >= 0) return input.examDate;
  return addDays(input.today, Math.max(1, input.weeks ?? DEFAULT_WEEKS) * 7 - 1);
}

/** How much each area matters this week. */
export function areaWeights(input: Pick<PlannerInput, "target" | "levels" | "weakest" | "weakAreas">, daysLeft: number): Record<Area, number> {
  const w = {} as Record<Area, number>;
  for (const a of AREAS) {
    const banded = BANDED.includes(a);
    const level = input.levels[a] ?? input.target - 1;
    const gap = banded ? Math.max(0, input.target - level) : 0;
    w[a] = (banded ? 1 : 0.6) + gap * 2 + (input.weakest === a ? 1.5 : input.weakAreas?.includes(a) ? 0.75 : 0);
    // in the last two weeks the exam skills take over: typing and the library pause
    if (daysLeft <= 14) w[a] = banded ? w[a] * 1.25 : 0;
  }
  return w;
}

/**
 * Split a week's minutes across the six areas, in 5-minute units, summing exactly to `weekly`.
 * Every area gets MIN_SLICE first (as many areas as the budget allows, most important first),
 * the rest goes by weight (largest-remainder rounding).
 */
export function weeklyAllocation(weekly: number, weights: Record<Area, number>): Record<Area, number> {
  const out = Object.fromEntries(AREAS.map((a) => [a, 0])) as Record<Area, number>;
  const units = Math.floor(weekly / 5);
  if (units <= 0) return out;
  const ranked = AREAS.filter((a) => weights[a] > 0).sort((a, b) => weights[b] - weights[a]);
  // minimum slices may use at most half of the week, so the gaps still drive the plan
  const minCount = Math.min(ranked.length, Math.floor(units / 2));
  for (const a of ranked.slice(0, minCount)) out[a] = MIN_SLICE;
  let left = units - minCount;
  const total = AREAS.reduce((s, a) => s + weights[a], 0);
  const exact = AREAS.map((a) => ({ a, share: (left * weights[a]) / total }));
  for (const e of exact) out[e.a] += Math.floor(e.share) * 5;
  left -= exact.reduce((s, e) => s + Math.floor(e.share), 0);
  exact.sort((x, y) => y.share - Math.floor(y.share) - (x.share - Math.floor(x.share)) || weights[y.a] - weights[x.a]);
  for (let i = 0; i < left; i++) out[exact[i % exact.length].a] += 5;
  return out;
}

/** Build the whole plan from today to the end. Deterministic: the same input gives the same plan. */
export function buildPlan(input: PlannerInput): PlanResult {
  const daily = Math.max(MIN_TASK, round5(input.dailyMinutes));
  const studyDays = input.studyDays.length ? input.studyDays : [1, 2, 3, 4, 5, 6];
  const start = input.today;
  const end = planEnd(input);
  const notes: string[] = [];
  const days: PlannedDay[] = [];
  const weeks: Record<Area, number>[] = [];
  const counters: Record<Area, number> = Object.fromEntries(AREAS.map((a) => [a, 0])) as Record<Area, number>;

  for (let ws = start; ws <= end; ws = addDays(ws, 7)) {
    const window: string[] = [];
    for (let d = ws; d <= end && daysBetween(ws, d) < 7; d = addDays(d, 1)) if (studyDays.includes(weekday(d))) window.push(d);
    // an exam inside the window is always a study day (a short review)
    if (input.examDate && input.examDate >= ws && daysBetween(ws, input.examDate) < 7 && !window.includes(input.examDate)) window.push(input.examDate);
    window.sort();
    if (!window.length) continue;
    const weights = areaWeights(input, daysBetween(ws, end));
    const alloc = weeklyAllocation(daily * window.length, weights);
    weeks.push(alloc);
    const remaining = { ...alloc };
    for (const day of window) {
      const isToday = day === start;
      days.push({ day, tasks: packDay(day, daily, remaining, input, counters, isToday, weights) });
    }
  }

  const left = daysBetween(start, end);
  if (left <= 1) notes.push("Your exam is very close: short, familiar tasks only. Rest well.");
  else if (left <= 14) notes.push("Exam soon: more Reading, Listening and Writing; typing and the library pause.");
  return { start, end, days, weeks, notes };
}

/** One day: vocabulary reviews first, then the areas with the most minutes left this week, 5–20 min each. */
function packDay(day: string, budget: number, remaining: Record<Area, number>, input: PlannerInput, counters: Record<Area, number>, isToday: boolean, weights: Record<Area, number>): PlannedTask[] {
  const tasks: PlannedTask[] = [];
  let left = budget;
  const take = (a: Area, m: number) => {
    remaining[a] = Math.max(0, remaining[a] - m);
    left -= m;
    tasks.push(makeTask(day, a, m, input, counters[a]++));
  };

  // spaced-repetition reviews are due today → they go first, even if the week's vocabulary time is used up
  const dueNow = isToday && (input.vocabDue ?? 0) > 0;
  if (remaining.vocabulary > 0 || dueNow) {
    const m = Math.min(left, Math.max(MIN_TASK, Math.min(budget >= 40 ? 10 : 5, remaining.vocabulary || MIN_TASK)));
    take("vocabulary", m);
  }

  const used = new Set<Area>(tasks.map((t) => t.area));
  while (left >= MIN_TASK) {
    const pick = [...AREAS].filter((a) => !used.has(a) && remaining[a] >= MIN_TASK).sort((a, b) => remaining[b] - remaining[a])[0];
    if (pick) {
      const m = Math.min(MAX_TASK, round5(Math.min(remaining[pick], left)));
      take(pick, m);
      used.add(pick);
      continue;
    }
    // this week's slices are used up (rounding, or the last day): top up the most important unused area, then any area
    const live = AREAS.filter((a) => weights[a] > 0).sort((a, b) => weights[b] - weights[a]);
    const extra = live.find((a) => !used.has(a)) ?? live[0];
    take(extra, Math.min(MAX_TASK, round5(left)));
    used.add(extra);
  }
  return tasks;
}

function makeTask(day: string, area: Area, minutes: number, input: PlannerInput, n: number): PlannedTask {
  const t = input.target.toFixed(1);
  const level = (a: Area) => input.levels[a] ?? input.target - 1;
  const lvl = (a: Area) => level(a).toFixed(1);
  /** "Reading 5.5 → 6.5", or "Reading at 7.5" when the target is already reached */
  const path = (a: Area) => (level(a) >= input.target ? `${AREA_LABEL[a]} at ${lvl(a)} (target reached)` : `${AREA_LABEL[a]} ${lvl(a)} → ${t}`);
  const base = { day, area, minutes };
  switch (area) {
    case "vocabulary": {
      const due = input.vocabDue ?? 0;
      return {
        ...base,
        skill: null,
        title: day === input.today && due > 0 ? `Vocabulary review: ${due} card${due === 1 ? "" : "s"} due` : "Vocabulary review (spaced repetition)",
        ref: { kind: "vocab", mode: minutes >= 15 ? "context" : "flashcards" },
        why: "Due cards come first: reviewing on the right day is what makes words stick.",
      };
    }
    case "reading": {
      const drills = input.drills?.reading ?? [];
      if (minutes < MAX_TASK && drills.length) {
        const q = drills[n % drills.length];
        return { ...base, skill: "reading", title: `Reading drill: ${input.labels?.[q] ?? q}`, ref: { kind: "drill", questionType: q }, why: `${path("reading")}: one question type at a time, with explanations.` };
      }
      return {
        ...base,
        skill: "reading",
        title: minutes >= MAX_TASK ? "Reading passage (timed)" : "Reading: start one passage",
        ref: { kind: "test", skill: "reading", scope: "part", part: (n % 3) + 1 },
        why: level("reading") >= input.target ? `${path("reading")}: one timed passage keeps it sharp.` : `${path("reading")}: a timed passage builds accuracy and speed.`,
      };
    }
    case "listening": {
      const drills = input.drills?.listening ?? [];
      if (minutes < 10 && drills.length) {
        const q = drills[n % drills.length];
        return { ...base, skill: "listening", title: `Listening drill: ${input.labels?.[q] ?? q}`, ref: { kind: "drill", questionType: q }, why: `${path("listening")}: short, focused practice on one question type.` };
      }
      return {
        ...base,
        skill: "listening",
        title: minutes >= 20 ? "Listening: two parts" : "Listening part practice",
        ref: { kind: "test", skill: "listening", scope: "part", part: (n % 4) + 1 },
        why: `${path("listening")}: one section at a time trains focus.`,
      };
    }
    case "writing":
      // below 4.5, model answers come before exam tasks; above it, Task 1 reports and Task 2 plans alternate
      if (level("writing") < 4.5)
        return { ...base, skill: "writing", title: "Writing: study a model answer", ref: { kind: "library", itemKind: "essay" }, why: `${path("writing")}: see how a good answer opens, links ideas and ends, then copy the pattern.` };
      return minutes >= MAX_TASK && n % 2 === 0
        ? { ...base, skill: "writing", title: "Writing Task 1 report", ref: { kind: "test", skill: "writing", scope: "task", part: 1 }, why: `${path("writing")}: describe trends and comparisons in 20 minutes.` }
        : { ...base, skill: "writing", title: "Writing: plan a Task 2 essay", ref: { kind: "library", itemKind: "essay" }, why: `${path("writing")}: a quick plan trains ideas and structure; Task 2 is worth twice Task 1.` };
    case "typing":
      return { ...base, skill: null, title: "Typing practice: speed and accuracy", ref: { kind: "typing", band: input.typingBand ?? Math.min(9, Math.ceil(input.target)) }, why: "The exam is typed: faster, cleaner typing leaves more time to think." };
    case "library":
      return { ...base, skill: null, title: "Library: one reading at your level", ref: { kind: "library" }, why: "Reading for interest grows vocabulary and speed between exam tasks." };
  }
}

/* ───────────────────────── re-planning ───────────────────────── */

/** Study days in the past that still have open tasks. */
export function missedDays(tasks: { dueDate: string; status: string }[], today: string) {
  return [...new Set(tasks.filter((t) => t.status === "todo" && t.dueDate < today).map((t) => t.dueDate))].sort();
}

/** Re-plan when two or more study days were missed, or a measured level moved by half a band or more. */
export function shouldReplan(opts: { tasks: { dueDate: string; status: string }[]; today: string; baseline: Partial<Record<Area, number>>; measured: Partial<Record<Area, number | null>> }) {
  const missed = missedDays(opts.tasks, opts.today);
  if (missed.length >= 2) return { replan: true as const, reason: "missed" as const, missed };
  for (const a of BANDED) {
    const m = opts.measured[a];
    const b = opts.baseline[a];
    if (typeof m === "number" && typeof b === "number" && Math.abs(m - b) >= 0.5) return { replan: true as const, reason: "scores" as const, missed };
  }
  return { replan: false as const, reason: null, missed };
}

/* ───────────────────────── milestone ───────────────────────── */

/** CEFR level that matches a band, for the vocabulary milestone. */
export function cefrForBand(band: number) {
  return band >= 7 ? "C1" : band >= 5.5 ? "B2" : band >= 4 ? "B1" : "A2";
}
