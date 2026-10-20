"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { hashPassword, requireUser } from "@/lib/auth";
import { getDb, nextStudentPublicId, schema } from "@/lib/db";
import type { Role } from "@/lib/db/schema";
import { nameKey, newId } from "@/lib/ids";
import { audit, notify } from "@/lib/audit";
import { parseCsv } from "@/lib/csv";
import { setFlash } from "@/lib/flash";

const randomPw = () => Math.random().toString(36).slice(2, 6) + Math.random().toString(36).slice(2, 6).toUpperCase();

export async function createStudent(form: FormData) {
  const u = await requireUser(["admin"]);
  const fullName = String(form.get("fullName") ?? "").trim().replace(/\s+/g, " ");
  if (fullName.split(" ").length < 2) throw new Error("Full name required");
  const db = await getDb();
  const pw = String(form.get("password") ?? "").trim() || randomPw();
  const teacherId = String(form.get("teacherId") ?? "") || null;
  const id = newId("usr");
  const publicId = await nextStudentPublicId(db);
  await db.insert(schema.users).values({
    id,
    publicId,
    role: "student",
    fullName,
    fullNameKey: nameKey(fullName),
    phone: String(form.get("phone") ?? "").trim() || null,
    groupName: String(form.get("groupName") ?? "").trim() || null,
    passwordHash: await hashPassword(pw),
    isFounders: Boolean(teacherId),
    teacherId,
  });
  if (teacherId) await db.insert(schema.teacherChanges).values({ id: newId("tc"), studentId: id, toTeacherId: teacherId, requestedBy: u.id, status: "approved", note: "Created by admin" });
  await audit(u.id, "student.create", "user", id, { publicId });
  await setFlash({ title: `Student ${publicId} created`, body: "Temporary password — give it to the student; they can change it in their profile:", secret: pw, tone: "green" });
  redirect("/admin/students");
}

export async function importStudents(form: FormData) {
  const u = await requireUser(["admin"]);
  const file = form.get("file") as File | null;
  if (!file || !file.size) throw new Error("Choose a CSV file");
  const rows = parseCsv(await file.text());
  const db = await getDb();
  const teachers = await db.select().from(schema.users).where(eq(schema.users.role, "teacher"));
  let n = 0;
  for (const r of rows) {
    const fullName = (r["full name"] ?? r["name"] ?? r["fullname"] ?? "").replace(/\s+/g, " ").trim();
    if (fullName.split(" ").length < 2) continue;
    const t = teachers.find((x) => nameKey(x.fullName) === nameKey(r["teacher"] ?? "") || x.publicId === r["teacher"]);
    const pw = r["password"] || randomPw();
    const publicId = await nextStudentPublicId(db);
    const id = newId("usr");
    await db.insert(schema.users).values({
      id,
      publicId,
      role: "student",
      fullName,
      fullNameKey: nameKey(fullName),
      phone: r["phone"] || null,
      groupName: r["group"] || null,
      passwordHash: await hashPassword(pw),
      isFounders: Boolean(t),
      teacherId: t?.id ?? null,
    });
    n++;
  }
  await audit(u.id, "student.import", "user", null, { count: n });
  await setFlash({ title: `${n} students imported`, body: "Temporary passwords were generated (or taken from the CSV). Reset a student’s password from their profile to share it.", tone: "green" });
  redirect("/admin/students");
}

export async function setUserStatus(form: FormData) {
  const u = await requireUser(["admin"]);
  const id = String(form.get("id"));
  const status = form.get("status") === "suspended" ? "suspended" : "active";
  const db = await getDb();
  await db.update(schema.users).set({ status }).where(eq(schema.users.id, id));
  await audit(u.id, `user.${status === "suspended" ? "suspend" : "reactivate"}`, "user", id);
  revalidatePath("/admin/students");
  revalidatePath("/admin/teachers");
  revalidatePath(`/teacher/students/${id}`);
}

/** Super admin only: grant or remove the VIP tariff. */
export async function setTier(form: FormData) {
  const u = await requireUser(["admin"]);
  const id = String(form.get("id"));
  const tier = form.get("tier") === "vip" ? "vip" : "standard";
  const db = await getDb();
  const [s] = await db.select({ role: schema.users.role }).from(schema.users).where(eq(schema.users.id, id));
  if (!s || s.role !== "student") throw new Error("Only students have a tariff.");
  await db.update(schema.users).set({ tier }).where(eq(schema.users.id, id));
  await audit(u.id, tier === "vip" ? "tier.grant_vip" : "tier.remove_vip", "user", id);
  await notify(id, tier === "vip"
    ? { kind: "vip", title: "VIP is on", body: "Every test, mock, topic, essay and library item is now open.", link: "/student/vip" }
    : { kind: "vip", title: "Your plan is now Standard", body: "The first tests and topics stay open.", link: "/student/vip" });
  revalidatePath("/admin/students");
  revalidatePath(`/teacher/students/${id}`);
}

export async function resetPassword(form: FormData) {
  const u = await requireUser(["admin"]);
  const id = String(form.get("id"));
  const pw = randomPw();
  const db = await getDb();
  const [t] = await db.update(schema.users).set({ passwordHash: await hashPassword(pw) }).where(eq(schema.users.id, id)).returning();
  await audit(u.id, "user.password_reset", "user", id);
  await setFlash({ title: `Password reset for ${t?.fullName ?? "user"}`, body: "New password:", secret: pw, tone: "blue" });
  redirect(t?.role === "student" ? `/teacher/students/${id}?tab=admin` : "/admin/teachers");
}

export async function createStaff(form: FormData) {
  const u = await requireUser(["admin"]);
  const fullName = String(form.get("fullName") ?? "").trim();
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const role = (["teacher", "admin", "content_manager"].includes(String(form.get("role"))) ? form.get("role") : "teacher") as Role;
  if (!fullName || !/^[a-z0-9._-]{3,}$/.test(username)) throw new Error("Name and a username (letters, numbers, dots) are required.");
  const db = await getDb();
  const pw = String(form.get("password") ?? "").trim() || randomPw();
  const prefix = role === "teacher" ? "T" : role === "admin" ? "ADM" : "CM";
  const id = newId("usr");
  await db.insert(schema.users).values({
    id,
    publicId: `${prefix}-${id.slice(-5).toUpperCase()}`,
    role,
    fullName,
    fullNameKey: nameKey(fullName),
    username,
    passwordHash: await hashPassword(pw),
    bio: String(form.get("bio") ?? "") || null,
    onboarded: true,
  });
  await audit(u.id, "staff.create", "user", id, { role });
  await setFlash({ title: `Account “${username}” created`, body: "Password:", secret: pw, tone: "green" });
  redirect("/admin/teachers");
}

export async function toggleAllStudents(form: FormData) {
  const u = await requireUser(["admin"]);
  const id = String(form.get("id"));
  const db = await getDb();
  const [t] = await db.select().from(schema.users).where(eq(schema.users.id, id));
  if (!t) return;
  const meta = { ...(t.meta ?? {}), allStudents: !(t.meta?.allStudents === true) };
  await db.update(schema.users).set({ meta }).where(eq(schema.users.id, id));
  await audit(u.id, "staff.permission", "user", id, { allStudents: meta.allStudents });
  revalidatePath("/admin/teachers");
}
