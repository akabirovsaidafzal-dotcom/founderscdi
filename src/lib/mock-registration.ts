import { and, asc, eq, gte, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { esc, queueTelegram, queueTelegramTo } from "./telegram";
import { notify, audit } from "./audit";
import { fmtDay, isoDay, nextSundays } from "./dates";
import { getSettings } from "./settings";

/*
 * Sunday offline mocks.
 * Seat allocation is a single conditional UPDATE inside a transaction:
 *   UPDATE mock_sessions SET seats_taken = seats_taken + 1 WHERE id = $1 AND seats_taken < capacity
 * so two students pressing "Register" at the same moment can never both get the last seat,
 * and the partial unique index on (session, student) blocks double-booking.
 * Telegram is notified AFTER the commit through the outbox — its failure can't undo a booking.
 */

export class RegistrationError extends Error {}

export function registrationOpen(s: { date: string; startTime: string; status: string }) {
  if (s.status !== "open") return false;
  const startsAt = new Date(`${s.date}T${s.startTime}:00+05:00`).getTime();
  return Date.now() < startsAt - 60 * 60 * 1000; // closes 1 hour before start
}

export async function ensureUpcomingSessions() {
  const db = await getDb();
  const s = await getSettings(db);
  for (const date of nextSundays(s.mock.weeksAhead))
    await db
      .insert(schema.mockSessions)
      .values({ id: newId("ms"), date, startTime: s.mock.startTime, location: s.mock.location, capacity: s.mock.capacity })
      .onConflictDoNothing();
}

export async function listSessions(studentId?: string) {
  const db = await getDb();
  const sessions = await db
    .select()
    .from(schema.mockSessions)
    .where(gte(schema.mockSessions.date, isoDay()))
    .orderBy(asc(schema.mockSessions.date))
    .limit(8);
  const mine = studentId
    ? await db
        .select()
        .from(schema.mockRegistrations)
        .where(and(eq(schema.mockRegistrations.studentId, studentId), sql`${schema.mockRegistrations.status} in ('registered','waitlist')`))
    : [];
  const waits = await db
    .select({ sessionId: schema.mockRegistrations.sessionId, n: sql<number>`count(*)::int` })
    .from(schema.mockRegistrations)
    .where(eq(schema.mockRegistrations.status, "waitlist"))
    .groupBy(schema.mockRegistrations.sessionId);
  return sessions.map((s) => ({
    ...s,
    seatsLeft: Math.max(0, s.capacity - s.seatsTaken),
    waitlist: Number(waits.find((w) => w.sessionId === s.id)?.n ?? 0),
    open: registrationOpen(s),
    mine: mine.find((m) => m.sessionId === s.id) ?? null,
  }));
}

export async function register(
  sessionId: string,
  student: { id: string; fullName: string; publicId: string; phone: string | null; teacherId: string | null; telegramChatId: string | null },
  phone: string | null,
  joinWaitlist: boolean,
  telegram: string,
) {
  const db = await getDb();
  const [session] = await db.select().from(schema.mockSessions).where(eq(schema.mockSessions.id, sessionId));
  if (!session) throw new RegistrationError("Session not found.");
  if (!registrationOpen(session)) throw new RegistrationError("Registration for this Sunday is closed.");

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(schema.mockRegistrations)
      .where(and(eq(schema.mockRegistrations.sessionId, sessionId), eq(schema.mockRegistrations.studentId, student.id), sql`${schema.mockRegistrations.status} in ('registered','waitlist')`));
    if (existing) throw new RegistrationError(existing.status === "registered" ? "You are already registered for this Sunday." : "You are already on the waiting list.");
    const [seat] = await tx
      .update(schema.mockSessions)
      .set({ seatsTaken: sql`${schema.mockSessions.seatsTaken} + 1` })
      .where(and(eq(schema.mockSessions.id, sessionId), sql`${schema.mockSessions.seatsTaken} < ${schema.mockSessions.capacity}`, eq(schema.mockSessions.status, "open")))
      .returning({ seatsTaken: schema.mockSessions.seatsTaken, capacity: schema.mockSessions.capacity });
    if (!seat && !joinWaitlist) throw new RegistrationError("FULL");
    const [reg] = await tx
      .insert(schema.mockRegistrations)
      .values({
        id: newId("mr"),
        sessionId,
        studentId: student.id,
        fullName: student.fullName,
        phone: phone || student.phone,
        telegram,
        status: seat ? "registered" : "waitlist",
        seatNo: seat ? seat.seatsTaken : null,
      })
      .returning();
    return { reg, seat };
  });
  await db.update(schema.users).set({ telegram, ...(phone && !student.phone ? { phone } : {}) }).where(eq(schema.users.id, student.id));

  const teacher = student.teacherId
    ? (await db.select({ name: schema.users.fullName }).from(schema.users).where(eq(schema.users.id, student.teacherId)))[0]?.name
    : null;
  const left = result.seat ? result.seat.capacity - result.seat.seatsTaken : 0;
  const text = [
    result.seat ? "🆕 <b>New Sunday mock registration</b>" : "⏳ <b>Waiting list — Sunday mock</b>",
    `📅 ${fmtDay(session.date, { weekday: "long", day: "numeric", month: "long" })}, ${session.startTime}`,
    `👤 ${esc(student.fullName)} (${student.publicId})`,
    `📞 ${esc(result.reg.phone ?? "—")} · ✈️ ${esc(telegram)}`,
    teacher ? `👩‍🏫 Teacher: ${esc(teacher)}` : "👤 External student",
    result.seat ? `🪑 Seat ${result.seat.seatsTaken} of ${result.seat.capacity} · ${left} left · ✅ confirmed automatically` : "Session is full",
  ].join("\n");
  await queueTelegram(text, { type: "mock_registration", id: result.reg.id }).catch((e) => console.error("telegram queue", e));
  await notify(student.id, {
    kind: "mock",
    title: result.seat ? `You’re registered for the Sunday mock (${fmtDay(session.date, { day: "numeric", month: "short" })})` : "You’re on the waiting list",
    body: result.seat ? `Seat ${result.seat.seatsTaken}. Starts ${session.startTime} at ${session.location}.` : "We’ll notify you if a seat frees up.",
    link: "/student/register",
  });
  if (student.telegramChatId)
    await queueTelegramTo(
      student.telegramChatId,
      result.seat
        ? `✅ <b>Seat confirmed — Sunday CDI mock</b>
📅 ${fmtDay(session.date, { weekday: "long", day: "numeric", month: "long" })}, ${session.startTime}
📍 ${esc(session.location)}
🪑 Seat ${result.seat.seatsTaken}
We’ll remind you 2 days, 1 day, 12, 6 and 1 hour before.`
        : `⏳ You’re on the waiting list for ${fmtDay(session.date, { day: "numeric", month: "long" })}. We’ll message you if a seat frees up.`,
      { type: "mock_confirm", id: result.reg.id },
    ).catch(() => {});
  await audit(student.id, "mock.register", "mock_session", sessionId, { status: result.reg.status });
  return result.reg;
}

export async function cancel(registrationId: string, actorId: string, studentScope?: string) {
  const db = await getDb();
  const promoted = await db.transaction(async (tx) => {
    const [reg] = await tx.select().from(schema.mockRegistrations).where(eq(schema.mockRegistrations.id, registrationId));
    if (!reg || (studentScope && reg.studentId !== studentScope)) throw new RegistrationError("Registration not found.");
    if (reg.status !== "registered" && reg.status !== "waitlist") throw new RegistrationError("This registration is not active.");
    await tx.update(schema.mockRegistrations).set({ status: "cancelled", updatedAt: new Date() }).where(eq(schema.mockRegistrations.id, reg.id));
    if (reg.status !== "registered") return null;
    // promote the first person on the waiting list into the freed seat, else free it
    const [next] = await tx
      .select()
      .from(schema.mockRegistrations)
      .where(and(eq(schema.mockRegistrations.sessionId, reg.sessionId), eq(schema.mockRegistrations.status, "waitlist")))
      .orderBy(asc(schema.mockRegistrations.createdAt))
      .limit(1);
    if (next) {
      await tx.update(schema.mockRegistrations).set({ status: "registered", seatNo: reg.seatNo, updatedAt: new Date() }).where(eq(schema.mockRegistrations.id, next.id));
      return { next, sessionId: reg.sessionId, seatNo: reg.seatNo };
    }
    await tx
      .update(schema.mockSessions)
      .set({ seatsTaken: sql`greatest(${schema.mockSessions.seatsTaken} - 1, 0)` })
      .where(eq(schema.mockSessions.id, reg.sessionId));
    return null;
  });
  await audit(actorId, "mock.cancel", "mock_registration", registrationId);
  if (promoted) {
    await notify(promoted.next.studentId, { kind: "mock", title: "A seat opened up — you’re registered!", body: "You moved from the waiting list to a confirmed seat.", link: "/student/register" });
    const [u] = await getDb().then((db) => db.select({ chatId: schema.users.telegramChatId }).from(schema.users).where(eq(schema.users.id, promoted.next.studentId)));
    if (u?.chatId) await queueTelegramTo(u.chatId, `✅ <b>A seat opened up — you’re in!</b>
You moved from the waiting list to seat ${promoted.seatNo ?? ""} for the Sunday mock.`, { type: "mock_confirm", id: promoted.next.id }).catch(() => {});
    await queueTelegram(`✅ Waiting list → seat: ${esc(promoted.next.fullName)} (${esc(promoted.next.phone ?? "")})`, { type: "mock_registration", id: promoted.next.id }).catch(() => {});
  }
}
