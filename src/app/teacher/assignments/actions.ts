"use server";

import { and, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import type { AttemptScope } from "@/lib/db/schema";
import { newId } from "@/lib/ids";
import { parseScope } from "@/lib/tests/engine";
import { studentsFor } from "@/lib/staff";
import { audit, notify } from "@/lib/audit";
import { fmtDateTime } from "@/lib/dates";

const toDate = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return s ? new Date(`${s}:00+05:00`) : null; // datetime-local in Tashkent time
};

export async function createAssignment(form: FormData) {
  const u = await requireUser(["teacher", "admin"]);
  const db = await getDb();
  const kind = form.get("kind") === "exam_mock" ? "exam_mock" : "practice";
  let items: { testId: string; scope: AttemptScope }[] = [];
  if (kind === "exam_mock") {
    items = ["listening", "reading", "writing"]
      .map((s) => String(form.get(`mock_${s}`) ?? ""))
      .filter(Boolean)
      .map((testId) => ({ testId, scope: { kind: "full" as const } }));
    if (!items.length) throw new Error("Choose at least one section for the mock.");
  } else {
    const testId = String(form.get("testId") ?? "");
    if (!testId) throw new Error("Choose a test.");
    items = [{ testId, scope: parseScope(String(form.get("scope") ?? "full")) }];
  }
  const tests = await db.select().from(schema.tests).where(inArray(schema.tests.id, items.map((i) => i.testId)));
  const title = String(form.get("title") ?? "").trim() || (kind === "exam_mock" ? "CDI Exam Mock" : tests[0]?.title ?? "Assignment");

  // targets
  const target = String(form.get("target") ?? "students");
  const visible = await studentsFor(u);
  let studentIds: string[] = [];
  if (target === "students") studentIds = form.getAll("studentIds").map(String);
  if (target === "group") {
    const g = String(form.get("group") ?? "").trim().toLowerCase();
    studentIds = visible.filter((s) => (s.groupName ?? "").toLowerCase() === g).map((s) => s.id);
  }
  if (target === "all") studentIds = visible.map((s) => s.id);
  studentIds = studentIds.filter((id) => visible.some((s) => s.id === id)); // teachers only assign their own students
  if (!studentIds.length) throw new Error("No students selected.");

  const scheduled = toDate(form.get("scheduledAt"));
  const opens = toDate(form.get("opensAt")) ?? scheduled;
  const due = toDate(form.get("dueAt"));
  const repeat = Math.max(1, Math.min(12, Number(form.get("repeatWeeks") ?? 1) || 1));
  const duration = Number(form.get("duration")) || null;
  const created: string[] = [];
  for (let w = 0; w < repeat; w++) {
    const shift = (d: Date | null) => (d ? new Date(d.getTime() + w * 7 * 86400000) : null);
    const id = newId("asg");
    await db.insert(schema.assignments).values({
      id,
      kind,
      title: repeat > 1 ? `${title} · week ${w + 1}` : title,
      items,
      scheduledAt: shift(scheduled),
      opensAt: shift(opens),
      dueAt: shift(due),
      durationOverrideMin: duration,
      targetType: target === "group" ? "group" : target === "all" ? "teacher" : "students",
      targetValue: target === "group" ? String(form.get("group")) : null,
      createdBy: u.id,
      note: String(form.get("note") ?? "").trim() || null,
    });
    await db.insert(schema.assignmentStudents).values(studentIds.map((sid) => ({ assignmentId: id, studentId: sid }))).onConflictDoNothing();
    for (const sid of studentIds)
      await notify(sid, {
        kind: kind === "exam_mock" ? "mock" : "assignment",
        title: kind === "exam_mock" ? `Exam mock assigned: ${shift(scheduled) ? fmtDateTime(shift(scheduled)) : "open now"}` : `New assignment: ${title}`,
        body: kind === "exam_mock" ? "Full Listening → Reading → Writing under exam conditions." : `From ${u.fullName}${due ? ` · due ${fmtDateTime(shift(due))}` : ""}`,
        link: kind === "exam_mock" ? "/student/mocks" : `/student/tests/${items[0].testId}/start?scope=${scopeParam(items[0].scope)}&assignment=${id}`,
        dedupeKey: `asg:${id}`,
      });
    created.push(id);
  }
  await audit(u.id, "assignment.create", "assignment", created[0], { kind, students: studentIds.length, repeat });
  redirect(`/teacher/assignments/${created[0]}?created=1`);
}

function scopeParam(s: AttemptScope) {
  return s.kind === "full" ? "full" : s.kind === "part" ? `part:${s.part}` : s.kind === "task" ? `task:${s.task}` : "full";
}

export async function archiveAssignment(form: FormData) {
  const u = await requireUser(["teacher", "admin"]);
  const id = String(form.get("id"));
  const db = await getDb();
  const [a] = await db.select().from(schema.assignments).where(eq(schema.assignments.id, id));
  if (!a || (u.role !== "admin" && a.createdBy !== u.id)) throw new Error("Not allowed");
  await db.update(schema.assignments).set({ archived: !a.archived }).where(eq(schema.assignments.id, id));
  await audit(u.id, a.archived ? "assignment.restore" : "assignment.archive", "assignment", id);
  redirect("/teacher/assignments");
}

export async function remindAssignment(form: FormData) {
  const u = await requireUser(["teacher", "admin"]);
  const id = String(form.get("id"));
  const db = await getDb();
  const [a] = await db.select().from(schema.assignments).where(eq(schema.assignments.id, id));
  if (!a || (u.role !== "admin" && a.createdBy !== u.id)) throw new Error("Not allowed");
  const open = await db
    .select()
    .from(schema.assignmentStudents)
    .where(and(eq(schema.assignmentStudents.assignmentId, id), inArray(schema.assignmentStudents.status, ["assigned", "started"])));
  for (const r of open) await notify(r.studentId, { kind: "reminder", title: `Reminder: ${a.title}`, body: `From ${u.fullName}`, link: a.kind === "exam_mock" ? "/student/mocks" : "/student" });
  await audit(u.id, "assignment.remind", "assignment", id, { count: open.length });
  redirect(`/teacher/assignments/${id}?reminded=${open.length}`);
}
