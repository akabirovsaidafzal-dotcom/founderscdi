import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { cancel, listSessions, register, RegistrationError } from "@/lib/mock-registration";

/** Live seat counts (polled by the registration page). */
export async function GET() {
  const u = await apiUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sessions = await listSessions(u.role === "student" ? u.id : undefined);
  return NextResponse.json({ sessions }, { headers: { "cache-control": "no-store" } });
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("register"), sessionId: z.string(), phone: z.string().max(40).optional(), waitlist: z.boolean().optional() }),
  z.object({ action: z.literal("cancel"), registrationId: z.string() }),
]);

export async function POST(req: Request) {
  const u = await apiUser(["student"]);
  if (!u) return NextResponse.json({ error: "Please sign in as a student." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    if (parsed.data.action === "register") {
      const reg = await register(parsed.data.sessionId, u, parsed.data.phone ?? null, parsed.data.waitlist ?? false);
      return NextResponse.json({ ok: true, status: reg.status, seat: reg.seatNo });
    }
    await cancel(parsed.data.registrationId, u.id, u.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof RegistrationError) {
      if (e.message === "FULL") return NextResponse.json({ error: "All seats were just taken.", full: true }, { status: 409 });
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    // unique index violation = double click / parallel request
    if (String((e as { code?: string })?.code) === "23505") return NextResponse.json({ error: "You are already registered." }, { status: 409 });
    console.error(e);
    return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });
  }
}
