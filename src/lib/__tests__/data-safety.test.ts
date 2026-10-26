/*
 * Data safety for the Speaking removal and the adaptive planner, against a real database
 * (a throw-away PGlite copy of the schema, migrated from ./drizzle). It seeds the kind of data
 * that already exists in production (Speaking results, Speaking focus, Speaking attempts and tests),
 * runs the new code paths, and proves nothing was deleted or altered, while nothing Speaking is read.
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { addDays, isoDay } from "../dates";

process.env.PGLITE_DIR = mkdtempSync(path.join(tmpdir(), "fcdi-safety-"));
delete process.env.DATABASE_URL;

type Mods = {
  db: typeof import("../db");
  plan: typeof import("../plan");
  student: typeof import("../student");
  journey: typeof import("../journey");
};
let m: Mods;
const SID = "usr_safety";
const today = isoDay();

before(async () => {
  m = { db: await import("../db"), plan: await import("../plan"), student: await import("../student"), journey: await import("../journey") };
  const db = await m.db.getDb();
  const { schema } = m.db;
  await db.insert(schema.users).values({
    id: SID,
    publicId: "FC99999",
    role: "student",
    fullName: "Safety Test",
    fullNameKey: "safety test",
    onboarded: true,
    targetBand: 6.5,
    meta: { ieltsResults: [{ overall: 6.5, listening: 7, reading: 6.5, writing: 6, speaking: 6.5, recordedAt: "2026-01-10T10:00:00Z" }] },
  });
  await db.insert(schema.tests).values({ id: "tst_sp", slug: "speaking-1", skill: "speaking", number: 1, title: "Speaking draft", status: "draft" });
  // a Speaking attempt yesterday and nothing else: it must not count towards the streak
  await db.insert(schema.attempts).values({
    id: "att_sp",
    studentId: SID,
    testId: "tst_sp",
    versionId: "v1",
    skill: "speaking",
    scope: { kind: "full" },
    scopeKey: "full",
    mode: "practice",
    status: "submitted",
    deadlineAt: new Date(),
    submittedAt: new Date(`${addDays(today, -1)}T08:00:00Z`),
    band: 6.5,
  } as typeof schema.attempts.$inferInsert);
  // an older plan whose questionnaire still has Speaking focus, with five missed days and one finished task
  await db.insert(schema.plans).values({
    id: "plan_old",
    studentId: SID,
    version: 1,
    status: "active",
    questionnaire: { targetBand: 6.5, examDate: null, goal: "university", previousIelts: null, selfLevel: "intermediate", struggles: [], dailyMinutes: 20, days: [0, 1, 2, 3, 4, 5, 6], focus: "balanced", speakingFocus: ["PART2", "FLUENCY"] },
    baseline: { listening: 5.5, reading: 5.5, writing: 5 },
    targetBand: 6.5,
    startDate: addDays(today, -7),
    endDate: addDays(today, 60),
    dailyMinutes: 20,
    rationale: [],
    createdBy: SID,
  });
  const rows = [];
  for (let d = -6; d <= 3; d++)
    rows.push({ id: `tsk_${d + 10}`, planId: "plan_old", studentId: SID, dueDate: addDays(today, d), sort: 0, title: "Listening part practice", skill: "listening", ref: { kind: "test" as const, skill: "listening" as const, scope: "part" as const, part: 1 }, reason: "x", minutes: 20, points: 10, status: (d === -6 ? "done" : "todo") as "done" | "todo", completedAt: d === -6 ? new Date() : null });
  await db.insert(schema.planTasks).values(rows);
});

test("streak ignores attempts of the removed skill", async () => {
  const { streak } = await m.student.activityStreak(SID);
  assert.equal(streak, 0);
});

test("results: Speaking bands are not read, and the stored result is untouched", async () => {
  const db = await m.db.getDb();
  const [u] = await db.select().from(m.db.schema.users).where(eq(m.db.schema.users.id, SID));
  const shown = m.journey.readResults(u.meta);
  assert.equal(shown.length, 1);
  assert.equal("speaking" in shown[0] && shown[0]["speaking" as keyof (typeof shown)[0]] !== undefined, false);
  assert.equal(((u.meta.ieltsResults as Record<string, number>[])[0]).speaking, 6.5, "stored value kept");
});

test("re-plan after 5 missed days: nothing is deleted, finished work stays, old questionnaire keeps its Speaking focus", async () => {
  const db = await m.db.getDb();
  const { schema } = m.db;
  const before = await db.select().from(schema.planTasks).where(eq(schema.planTasks.studentId, SID));
  const r = await m.plan.maybeReplan(SID);
  assert.ok(r, "re-planned");
  assert.equal(r!.reason, "missed");
  const after = await db.select().from(schema.planTasks).where(eq(schema.planTasks.studentId, SID));
  // every old row still exists
  for (const b of before) assert.ok(after.some((a) => a.id === b.id), `kept ${b.id}`);
  // the finished task is unchanged
  const done = after.find((a) => a.id === "tsk_4")!;
  assert.equal(done.status, "done");
  // missed days are marked, not removed; the new plan starts today
  assert.ok(after.filter((a) => a.completedRef === "missed").length >= 5);
  assert.ok(after.some((a) => a.dueDate === today && a.status === "todo" && a.completedRef === null));
  // the stored questionnaire still holds the old Speaking focus (stored, never read)
  const [p] = await db.select().from(schema.plans).where(eq(schema.plans.id, "plan_old"));
  assert.deepEqual((p.questionnaire as { speakingFocus?: string[] }).speakingFocus, ["PART2", "FLUENCY"]);
  // and the Speaking test and attempt are still in the database
  assert.equal((await db.select().from(schema.tests).where(eq(schema.tests.id, "tst_sp"))).length, 1);
  assert.equal((await db.select().from(schema.attempts).where(eq(schema.attempts.id, "att_sp"))).length, 1);
});

test("a second visit the same day does not re-plan again", async () => {
  assert.equal(await m.plan.maybeReplan(SID), null);
});
