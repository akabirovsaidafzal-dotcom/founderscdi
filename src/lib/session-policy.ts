import { SignJWT, jwtVerify } from "jose";
import type { Role } from "./db/schema";

/*
 * Session lifetime policy, enforced on the server for every account type.
 *
 * Two limits, both carried in the signed session cookie (so they cannot be changed by the browser):
 *  - inactivity (idle) timeout: no user activity for this long -> signed out
 *  - absolute lifetime: counted from sign-in, activity does not extend it -> sign in again
 *
 * Values follow NIST SP 800-63B-4 §2.2.3 / §2.3.3 (AAL2: idle <= 1 h, overall <= 24 h; AAL3: idle <= 15 min,
 * overall <= 12 h) and the OWASP Session Management Cheat Sheet (idle 15-30 min for lower-risk apps, shorter for
 * high-value ones; every session gets an absolute timeout). Staff accounts that can change content, scores or
 * other people's data get the stricter limits.
 */
export const SESSION_POLICY: Record<Role, { idle: number; absolute: number }> = {
  student: { idle: 60 * 60, absolute: 24 * 60 * 60 }, // 1 h idle, 24 h total (AAL2 ceiling; full mocks are ~3 h)
  teacher: { idle: 30 * 60, absolute: 12 * 60 * 60 }, // 30 min idle, 12 h total (student records)
  content_manager: { idle: 15 * 60, absolute: 8 * 60 * 60 }, // studio: 15 min idle, 8 h working day
  admin: { idle: 15 * 60, absolute: 8 * 60 * 60 }, // admin console: 15 min idle, 8 h working day
};

export const SESSION_COOKIE = "fcdi_session";
/** Activity refreshes the cookie at most this often (seconds). */
export const TOUCH_EVERY = 60;
/** The token/cookie outlive the absolute limit by this much only so the sign-in page can say why (the server rejects it at the limit). */
const NOTICE_GRACE = 12 * 60 * 60;

export type SessionClaims = { uid: string; role: Role; sid: string | null; auth: number; act: number };
export type SessionState = "ok" | "idle" | "expired";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set in production.");
  return new TextEncoder().encode(s ?? "dev-only-secret-change-me-dev-only-secret");
}

const nowSec = () => Math.floor(Date.now() / 1000);
const policyFor = (role: Role) => SESSION_POLICY[role] ?? SESSION_POLICY.admin;

export async function signSession(c: SessionClaims) {
  const { absolute } = policyFor(c.role);
  return new SignJWT({ role: c.role, sid: c.sid, auth: c.auth, act: c.act })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(c.uid)
    .setIssuedAt()
    .setExpirationTime(c.auth + absolute + NOTICE_GRACE)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload: p } = await jwtVerify(token, secret());
    if (!p.sub || typeof p.role !== "string") return null;
    // cookies issued before this policy: sign-in time = issue time, no activity since
    const auth = typeof p.auth === "number" ? p.auth : (p.iat ?? 0);
    const act = typeof p.act === "number" ? p.act : auth;
    return { uid: p.sub, role: p.role as Role, sid: typeof p.sid === "string" ? p.sid : null, auth, act };
  } catch {
    return null;
  }
}

export function sessionState(c: SessionClaims, now = nowSec()): SessionState {
  const { idle, absolute } = policyFor(c.role);
  if (now - c.auth >= absolute) return "expired";
  if (now - c.act >= idle) return "idle";
  return "ok";
}

/** When the session ends (epoch ms) and why, for the client warning. */
export function sessionDeadline(c: SessionClaims) {
  const { idle, absolute } = policyFor(c.role);
  const idleEnd = (c.act + idle) * 1000;
  const absEnd = (c.auth + absolute) * 1000;
  return { endsAt: Math.min(idleEnd, absEnd), reason: absEnd <= idleEnd ? ("absolute" as const) : ("idle" as const), idleSec: idle };
}

export const cookieOptions = (role: Role) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: policyFor(role).absolute + NOTICE_GRACE,
});

export { nowSec };
