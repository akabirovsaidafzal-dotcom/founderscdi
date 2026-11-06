import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { SESSION_COOKIE, type SessionClaims, cookieOptions, nowSec, sessionState, signSession, verifySession } from "./session-policy";
import { getDb, schema } from "./db";
import type { Role } from "./db/schema";
import { isoDay } from "./dates";

const COOKIE = SESSION_COOKIE;

export type SessionUser = typeof schema.users.$inferSelect;

export { hashPassword, verifyPassword } from "./password";

/** Starts a session and returns its id (each browser tab must prove it holds this id — see tab-lock). */
export async function startSession(user: { id: string; role: Role }) {
  const sid = crypto.randomUUID();
  const now = nowSec();
  const token = await signSession({ uid: user.id, role: user.role, sid, auth: now, act: now });
  const jar = await cookies();
  jar.set(COOKIE, token, cookieOptions(user.role));
  return sid;
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

/** The signed session, or null when missing, forged, idle too long or past its absolute lifetime (see session-policy). */
export async function readClaims(): Promise<SessionClaims | null> {
  const jar = await cookies();
  const c = await verifySession(jar.get(COOKIE)?.value);
  return c && sessionState(c) === "ok" ? c : null;
}

/** Records user activity: re-signs the cookie with a fresh activity time (absolute lifetime unchanged). Route handlers / actions only. */
export async function touchSession(): Promise<SessionClaims | null> {
  const c = await readClaims();
  if (!c) return null;
  const next = { ...c, act: nowSec() };
  const jar = await cookies();
  jar.set(COOKIE, await signSession(next), cookieOptions(c.role));
  return next;
}

async function readSession(): Promise<{ uid: string; sid: string | null } | null> {
  const c = await readClaims();
  return c ? { uid: c.uid, sid: c.sid } : null;
}

/** Id of the current session (null for sessions created before per-tab sign-in). */
export async function currentSid() {
  return (await readSession())?.sid ?? null;
}

/** Where each role signs in. */
export const loginFor = (role: Role) =>
  role === "student" ? "/login" : role === "teacher" ? "/staff/teacher" : role === "content_manager" ? "/staff/creator" : "/staff/admin";

/** Current user (fresh from the DB so suspensions and role changes apply immediately). */
export async function getUser(): Promise<SessionUser | null> {
  const s = await readSession();
  if (!s) return null;
  const db = await getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, s.uid)).limit(1);
  if (!u || u.status !== "active") return null;
  // lightweight activity tracking (once per ~10 min)
  const now = Date.now();
  if (!u.lastActiveAt || now - new Date(u.lastActiveAt).getTime() > 10 * 60 * 1000) {
    db.update(schema.users).set({ lastActiveAt: new Date() }).where(eq(schema.users.id, u.id)).catch(() => {});
    db.insert(schema.activityDays)
      .values({ userId: u.id, day: isoDay(), minutes: 10 })
      .onConflictDoUpdate({
        target: [schema.activityDays.userId, schema.activityDays.day],
        set: { minutes: sql`${schema.activityDays.minutes} + 10` },
      })
      .catch(() => {});
  }
  return u;
}

export const homeFor = (role: Role) =>
  role === "student" ? "/student" : role === "teacher" ? "/teacher" : role === "content_manager" ? "/admin/tests" : "/admin";

/** Server-side guard for pages and actions. */
export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const u = await getUser();
  if (!u) {
    // a genuine session that ran out (idle / absolute) gets a short "signed out" note on the sign-in page
    const c = await verifySession((await cookies()).get(COOKIE)?.value);
    const ended = (await headers()).get("x-session-ended") === "1" || (c !== null && sessionState(c) !== "ok");
    const q = ended ? "?expired=1" : "";
    redirect((roles && !roles.includes("student") ? "/staff" : "/login") + q);
  }
  if (roles && !roles.includes(u.role)) redirect(homeFor(u.role));
  return u;
}

/** Guard for route handlers: returns the user or null (caller answers 401/403). */
export async function apiUser(roles?: Role[]) {
  const u = await getUser();
  if (!u) return null;
  if (roles && !roles.includes(u.role)) return null;
  return u;
}

export const can = {
  manageUsers: (u: SessionUser) => u.role === "admin",
  manageContent: (u: SessionUser) => u.role === "admin" || u.role === "content_manager",
  teach: (u: SessionUser) => u.role === "teacher" || u.role === "admin",
  settings: (u: SessionUser) => u.role === "admin",
};

/** Teachers see only their students unless granted broader access (meta.allStudents). */
export function canSeeStudent(viewer: SessionUser, student: { id: string; teacherId: string | null }) {
  if (viewer.role === "admin") return true;
  if (viewer.role === "teacher") return student.teacherId === viewer.id || viewer.meta?.allStudents === true;
  return viewer.id === student.id;
}
