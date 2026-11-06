import { NextResponse } from "next/server";
import { readClaims, touchSession } from "@/lib/auth";
import { sessionDeadline } from "@/lib/session-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * GET  -> when the current session ends (does not count as activity; safe for timers and other tabs).
 * POST -> the user is active on the page (typing, scrolling, answering): slides the idle window.
 * 401 when there is no live session, so the page can send the user to sign in again.
 */
const none = () => NextResponse.json({ ok: false }, { status: 401, headers: { "cache-control": "no-store" } });
const reply = (c: NonNullable<Awaited<ReturnType<typeof readClaims>>>) =>
  NextResponse.json({ ok: true, ...sessionDeadline(c), now: Date.now() }, { headers: { "cache-control": "no-store" } });

export async function GET() {
  const c = await readClaims();
  return c ? reply(c) : none();
}

export async function POST(req: Request) {
  // same-origin only (the cookie is SameSite=Lax, this is belt and braces)
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return none();
  const c = await touchSession();
  return c ? reply(c) : none();
}
