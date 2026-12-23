"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser, hashPassword, verifyPassword } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { getSettings } from "@/lib/settings";
import { audit, notify } from "@/lib/audit";

export type FormState = { ok?: string; error?: string } | undefined;

/** Students can switch teacher themselves. History, plans, scores and points stay with the student. */
export async function changeTeacher(_: FormState, form: FormData): Promise<FormState> {
  const u = await requireUser(["student"]);
  const to = String(form.get("teacherId") ?? "");
  if (!to) return { error: "Choose a teacher." };
  if (to === u.teacherId) return { error: "This is already your teacher." };
  const db = await getDb();
  const [t] = await db.select().from(schema.users).where(eq(schema.users.id, to));
  if (!t || t.role !== "teacher") return { error: "Teacher not found." };
  const s = await getSettings(db);
  const status = s.teacherChange.requireApproval ? "pending" : "approved";
  await db.insert(schema.teacherChanges).values({ id: newId("tc"), studentId: u.id, fromTeacherId: u.teacherId, toTeacherId: to, requestedBy: u.id, status });
  if (status === "approved") {
    await db.update(schema.users).set({ teacherId: to, isFounders: true }).where(eq(schema.users.id, u.id));
    await notify(to, { kind: "student", title: `${u.fullName} joined your students`, body: `Student ID ${u.publicId}. Their full history moved with them.`, link: `/teacher/students/${u.id}` });
    if (u.teacherId) await notify(u.teacherId, { kind: "student", title: `${u.fullName} moved to ${t.fullName}`, link: `/teacher/students` });
  }
  await audit(u.id, "student.teacher_change", "user", u.id, { from: u.teacherId, to, status });
  revalidatePath("/student/profile");
  return { ok: status === "approved" ? `Your teacher is now ${t.fullName}. All your results stay with you.` : "Request sent — Founders will confirm the change." };
}

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const u = await requireUser(["student"]);
  const phone = String(form.get("phone") ?? "").trim();
  const examDate = String(form.get("examDate") ?? "") || null;
  const target = Number(form.get("targetBand")) || null;
  if (phone && (phone.length > 25 || !/^\+?[\d\s()-]{9,}$/.test(phone))) return { error: "Enter a valid phone number, e.g. +998 90 123 45 67." };
  if (examDate && (!/^\d{4}-\d{2}-\d{2}$/.test(examDate) || Number.isNaN(Date.parse(examDate)))) return { error: "Choose a valid exam date." };
  if (target !== null && (target < 4 || target > 9 || target * 2 !== Math.round(target * 2))) return { error: "Choose a target band between 4.0 and 9.0." };
  const db = await getDb();
  await db.update(schema.users).set({ phone: phone || null, examDate, targetBand: target }).where(eq(schema.users.id, u.id));
  revalidatePath("/student/profile");
  return { ok: "Saved." };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const u = await requireUser();
  const cur = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const staff = u.role !== "student";
  if (next.length < (staff ? 8 : 6)) return { error: `Use at least ${staff ? 8 : 6} characters.` };
  if (next.length > 72) return { error: "Use 72 characters at most." };
  if (staff && /^(superadmin|teacher|creator|admin)\d*$/i.test(next)) return { error: "Choose a password that isn’t based on your role." };
  if (next === cur) return { error: "The new password is the same as the current one." };
  if (!(await verifyPassword(cur, u.passwordHash))) return { error: "Current password is not correct." };
  const db = await getDb();
  await db
    .update(schema.users)
    .set({ passwordHash: await hashPassword(next), meta: sql`coalesce(${schema.users.meta}, '{}'::jsonb) - 'weakPassword'` })
    .where(eq(schema.users.id, u.id));
  await audit(u.id, "auth.password_change", "user", u.id);
  return { ok: "Password changed." };
}
