"use server";

import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canSeeStudent, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import type { PlanTaskRef } from "@/lib/db/schema";
import { newId } from "@/lib/ids";
import { activePlan } from "@/lib/plan";
import { award } from "@/lib/points";
import { audit, notify } from "@/lib/audit";
import { CATEGORY_LABEL } from "@/lib/tests/engine";

async function guard(studentId: string) {
  const u = await requireUser(["teacher", "admin"]);
  const db = await getDb();
  const [s] = await db.select().from(schema.users).where(eq(schema.users.id, studentId));
  if (!s || s.role !== "student" || !canSeeStudent(u, s)) throw new Error("Not allowed");
  return { u, s, db };
}

const TaskInput = z.object({
  studentId: z.string(),
  kind: z.enum(["reading_part", "listening_part", "writing_task1", "writing_task2", "full_listening", "full_reading", "full_writing", "drill", "vocab", "typing", "review"]),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().optional(),
  note: z.string().max(300).optional(),
  points: z.coerce.number().int().min(0).max(200).default(10),
});

export async function addTask(form: FormData) {
  const d = TaskInput.parse(Object.fromEntries(form));
  const { u, db } = await guard(d.studentId);
  const plan = await activePlan(d.studentId);
  if (!plan) throw new Error("The student has no plan yet.");
  const map: Record<string, { title: string; ref: PlanTaskRef; minutes: number; skill: string | null }> = {
    reading_part: { title: "Reading passage practice", ref: { kind: "test", skill: "reading", scope: "part", part: 1 }, minutes: 20, skill: "reading" },
    listening_part: { title: "Listening part practice", ref: { kind: "test", skill: "listening", scope: "part", part: 1 }, minutes: 10, skill: "listening" },
    writing_task1: { title: "Writing Task 1 report", ref: { kind: "test", skill: "writing", scope: "task", part: 1 }, minutes: 20, skill: "writing" },
    writing_task2: { title: "Writing Task 2 essay", ref: { kind: "test", skill: "writing", scope: "task", part: 2 }, minutes: 40, skill: "writing" },
    full_listening: { title: "Full Listening test", ref: { kind: "test", skill: "listening", scope: "full" }, minutes: 35, skill: "listening" },
    full_reading: { title: "Full Reading test", ref: { kind: "test", skill: "reading", scope: "full" }, minutes: 60, skill: "reading" },
    full_writing: { title: "Full Writing test", ref: { kind: "test", skill: "writing", scope: "full" }, minutes: 60, skill: "writing" },
    drill: { title: `Focus drill: ${CATEGORY_LABEL[d.category ?? ""] ?? "question type"}`, ref: { kind: "drill", questionType: d.category ?? "TRUE_FALSE_NOT_GIVEN" }, minutes: 10, skill: null },
    vocab: { title: "Vocabulary practice", ref: { kind: "vocab" }, minutes: 10, skill: null },
    typing: { title: "Typing practice", ref: { kind: "typing" }, minutes: 10, skill: null },
    review: { title: "Review your mistakes", ref: { kind: "review" }, minutes: 10, skill: null },
  };
  const t = map[d.kind];
  const existing = await db.select().from(schema.planTasks).where(and(eq(schema.planTasks.planId, plan.id), eq(schema.planTasks.dueDate, d.dueDate)));
  await db.insert(schema.planTasks).values({
    id: newId("tsk"),
    planId: plan.id,
    studentId: d.studentId,
    dueDate: d.dueDate,
    sort: existing.length,
    title: t.title,
    skill: t.skill,
    ref: t.ref,
    reason: d.note?.trim() || `Added by your teacher ${u.fullName}.`,
    minutes: t.minutes,
    points: d.points,
    source: "teacher",
  });
  await notify(d.studentId, { kind: "plan", title: "Your teacher added a task to your plan", body: `${t.title} — ${d.dueDate}`, link: "/student/plan" });
  await audit(u.id, "plan.task_add", "user", d.studentId, { kind: d.kind, dueDate: d.dueDate });
  revalidatePath(`/teacher/students/${d.studentId}`);
}

export async function updateTask(form: FormData) {
  const taskId = String(form.get("taskId"));
  const op = String(form.get("op"));
  const db = await getDb();
  const [t] = await db.select().from(schema.planTasks).where(eq(schema.planTasks.id, taskId));
  if (!t) return;
  const { u } = await guard(t.studentId);
  if (op === "remove") await db.update(schema.planTasks).set({ status: "skipped" }).where(eq(schema.planTasks.id, taskId));
  if (op === "restore") await db.update(schema.planTasks).set({ status: "todo" }).where(eq(schema.planTasks.id, taskId));
  if (op === "date") {
    const date = String(form.get("dueDate"));
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) await db.update(schema.planTasks).set({ dueDate: date }).where(eq(schema.planTasks.id, taskId));
  }
  if (op === "up" || op === "down") {
    const day = await db.select().from(schema.planTasks).where(and(eq(schema.planTasks.planId, t.planId), eq(schema.planTasks.dueDate, t.dueDate))).orderBy(asc(schema.planTasks.sort));
    const i = day.findIndex((x) => x.id === t.id);
    const j = op === "up" ? i - 1 : i + 1;
    if (j >= 0 && j < day.length) {
      const order = [...day];
      [order[i], order[j]] = [order[j], order[i]];
      for (let k = 0; k < order.length; k++) await db.update(schema.planTasks).set({ sort: k }).where(eq(schema.planTasks.id, order[k].id));
    }
  }
  await audit(u.id, `plan.task_${op}`, "plan_task", taskId);
  revalidatePath(`/teacher/students/${t.studentId}`);
}

export async function approvePlan(form: FormData) {
  const studentId = String(form.get("studentId"));
  const { u, db } = await guard(studentId);
  const plan = await activePlan(studentId);
  if (!plan) return;
  await db.update(schema.plans).set({ approvedBy: u.id }).where(eq(schema.plans.id, plan.id));
  await notify(studentId, { kind: "plan", title: `${u.fullName} approved your study plan`, link: "/student/plan" });
  await audit(u.id, "plan.approve", "plan", plan.id);
  revalidatePath(`/teacher/students/${studentId}`);
}

export async function grantPoints(form: FormData) {
  const studentId = String(form.get("studentId"));
  const amount = Math.round(Number(form.get("amount")));
  const note = String(form.get("note") ?? "").slice(0, 200);
  const { u } = await guard(studentId);
  if (!amount || Math.abs(amount) > 500) throw new Error("Amount must be between -500 and 500.");
  if (amount < 0 && u.role !== "admin") throw new Error("Only admins can deduct points.");
  await award(studentId, amount, "adjustment", newId("adj"), note || `From ${u.fullName}`, u.id);
  await notify(studentId, { kind: "reward", title: amount > 0 ? `+${amount} IELTSPoints from ${u.fullName}` : `${amount} IELTSPoints (correction)`, body: note, link: "/student/rewards" });
  await audit(u.id, "points.adjust", "user", studentId, { amount, note });
  revalidatePath(`/teacher/students/${studentId}`);
}

export async function sendReminder(form: FormData) {
  const studentId = String(form.get("studentId"));
  const message = String(form.get("message") ?? "").trim().slice(0, 300);
  const { u } = await guard(studentId);
  await notify(studentId, { kind: "reminder", title: `Message from ${u.fullName}`, body: message || "Don’t forget today’s plan tasks!", link: "/student/plan" });
  await audit(u.id, "student.remind", "user", studentId);
  revalidatePath(`/teacher/students/${studentId}`);
}

export async function reassignTeacher(form: FormData) {
  const studentId = String(form.get("studentId"));
  const to = String(form.get("teacherId"));
  const { u, s, db } = await guard(studentId);
  if (!to || to === s.teacherId) return;
  await db.insert(schema.teacherChanges).values({ id: newId("tc"), studentId, fromTeacherId: s.teacherId, toTeacherId: to, requestedBy: u.id, status: "approved", decidedBy: u.id, note: "Changed by staff" });
  await db.update(schema.users).set({ teacherId: to, isFounders: true }).where(eq(schema.users.id, studentId));
  await notify(to, { kind: "student", title: `${s.fullName} was assigned to you`, link: `/teacher/students/${studentId}` });
  await audit(u.id, "student.teacher_change", "user", studentId, { from: s.teacherId, to });
  revalidatePath(`/teacher/students/${studentId}`);
}

export async function updateStudentInfo(form: FormData) {
  const studentId = String(form.get("studentId"));
  const { u, db } = await guard(studentId);
  await db
    .update(schema.users)
    .set({ groupName: String(form.get("groupName") ?? "").trim() || null, level: String(form.get("level") ?? "").trim() || null })
    .where(eq(schema.users.id, studentId));
  await audit(u.id, "student.update", "user", studentId);
  revalidatePath(`/teacher/students/${studentId}`);
}
