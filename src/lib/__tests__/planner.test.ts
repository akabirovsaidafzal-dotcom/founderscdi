import { test } from "node:test";
import assert from "node:assert/strict";
import { AREAS, areaWeights, buildPlan, MAX_TASK, MIN_TASK, missedDays, shouldReplan, weeklyAllocation, type PlannerInput } from "../planner";
import { INTERVAL_DAYS, MAX_BOX, nextReview } from "../srs";
import { addDays, weekday } from "../dates";

const TODAY = "2026-11-02"; // a Monday
const base: PlannerInput = {
  today: TODAY,
  examDate: null,
  weeks: 12,
  dailyMinutes: 20,
  studyDays: [1, 2, 3, 4, 5, 6],
  target: 6.5,
  levels: { reading: 5.5, listening: 6, writing: 5, vocabulary: 5.5 },
  weakest: "writing",
  vocabDue: 12,
};
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

test("every study day adds up to exactly the daily budget", () => {
  for (const dailyMinutes of [10, 20, 40, 60]) {
    const plan = buildPlan({ ...base, dailyMinutes });
    assert.ok(plan.days.length > 0);
    for (const d of plan.days) assert.equal(sum(d.tasks.map((t) => t.minutes)), dailyMinutes, `${dailyMinutes} min on ${d.day}`);
  }
});

test("tasks are 5–20 minutes and only on study days", () => {
  const plan = buildPlan({ ...base, dailyMinutes: 60, studyDays: [1, 3, 5] });
  for (const d of plan.days) {
    assert.ok([1, 3, 5].includes(weekday(d.day)), d.day);
    for (const t of d.tasks) assert.ok(t.minutes >= MIN_TASK && t.minutes <= MAX_TASK, `${t.title}: ${t.minutes}`);
  }
});

test("weekly allocation sums to the weekly budget and keeps a slice for every area", () => {
  const w = areaWeights(base, 60);
  for (const weekly of [60, 120, 240, 360]) {
    const a = weeklyAllocation(weekly, w);
    assert.equal(sum(Object.values(a)), weekly);
    if (weekly >= AREAS.length * 10) for (const area of AREAS) assert.ok(a[area] >= 5, `${area} dropped at ${weekly} min`);
  }
});

test("a zero-gap area still gets its minimum slice; the biggest gap gets the most time", () => {
  const w = areaWeights({ target: 6.5, levels: { reading: 7, listening: 7, writing: 4.5, vocabulary: 6.5 }, weakest: null }, 60);
  const a = weeklyAllocation(240, w);
  assert.ok(a.reading >= 5 && a.listening >= 5);
  assert.ok(a.writing > a.reading && a.writing > a.listening);
});

test("vocabulary reviews come first in the day", () => {
  const plan = buildPlan(base);
  assert.equal(plan.days[0].tasks[0].area, "vocabulary");
  assert.match(plan.days[0].tasks[0].title, /12 cards due/);
  for (const d of plan.days) {
    const i = d.tasks.findIndex((t) => t.area === "vocabulary");
    if (i >= 0) assert.equal(i, 0, d.day);
  }
});

test("due vocabulary is scheduled today even on a 10-minute budget", () => {
  const plan = buildPlan({ ...base, dailyMinutes: 10, vocabDue: 3 });
  assert.equal(plan.days[0].tasks[0].area, "vocabulary");
});

test("every task explains itself", () => {
  for (const d of buildPlan(base).days) for (const t of d.tasks) assert.ok(t.why.length > 10, t.title);
});

test("edge case: exam tomorrow → a one- or two-day plan that ends on exam day, typing and library pause", () => {
  const plan = buildPlan({ ...base, examDate: addDays(TODAY, 1), dailyMinutes: 40 });
  assert.equal(plan.end, addDays(TODAY, 1));
  assert.ok(plan.days.length >= 1 && plan.days.length <= 2);
  for (const d of plan.days) {
    assert.equal(sum(d.tasks.map((t) => t.minutes)), 40);
    assert.ok(!d.tasks.some((t) => t.area === "typing" || t.area === "library"), d.tasks.map((t) => t.area).join());
  }
  assert.ok(plan.notes.some((n) => /very close/.test(n)));
});

test("edge case: exam today still gives today's plan", () => {
  const plan = buildPlan({ ...base, examDate: TODAY });
  assert.equal(plan.days.length, 1);
  assert.equal(plan.days[0].day, TODAY);
});

test("spaced repetition: correct answers climb the boxes, a miss resets to box 0", () => {
  const now = new Date("2026-11-02T08:00:00Z");
  let box = 0;
  const due: number[] = [];
  for (let i = 0; i < 6; i++) {
    const r = nextReview(box, true, now);
    box = r.box;
    due.push(Math.round((r.dueAt.getTime() - now.getTime()) / 86_400_000));
  }
  assert.deepEqual(due, [1, 2, 4, 7, 14, 14]);
  assert.equal(box, MAX_BOX);
  const miss = nextReview(4, false, now);
  assert.equal(miss.box, 0);
  assert.equal(miss.dueAt.getTime(), now.getTime() + INTERVAL_DAYS[0] * 86_400_000);
});

test("re-planning: five skipped days trigger a re-plan that starts today", () => {
  const today = addDays(TODAY, 7);
  const old = buildPlan(base);
  const tasks = old.days.flatMap((d) => d.tasks.map(() => ({ dueDate: d.day, status: d.day < addDays(TODAY, 1) ? "done" : "todo" })));
  const r = shouldReplan({ tasks, today, baseline: base.levels, measured: {} });
  assert.equal(r.replan, true);
  assert.equal(r.reason, "missed");
  assert.equal(r.missed.length, 5);
  const again = buildPlan({ ...base, today });
  assert.equal(again.days[0].day >= today, true);
  assert.equal(again.end, old.end === planEndOf(base) ? addDays(today, 12 * 7 - 1) : again.end);
});

test("re-planning: one missed day does not reshuffle; a half-band change does", () => {
  const tasks = [{ dueDate: addDays(TODAY, -1), status: "todo" }];
  assert.equal(shouldReplan({ tasks, today: TODAY, baseline: base.levels, measured: {} }).replan, false);
  assert.equal(missedDays(tasks, TODAY).length, 1);
  const r = shouldReplan({ tasks: [], today: TODAY, baseline: { reading: 5.5 }, measured: { reading: 6.5 } });
  assert.equal(r.replan, true);
  assert.equal(r.reason, "scores");
});

test("deterministic: same input, same plan", () => {
  assert.deepEqual(buildPlan(base), buildPlan(base));
});

function planEndOf(i: PlannerInput) {
  return buildPlan(i).end;
}
