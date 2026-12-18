"use server";

import { portalFromHost } from "@/lib/portals";

const DEFAULT_STAFF_PASSWORDS = ["superadmin123", "teacher123", "creator123", "admin123", "password", "12345678"];

import { and, eq, or, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { getDb, nextStudentPublicId, schema } from "@/lib/db";
import { endSession, getUser, hashPassword, homeFor, startSession, verifyPassword } from "@/lib/auth";
import { nameKey, newId } from "@/lib/ids";
import { award } from "@/lib/points";
import { audit, notify } from "@/lib/audit";

export type AuthState = { error?: string; field?: string; ambiguous?: boolean; ok?: { sid: string; to: string } } | undefined;

/*
 * Brute-force protection stored in the audit log, so it holds across serverless instances:
 * 8 failed sign-ins for one account (or 40 from one network) in 15 minutes pause sign-in there;
 * 10 registrations from one network per hour pause registration.
 */
async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}
async function recentCount(action: string, entityId: string, minutes: number) {
  const db = await getDb();
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.auditLogs)
    .where(and(eq(schema.auditLogs.action, action), eq(schema.auditLogs.entityId, entityId), sql`${schema.auditLogs.createdAt} > now() - make_interval(mins => ${minutes})`));
  return Number(r?.n ?? 0);
}
async function throttled(key: string) {
  const ip = await clientIp();
  return (await recentCount("auth.sign_in_failed", key, 15)) >= 8 || (await recentCount("auth.sign_in_failed_ip", ip, 15)) >= 40;
}
async function recordFailure(key: string) {
  await audit(null, "auth.sign_in_failed", "auth", key);
  await audit(null, "auth.sign_in_failed_ip", "auth", await clientIp());
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const mode = String(form.get("mode") ?? "id");
  const password = String(form.get("password") ?? "");
  const db = await getDb();
  let user: typeof schema.users.$inferSelect | undefined;

  if (mode === "founders") {
    const fullName = String(form.get("fullName") ?? "").trim();
    const teacherId = String(form.get("teacherId") ?? "");
    if (fullName.split(/\s+/).length < 2) return { error: "Please type your first and last name.", field: "fullName" };
    const key = `n:${nameKey(fullName)}`;
    if (await throttled(key)) return { error: "Too many attempts. Please wait a few minutes." };
    const matches = await db
      .select()
      .from(schema.users)
      .where(and(eq(schema.users.fullNameKey, nameKey(fullName)), eq(schema.users.role, "student")));
    const narrowed = teacherId ? matches.filter((m) => m.teacherId === teacherId) : matches;
    if (narrowed.length > 1) return { error: "Several students share this name — please choose your teacher.", field: "teacherId", ambiguous: true };
    user = narrowed[0] ?? (matches.length === 1 && !teacherId ? matches[0] : undefined);
    if (!user && matches.length && teacherId)
      return { error: "We found your name with a different teacher. If your teacher changed, sign in with your Student ID and update it in your profile.", field: "teacherId" };
  } else {
    const id = String(form.get("identifier") ?? "").trim();
    if (!id) return { error: "Enter your Student ID, username or phone.", field: "identifier" };
    if (await throttled(`i:${id.toLowerCase()}`)) return { error: "Too many attempts. Please wait a few minutes." };
    const phone = id.replace(/[^\d+]/g, "");
    const [u] = await db
      .select()
      .from(schema.users)
      .where(
        or(
          sql`lower(${schema.users.publicId}) = ${id.toLowerCase().replace(/\s/g, "")}`,
          sql`lower(${schema.users.username}) = ${id.toLowerCase()}`,
          sql`lower(${schema.users.email}) = ${id.toLowerCase()}`,
          phone.length >= 9 ? sql`regexp_replace(coalesce(${schema.users.phone}, ''), '[^0-9]', '', 'g') like ${"%" + phone.replace(/\D/g, "").slice(-9)}` : sql`false`,
        ),
      )
      .limit(1);
    user = u;
  }

  const failKey = mode === "founders" ? `n:${nameKey(String(form.get("fullName") ?? ""))}` : `i:${String(form.get("identifier") ?? "").trim().toLowerCase()}`;
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await recordFailure(failKey);
    return { error: form.get("portal") ? "Login or password is not correct." : "Name/ID or password is not correct.", field: "password" };
  }
  if (user.status !== "active") return { error: "This account is suspended. Please contact Founders reception." };
  // which sign-in page was used: the staff pages send it in the form, subdomains in a header
  const fromForm = String(form.get("portal") ?? "");
  const portal = ["admin", "teacher", "studio"].includes(fromForm) ? fromForm : portalFromHost((await headers()).get("host"));
  const allowed: Record<string, string[]> = { student: ["student"], admin: ["admin"], teacher: ["teacher", "admin"], studio: ["content_manager", "admin"] };
  if (!allowed[portal]?.includes(user.role)) {
    const page: Record<string, string> = { student: "the student sign-in", teacher: "Staff sign-in → Teacher", content_manager: "Staff sign-in → Creator", admin: "Staff sign-in → Admin" };
    if (portal === "student") return { error: "Name/ID or password is not correct.", field: "password" };
    return { error: `This account can’t open the ${portal === "studio" ? "Creator" : portal === "admin" ? "Admin" : "Teacher"} portal. Please use ${page[user.role]}.` };
  }
  // staff still on a well-known default password get a warning banner until they change it
  const weak = user.role !== "student" && (DEFAULT_STAFF_PASSWORDS.includes(password) || password.length < 8);
  if (weak !== (user.meta?.weakPassword === true)) {
    const db = await getDb();
    await db.update(schema.users).set({ meta: sql`coalesce(${schema.users.meta}, '{}'::jsonb) || jsonb_build_object('weakPassword', ${weak}::boolean)` }).where(eq(schema.users.id, user.id));
  }
  const sid = await startSession(user);
  await audit(user.id, "auth.sign_in", "user", user.id);
  return { ok: { sid, to: user.role === "student" && !user.onboarded ? "/onboarding" : homeFor(user.role) } };
}

const RegisterSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(4, "Please type your full name.")
    .max(80, "That name is too long (80 characters at most).")
    .refine((s) => s.split(/\s+/).length >= 2, "Please type your first and last name."),
  isFounders: z.enum(["yes", "no"]),
  teacherId: z.string().optional(),
  phone: z
    .string()
    .trim()
    .max(25, "Enter a valid phone number, e.g. +998 90 123 45 67.")
    .regex(/^\+?[\d\s()-]{9,}$/, "Enter a valid phone number, e.g. +998 90 123 45 67."),
  password: z.string().min(6, "Use at least 6 characters.").max(72, "Use 72 characters at most."),
  privacy: z.literal("on", { message: "Please accept the Privacy Policy." }),
});

export async function register(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = RegisterSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: i.message, field: String(i.path[0]) };
  }
  const d = parsed.data;
  const ip = await clientIp();
  if ((await recentCount("auth.register_ip", ip, 60)) >= 10) return { error: "Too many new accounts from this network. Please try again later or ask Founders reception." };
  const founders = d.isFounders === "yes";
  if (founders && !d.teacherId) return { error: "Choose your teacher.", field: "teacherId" };
  const db = await getDb();
  if (founders) {
    const [dup] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(and(eq(schema.users.fullNameKey, nameKey(d.fullName)), eq(schema.users.teacherId, d.teacherId!)));
    if (dup) return { error: "A student with this name already exists in this teacher’s list. Try signing in instead.", field: "fullName" };
  }
  const id = newId("usr");
  const publicId = await nextStudentPublicId(db);
  await db.insert(schema.users).values({
    id,
    publicId,
    role: "student",
    fullName: d.fullName.replace(/\s+/g, " "),
    fullNameKey: nameKey(d.fullName),
    phone: d.phone,
    passwordHash: await hashPassword(d.password),
    isFounders: founders,
    teacherId: founders ? d.teacherId : null,
    privacyAcceptedAt: new Date(),
  });
  if (founders)
    await db.insert(schema.teacherChanges).values({
      id: newId("tc"),
      studentId: id,
      fromTeacherId: null,
      toTeacherId: d.teacherId!,
      requestedBy: id,
      status: "approved",
      note: "Chosen at registration",
    });
  await award(id, 50, "welcome", "welcome", "Welcome to Founders CDI");
  await notify(id, {
    kind: "welcome",
    title: `Welcome! Your Student ID is ${publicId}`,
    body: "Use it to sign in, register for mocks and receive points from your teacher.",
    link: "/student/profile",
  });
  if (founders && d.teacherId)
    await notify(d.teacherId, { kind: "student", title: `New student: ${d.fullName}`, body: `${publicId} chose you as their teacher.`, link: `/teacher/students/${id}` });
  await audit(id, "auth.register", "user", id, { founders });
  await audit(null, "auth.register_ip", "auth", ip);
  const sid = await startSession({ id, role: "student" });
  return { ok: { sid, to: `/onboarding?welcome=${publicId}` } };
}

export async function signOut() {
  const u = await getUser();
  await endSession();
  const onPortalSite = portalFromHost((await headers()).get("host")) !== "student";
  redirect(u && u.role !== "student" ? (onPortalSite ? "/login" : "/staff") : "/");
}
