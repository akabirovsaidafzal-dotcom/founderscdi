/* Demo data for local development and reviews: one Founders student with ~5 weeks of history. */
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "../src/lib/db";
import { newId, nameKey } from "../src/lib/ids";
import { hashPassword } from "../src/lib/password";
import { applyScope, scopeDuration, scopeKey, scoreAttempt, iterQuestions } from "../src/lib/tests/engine";
import type { Answers, TestContent } from "../src/lib/tests/types";
import { generatePlan } from "../src/lib/plan";
import { addDays, isoDay, nextSundays } from "../src/lib/dates";
import { taskBand } from "../src/lib/writing";

// deterministic pseudo-random
let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const SKILL_P: Record<string, number> = {
  TRUE_FALSE_NOT_GIVEN: 0.45,
  YES_NO_NOT_GIVEN: 0.5,
  MATCHING_HEADINGS: 0.55,
  MULTIPLE_CHOICE: 0.68,
  SUMMARY_COMPLETION: 0.72,
  NOTE_COMPLETION: 0.78,
  FORM_COMPLETION: 0.85,
  MAP_LABELING: 0.5,
};

export async function seedDemo() {
  const db = await getDb();
  const [exists] = await db.select().from(schema.users).where(eq(schema.users.username, "aziza"));
  if (exists) {
    console.log("Demo data already present.");
    return;
  }
  const pw = process.env.SEED_DEMO_PASSWORD;
  if (!pw) throw new Error("Set SEED_DEMO_PASSWORD to seed the demo student.");
  const [teacher] = await db.select().from(schema.users).where(eq(schema.users.username, "madina.rahimova"));
  const sid = newId("usr");
  await db.insert(schema.users).values({
    id: sid,
    publicId: "FC10001",
    role: "student",
    fullName: "Aziza Karimova",
    fullNameKey: nameKey("Aziza Karimova"),
    username: "aziza",
    phone: "+998901234567",
    passwordHash: await hashPassword(pw),
    isFounders: true,
    teacherId: teacher?.id ?? null,
    groupName: "IELTS 7+ · Evening A",
    level: "Upper-Intermediate",
    targetBand: 7,
  });
  await db.execute(sql`select setval('student_no_seq', 10001)`);

  const tests = await db.select().from(schema.tests).where(eq(schema.tests.kind, "test"));
  const byKey = new Map(tests.map((t) => [`${t.skill}-${t.number}`, t]));
  const versions = await db.select().from(schema.testVersions);
  const vById = new Map(versions.map((v) => [v.id, v]));

  const plan: { key: string; scope: { kind: "full" } | { kind: "part"; part: number }; daysAgo: number; drift: number }[] = [
    { key: "reading-1", scope: { kind: "full" }, daysAgo: 34, drift: 0 },
    { key: "listening-1", scope: { kind: "full" }, daysAgo: 33, drift: 0 },
    { key: "reading-2", scope: { kind: "part", part: 1 }, daysAgo: 30, drift: 0.02 },
    { key: "listening-2", scope: { kind: "part", part: 2 }, daysAgo: 28, drift: 0.03 },
    { key: "reading-3", scope: { kind: "full" }, daysAgo: 25, drift: 0.04 },
    { key: "listening-3", scope: { kind: "full" }, daysAgo: 21, drift: 0.05 },
    { key: "reading-4", scope: { kind: "part", part: 2 }, daysAgo: 17, drift: 0.07 },
    { key: "reading-5", scope: { kind: "full" }, daysAgo: 12, drift: 0.09 },
    { key: "listening-4", scope: { kind: "full" }, daysAgo: 9, drift: 0.1 },
    { key: "reading-6", scope: { kind: "full" }, daysAgo: 4, drift: 0.12 },
    { key: "listening-5", scope: { kind: "full" }, daysAgo: 2, drift: 0.13 },
  ];
  const counts = new Map<string, number>();
  for (const p of plan) {
    const t = byKey.get(p.key);
    if (!t?.currentVersionId) continue;
    const v = vById.get(t.currentVersionId)!;
    const content = applyScope(v.content as TestContent, p.scope);
    const answers: Answers = {};
    for (const { group, q } of iterQuestions(content)) {
      const prob = Math.min(0.95, (SKILL_P[group.category] ?? 0.66) + p.drift);
      const right = rnd() < prob;
      if (group.render === "MCQ_MULTIPLE") {
        const want = q.answer as string[];
        answers[q.id] = right ? want : [want[0], (q.options ?? []).find((o) => !want.includes(o.id))?.id ?? "A"];
      } else if (right) answers[q.id] = Array.isArray(q.answer) ? q.answer[0] : q.answer;
      else if (rnd() < 0.15) answers[q.id] = "";
      else {
        const opts = q.options ?? group.options;
        if (group.render === "TFNG") answers[q.id] = ["TRUE", "FALSE", "NOT GIVEN"].find((x) => x !== q.answer && rnd() < 0.6) ?? "NOT GIVEN";
        else if (group.render === "YNNG") answers[q.id] = ["YES", "NO", "NOT GIVEN"].find((x) => x !== q.answer) ?? "NO";
        else if (opts?.length) answers[q.id] = opts.find((o) => o.id !== q.answer)?.id ?? opts[0].id;
        else answers[q.id] = String(q.answer).slice(0, -1) || "x";
      }
    }
    const result = scoreAttempt(content, answers);
    const started = new Date(`${addDays(isoDay(), -p.daysAgo)}T15:00:00+05:00`);
    const minutes = scopeDuration(v.content as TestContent, p.scope);
    const spent = Math.round(minutes * 60 * (0.75 + rnd() * 0.2));
    const n = (counts.get(t.id) ?? 0) + 1;
    counts.set(t.id, n);
    await db.insert(schema.attempts).values({
      id: newId("att"),
      studentId: sid,
      testId: t.id,
      versionId: v.id,
      skill: t.skill,
      scope: p.scope,
      scopeKey: scopeKey(p.scope),
      mode: p.scope.kind === "full" ? "exam" : "practice",
      status: "submitted",
      startedAt: started,
      deadlineAt: new Date(started.getTime() + minutes * 60000),
      submittedAt: new Date(started.getTime() + spent * 1000),
      answers: answers as Record<string, unknown>,
      result,
      rawScore: result.raw,
      maxScore: result.max,
      band: result.band,
      timeSpentSec: spent,
      attemptNo: n,
    });
  }

  // two writing attempts with teacher assessments
  for (const [k, daysAgo, crit] of [
    ["writing-1", 26, { ta: 5.5, cc: 6, lr: 5.5, gra: 5.5 }],
    ["writing-2", 8, { ta: 6, cc: 6.5, lr: 6, gra: 6 }],
  ] as const) {
    const t = byKey.get(k);
    if (!t?.currentVersionId) continue;
    const started = new Date(`${addDays(isoDay(), -daysAgo)}T16:00:00+05:00`);
    const attId = newId("att");
    const essay2 =
      "In recent years, the question of how governments should spend education budgets has become increasingly important. While some people argue that vocational training deserves more funding, I believe that both forms of education are necessary, although practical courses deserve greater support than they currently receive.\n\nOn the one hand, vocational programmes prepare young people directly for employment. Mechanics, electricians and hairdressers are always in demand, and these courses are usually shorter and cheaper than a university degree. As a result, students can start earning money sooner and avoid large debts.\n\nOn the other hand, universities train doctors, engineers and scientists, whose work is essential for the development of a country. Without investment in higher education, a nation would depend on other countries for innovation.\n\nIn conclusion, governments should increase funding for vocational training while continuing to support universities.";
    const essay1 =
      "The diagram illustrates how electricity is produced from coal. Overall, the process involves several stages, beginning with the mining of coal and ending with the distribution of electricity to homes.\n\nFirst, coal is extracted from the ground and transported by train to the power station. There it is crushed and burned in a furnace, which heats water in a boiler and produces steam. The steam then drives a turbine connected to a generator, where electricity is created. Finally, the electricity passes through transformers and is sent along power lines to consumers.";
    await db.insert(schema.attempts).values({
      id: attId,
      studentId: sid,
      testId: t.id,
      versionId: t.currentVersionId,
      skill: "writing",
      scope: { kind: "full" },
      scopeKey: "full",
      mode: "exam",
      status: "submitted",
      startedAt: started,
      deadlineAt: new Date(started.getTime() + 3600000),
      submittedAt: new Date(started.getTime() + 3300000),
      answers: { task1: essay1, task2: essay2 },
      result: { items: [], raw: 0, max: 0, band: null, projected: false, byCategory: {}, byPart: {}, writing: [] },
      timeSpentSec: 3300,
      attemptNo: 1,
    });
    for (const task of [1, 2]) {
      await db.insert(schema.writingAssessments).values({
        id: newId("wa"),
        attemptId: attId,
        studentId: sid,
        taskNumber: task,
        source: "teacher",
        criteria: crit,
        band: taskBand(crit),
        feedback:
          task === 2
            ? "Clear position and logical paragraphs. To reach 7, develop each main idea with a specific example and vary your linking words (you rely on ‘On the one hand / On the other hand’)."
            : "Good overview. Add more precise process verbs (e.g. ‘is conveyed’, ‘is converted’) and mention every stage in the diagram.",
        assessorId: teacher?.id,
        returnedAt: new Date(started.getTime() + 86400000),
      });
    }
    await db
      .update(schema.attempts)
      .set({ band: Math.round(((taskBand(crit) + 2 * taskBand(crit)) / 3) * 2) / 2 })
      .where(eq(schema.attempts.id, attId));
  }

  await db.insert(schema.pointTransactions).values([
    { id: newId("pt"), studentId: sid, amount: 50, reason: "welcome", refId: "welcome" },
    { id: newId("pt"), studentId: sid, amount: 160, reason: "first_completion", refId: "demo-history" },
    { id: newId("pt"), studentId: sid, amount: 15, reason: "improvement", refId: "reading:6" },
  ]);

  await generatePlan(
    sid,
    {
      targetBand: 7,
      examDate: addDays(isoDay(), 49),
      goal: "university",
      previousIelts: null,
      selfLevel: "upper",
      struggles: ["TRUE_FALSE_NOT_GIVEN", "MATCHING_HEADINGS", "VOCABULARY"],
      dailyMinutes: 60,
      days: [1, 2, 3, 4, 5, 6],
      focus: "balanced",
    },
    sid,
  );

  // an upcoming exam mock (restricted full mock) assigned to her
  const [admin] = await db.select().from(schema.users).where(eq(schema.users.username, "admin"));
  const items = (["listening-20", "reading-20", "writing-20"] as const)
    .map((k) => byKey.get(k))
    .filter(Boolean)
    .map((t) => ({ testId: t!.id, scope: { kind: "full" as const } }));
  const sunday = nextSundays(1)[0];
  const aid = newId("asg");
  await db.insert(schema.assignments).values({
    id: aid,
    kind: "exam_mock",
    title: "CDI Exam Mock — Week 7",
    items,
    scheduledAt: new Date(`${sunday}T09:00:00+05:00`),
    opensAt: new Date(`${addDays(isoDay(), -1)}T00:00:00+05:00`),
    dueAt: new Date(`${sunday}T23:59:00+05:00`),
    targetType: "students",
    createdBy: admin?.id ?? sid,
  });
  await db.insert(schema.assignmentStudents).values({ assignmentId: aid, studentId: sid });
  await db
    .update(schema.tests)
    .set({ visibility: "mock_only" })
    .where(and(eq(schema.tests.kind, "test"), eq(schema.tests.number, 20)));

  await db.insert(schema.notifications).values({
    id: newId("ntf"),
    userId: sid,
    kind: "mock",
    title: `Exam mock on ${sunday}`,
    body: "Your teacher assigned a full CDI exam mock. It opens today.",
    link: "/student/mocks",
  });
  console.log("Demo student created (username: aziza).");
}
