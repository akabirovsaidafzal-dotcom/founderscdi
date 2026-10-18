"use server";

import { and, desc, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { canSeeStudent, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { taskBand, writingBand } from "@/lib/writing";
import { audit, notify } from "@/lib/audit";

const half = (v: FormDataEntryValue | null) => {
  const n = Math.round(Number(v) * 2) / 2;
  if (!Number.isFinite(n) || n < 0 || n > 9) throw new Error("Scores must be between 0 and 9.");
  return n;
};

export async function saveAssessment(form: FormData) {
  const u = await requireUser(["teacher", "admin"]);
  const attemptId = String(form.get("attemptId"));
  const task = Number(form.get("task"));
  const source = form.get("source") === "official" && u.role === "admin" ? "official" : "teacher";
  const db = await getDb();
  const [a] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, attemptId));
  if (!a) throw new Error("Attempt not found");
  const [s] = await db.select().from(schema.users).where(eq(schema.users.id, a.studentId));
  if (!s || !canSeeStudent(u, s)) throw new Error("Not allowed");
  const criteria = { ta: half(form.get("ta")), cc: half(form.get("cc")), lr: half(form.get("lr")), gra: half(form.get("gra")) };
  const targets = String(form.get("targets") ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 6);
  // a new row each time: earlier assessments (and the AI estimate) stay in the history
  await db.insert(schema.writingAssessments).values({
    id: newId("wa"),
    attemptId,
    studentId: a.studentId,
    taskNumber: task,
    source,
    criteria,
    band: taskBand(criteria),
    feedback: String(form.get("feedback") ?? "").trim() || null,
    targets,
    assessorId: u.id,
    returnedAt: new Date(),
  });

  // attempt band = best available grade per task (official > teacher), Task 2 counts double
  const rows = await db
    .select()
    .from(schema.writingAssessments)
    .where(and(eq(schema.writingAssessments.attemptId, attemptId), inArray(schema.writingAssessments.source, ["teacher", "official"])))
    .orderBy(desc(schema.writingAssessments.createdAt));
  const pick = (t: number) => (rows.find((r) => r.taskNumber === t && r.source === "official") ?? rows.find((r) => r.taskNumber === t))?.band ?? null;
  const scopeTask = a.scope.kind === "task" ? a.scope.task : null;
  const band = scopeTask ? pick(scopeTask) : writingBand(pick(1), pick(2));
  await db.update(schema.attempts).set({ band }).where(eq(schema.attempts.id, attemptId));
  if (a.assignmentId)
    await db
      .update(schema.assignmentStudents)
      .set({ status: "reviewed", reviewedAt: new Date() })
      .where(and(eq(schema.assignmentStudents.assignmentId, a.assignmentId), eq(schema.assignmentStudents.studentId, a.studentId), eq(schema.assignmentStudents.status, "submitted")));
  await notify(a.studentId, {
    kind: "writing",
    title: `${u.fullName} assessed your Writing Task ${task}: ${taskBand(criteria).toFixed(1)}`,
    body: "Open it to read the feedback and your targets.",
    link: `/student/history/${attemptId}`,
  });
  await audit(u.id, "writing.assess", "attempt", attemptId, { task, source, band: taskBand(criteria) });
  redirect(`/teacher/writing/${attemptId}?saved=${task}`);
}
