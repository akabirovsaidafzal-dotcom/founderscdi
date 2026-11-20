import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { cancel, changeSeat, listSessions, register, RegistrationError, uniqueViolation } from "@/lib/mock-registration";
import { normalizeTelegram, syncTelegramUpdates, telegramLinkFor } from "@/lib/telegram";
import { getDb, schema } from "@/lib/db";
import { rateLimited } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";

/** Live seat counts and which seat numbers are taken (polled by the registration page). No names. */
export async function GET() {
  const u = await apiUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sessions = await listSessions(u.role === "student" ? u.id : undefined);
  return NextResponse.json({ sessions }, { headers: { "cache-control": "no-store" } });
}

const Seat = z.number().int().min(1).max(99);
const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("register"),
    sessionId: z.string().max(64),
    seat: Seat.nullable().optional(),
    phone: z.string().max(40).optional(),
    telegram: z.string().max(64),
    consent: z.literal(true),
    waitlist: z.boolean().optional(),
  }),
  z.object({ action: z.literal("seat"), registrationId: z.string().max(64), seat: Seat }),
  z.object({ action: z.literal("tg-check") }),
  z.object({ action: z.literal("cancel"), registrationId: z.string().max(64) }),
]);

export async function POST(req: Request) {
  // the student always comes from the server session, never from the request body
  const u = await apiUser(["student"]);
  if (!u) return NextResponse.json({ error: "Please sign in as a student." }, { status: 401 });
  if (rateLimited(`mock:${u.id}`, 20, 60_000)) return NextResponse.json({ error: "Too many requests. Wait a minute and try again.", code: "RATE_LIMITED" }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const consent = parsed.error.issues.some((i) => i.path[0] === "consent");
    return NextResponse.json({ error: consent ? "Please accept the Privacy Policy to register." : "Invalid request." }, { status: 400 });
  }
  const d = parsed.data;
  try {
    if (d.action === "tg-check") {
      await syncTelegramUpdates();
      const [me] = await (await getDb()).select({ chatId: schema.users.telegramChatId }).from(schema.users).where(eq(schema.users.id, u.id));
      return NextResponse.json({ linked: !!me?.chatId, link: me?.chatId ? null : await telegramLinkFor(u.id) });
    }
    if (d.action === "register") {
      const telegram = normalizeTelegram(d.telegram);
      if (!telegram) return NextResponse.json({ error: "Enter your Telegram username, e.g. @aziza_k (5–32 letters, digits or _)." }, { status: 400 });
      const reg = await register(d.sessionId, u, d.phone ?? null, d.waitlist ?? false, telegram, d.seat ?? null);
      return NextResponse.json(
        { ok: true, status: reg.status, seat: reg.seatNo, linked: !!u.telegramChatId, link: u.telegramChatId ? null : await telegramLinkFor(u.id) },
        { status: 201 },
      );
    }
    if (d.action === "seat") {
      const reg = await changeSeat(d.registrationId, u.id, d.seat);
      return NextResponse.json({ ok: true, seat: reg.seatNo });
    }
    await cancel(d.registrationId, u.id, u.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof RegistrationError) {
      if (e.code === "FULL") return NextResponse.json({ error: e.message, code: "FULL", full: true }, { status: 409 });
      return NextResponse.json({ error: e.message, code: e.code ?? "REJECTED", seat: "seat" in d ? d.seat : undefined }, { status: 409 });
    }
    const which = uniqueViolation(e);
    if (which === "seat") return NextResponse.json({ error: "That seat was just taken. Please pick another.", code: "SEAT_TAKEN" }, { status: 409 });
    if (which === "student") return NextResponse.json({ error: "You are already registered.", code: "ALREADY" }, { status: 409 });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
