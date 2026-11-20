import { and, asc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { esc, queueTelegram, queueTelegramTo } from "./telegram";
import { notify, audit } from "./audit";
import { fmtDay, isoDay, nextSundays } from "./dates";
import { getSettings } from "./settings";
import { cancelOpen, firstSeatChoiceOpen, registrationOpen, seatChangeOpen, startsAt, validSeat } from "./mock-rules";

export { registrationOpen };

/*
 * Sunday offline mocks. Students pick their own seat (1..capacity).
 * Booking runs in one transaction:
 *   UPDATE mock_sessions SET seats_taken = seats_taken + 1 WHERE id = $1 AND seats_taken < capacity
 * keeps the head count within capacity (the row lock also queues parallel bookings), and two partial
 * unique indexes make the database the referee: one active booking per student per Sunday, and one
 * student per seat. A clash on the seat rolls everything back and the page says "Seat N was just taken".
 * Telegram is notified AFTER the commit through the outbox — its failure can't undo a booking.
 * Deadlines live in mock-rules.ts.
 */

export class RegistrationError extends Error {
  constructor(
    message: string,
    readonly code?: "FULL" | "SEAT_TAKEN" | "CLOSED",
  ) {
    super(message);
  }
}

/** Which unique index a database error came from, if any (pg, Neon and PGlite all name it). */
export function uniqueViolation(e: unknown): "seat" | "student" | null {
  let x: unknown = e;
  for (let i = 0; x && i < 4; i++) {
    const err = x as { code?: string; constraint?: string; message?: string; cause?: unknown };
    if (String(err.code) === "23505" || /duplicate key/i.test(err.message ?? "")) {
      const where = `${err.constraint ?? ""} ${err.message ?? ""}`;
      return where.includes("mock_reg_seat_unique") ? "seat" : "student";
    }
    x = err.cause;
  }
  return null;
}

const seatTaken = (n: number) => new RegistrationError(`Seat ${n} was just taken. Please pick another.`, "SEAT_TAKEN");
const day = (date: string) => fmtDay(date, { weekday: "long", day: "numeric", month: "long" });

export async function ensureUpcomingSessions() {
  const db = await getDb();
  const s = await getSettings(db);
  for (const date of nextSundays(s.mock.weeksAhead))
    await db
      .insert(schema.mockSessions)
      .values({ id: newId("ms"), date, startTime: s.mock.startTime, endTime: s.mock.endTime, location: s.mock.location, capacity: s.mock.capacity })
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
  // seat numbers only — never who sits there
  const seated = sessions.length
    ? await db
        .select({ sessionId: schema.mockRegistrations.sessionId, seatNo: schema.mockRegistrations.seatNo })
        .from(schema.mockRegistrations)
        .where(
          and(
            inArray(
              schema.mockRegistrations.sessionId,
              sessions.map((s) => s.id),
            ),
            sql`${schema.mockRegistrations.status} in ('registered','attended','no_show')`,
            isNotNull(schema.mockRegistrations.seatNo),
          ),
        )
    : [];
  const now = Date.now();
  return sessions.map((s) => {
    const m = mine.find((x) => x.sessionId === s.id);
    return {
      ...s,
      seatsLeft: Math.max(0, s.capacity - s.seatsTaken),
      waitlist: Number(waits.find((w) => w.sessionId === s.id)?.n ?? 0),
      open: registrationOpen(s, now),
      taken: seated
        .filter((x) => x.sessionId === s.id)
        .map((x) => x.seatNo as number)
        .sort((a, b) => a - b),
      canChangeSeat: s.status !== "cancelled" && seatChangeOpen(s, now) && now < startsAt(s),
      canChooseSeat: s.status !== "cancelled" && firstSeatChoiceOpen(s, now),
      canCancel: s.status !== "cancelled" && cancelOpen(s, now),
      mine: m ? { id: m.id, status: m.status, seatNo: m.seatNo } : null,
    };
  });
}

export async function register(
  sessionId: string,
  student: { id: string; fullName: string; publicId: string; phone: string | null; teacherId: string | null; telegramChatId: string | null },
  phone: string | null,
  joinWaitlist: boolean,
  telegram: string,
  seatNo: number | null,
) {
  const db = await getDb();
  const [session] = await db.select().from(schema.mockSessions).where(eq(schema.mockSessions.id, sessionId));
  if (!session) throw new RegistrationError("Session not found.");
  if (!registrationOpen(session)) throw new RegistrationError("Registration for this Sunday is closed (it closes on Saturday at 23:00).", "CLOSED");
  if (!joinWaitlist && !validSeat(seatNo, session.capacity)) throw new RegistrationError("Choose a seat first.");

  const result = await db
    .transaction(async (tx) => {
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
      if (!seat && !joinWaitlist) throw new RegistrationError("All seats were just taken.", "FULL");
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
          seatNo: seat ? seatNo : null,
        })
        .returning();
      return { reg, seat };
    })
    .catch((e) => {
      const which = uniqueViolation(e);
      if (which === "seat") throw seatTaken(seatNo as number);
      if (which === "student") throw new RegistrationError("You are already registered for this Sunday.");
      throw e;
    });
  await db.update(schema.users).set({ telegram, ...(phone && !student.phone ? { phone } : {}) }).where(eq(schema.users.id, student.id));

  const teacher = student.teacherId
    ? (await db.select({ name: schema.users.fullName }).from(schema.users).where(eq(schema.users.id, student.teacherId)))[0]?.name
    : null;
  const left = result.seat ? result.seat.capacity - result.seat.seatsTaken : 0;
  const text = [
    result.seat ? "🆕 <b>New Sunday mock registration</b>" : "⏳ <b>Waiting list — Sunday mock</b>",
    `📅 ${day(session.date)}, ${session.startTime}–${session.endTime}`,
    `👤 ${esc(student.fullName)} (${student.publicId})`,
    `📞 ${esc(result.reg.phone ?? "—")} · ✈️ ${esc(telegram)}`,
    teacher ? `👩‍🏫 Teacher: ${esc(teacher)}` : "👤 External student",
    result.seat ? `🪑 Seat ${result.reg.seatNo} · ${left} of ${result.seat.capacity} left · ✅ confirmed automatically` : "Session is full",
  ].join("\n");
  await queueTelegram(text, { type: "mock_registration", id: result.reg.id }).catch((e) => console.error("telegram queue", e));
  await notify(student.id, {
    kind: "mock",
    title: result.seat ? `You’re registered for the Sunday mock (${fmtDay(session.date, { day: "numeric", month: "short" })})` : "You’re on the waiting list",
    body: result.seat ? `Seat ${result.reg.seatNo}. ${session.startTime}–${session.endTime} at ${session.location}.` : "We’ll notify you if a seat frees up.",
    link: "/student/register",
  });
  if (student.telegramChatId)
    await queueTelegramTo(
      student.telegramChatId,
      result.seat
        ? `✅ <b>Seat confirmed — Sunday CDI mock</b>
📅 ${day(session.date)}, ${session.startTime}–${session.endTime}
📍 ${esc(session.location)}
🪑 Seat ${result.reg.seatNo}
We’ll remind you 2 days, 1 day, 12, 6 and 1 hour before.`
        : `⏳ You’re on the waiting list for ${fmtDay(session.date, { day: "numeric", month: "long" })}. We’ll message you if a seat frees up.`,
      { type: "mock_confirm", id: result.reg.id },
    ).catch(() => {});
  await audit(student.id, "mock.register", "mock_session", sessionId, { status: result.reg.status, seat: result.reg.seatNo });
  return result.reg;
}

export async function cancel(registrationId: string, actorId: string, studentScope?: string) {
  const db = await getDb();
  const promoted = await db.transaction(async (tx) => {
    const [reg] = await tx.select().from(schema.mockRegistrations).where(eq(schema.mockRegistrations.id, registrationId));
    if (!reg || (studentScope && reg.studentId !== studentScope)) throw new RegistrationError("Registration not found.");
    if (reg.status !== "registered" && reg.status !== "waitlist") throw new RegistrationError("This registration is not active.");
    const [session] = await tx.select().from(schema.mockSessions).where(eq(schema.mockSessions.id, reg.sessionId));
    if (studentScope && session && !cancelOpen(session)) throw new RegistrationError("Cancelling closed on Saturday at 23:00. Please call +998 71 205 03 33.", "CLOSED");
    await tx.update(schema.mockRegistrations).set({ status: "cancelled", updatedAt: new Date() }).where(eq(schema.mockRegistrations.id, reg.id));
    if (reg.status !== "registered") return null;
    // promote the first person on the waiting list, else free the place
    const [next] = await tx
      .select()
      .from(schema.mockRegistrations)
      .where(and(eq(schema.mockRegistrations.sessionId, reg.sessionId), eq(schema.mockRegistrations.status, "waitlist")))
      .orderBy(asc(schema.mockRegistrations.createdAt))
      .limit(1);
    if (next) {
      // while registration is open they choose their own seat; after it closes they get the freed one
      const seatNo = session && firstSeatChoiceOpen(session) ? null : reg.seatNo;
      await tx.update(schema.mockRegistrations).set({ status: "registered", seatNo, updatedAt: new Date() }).where(eq(schema.mockRegistrations.id, next.id));
      return { next, sessionId: reg.sessionId, seatNo };
    }
    await tx
      .update(schema.mockSessions)
      .set({ seatsTaken: sql`greatest(${schema.mockSessions.seatsTaken} - 1, 0)` })
      .where(eq(schema.mockSessions.id, reg.sessionId));
    return null;
  });
  await audit(actorId, "mock.cancel", "mock_registration", registrationId);
  if (promoted) {
    await notify(promoted.next.studentId, {
      kind: "mock",
      title: "A seat opened up — you’re registered!",
      body: promoted.seatNo ? `You moved from the waiting list to seat ${promoted.seatNo}.` : "You moved from the waiting list. Choose your seat before Saturday 23:00.",
      link: "/student/register",
    });
    const [u] = await getDb().then((db) => db.select({ chatId: schema.users.telegramChatId }).from(schema.users).where(eq(schema.users.id, promoted.next.studentId)));
    if (u?.chatId)
      await queueTelegramTo(
        u.chatId,
        `✅ <b>A seat opened up — you’re in!</b>
${promoted.seatNo ? `You moved from the waiting list to seat ${promoted.seatNo} for the Sunday mock.` : "You moved from the waiting list. Open the website and choose your seat before Saturday 23:00."}`,
        { type: "mock_confirm", id: promoted.next.id },
      ).catch(() => {});
    await queueTelegram(`✅ Waiting list → registered: ${esc(promoted.next.fullName)} (${esc(promoted.next.phone ?? "")})${promoted.seatNo ? ` · seat ${promoted.seatNo}` : " · choosing a seat"}`, {
      type: "mock_registration",
      id: promoted.next.id,
    }).catch(() => {});
  }
}

/**
 * Move a booking to another free seat (until Saturday 14:00), or choose the first seat after
 * moving up from the waiting list (until Saturday 23:00). Same database referee as booking.
 */
export async function changeSeat(registrationId: string, studentId: string, seatNo: number) {
  const db = await getDb();
  const [reg] = await db.select().from(schema.mockRegistrations).where(eq(schema.mockRegistrations.id, registrationId));
  if (!reg || reg.studentId !== studentId || reg.status !== "registered") throw new RegistrationError("Registration not found.");
  const [session] = await db.select().from(schema.mockSessions).where(eq(schema.mockSessions.id, reg.sessionId));
  if (!session || session.status === "cancelled") throw new RegistrationError("This Sunday is not running.");
  if (!validSeat(seatNo, session.capacity)) throw new RegistrationError("Choose a seat first.");
  if (reg.seatNo === seatNo) return reg;
  const first = reg.seatNo == null;
  if (first ? !firstSeatChoiceOpen(session) : !seatChangeOpen(session))
    throw new RegistrationError(first ? "Seat choice closed on Saturday at 23:00." : "Seat changes closed on Saturday at 14:00.", "CLOSED");
  const [moved] = await db
    .update(schema.mockRegistrations)
    .set({ seatNo, updatedAt: new Date() })
    .where(and(eq(schema.mockRegistrations.id, reg.id), eq(schema.mockRegistrations.status, "registered")))
    .returning()
    .catch((e) => {
      if (uniqueViolation(e) === "seat") throw seatTaken(seatNo);
      throw e;
    });
  if (!moved) throw new RegistrationError("Registration not found.");
  await audit(studentId, "mock.seat", "mock_registration", reg.id, { from: reg.seatNo, to: seatNo });
  await queueTelegram(`🔁 <b>Seat ${first ? "chosen" : "changed"} — Sunday mock</b>\n📅 ${day(session.date)}\n👤 ${esc(reg.fullName)} · 🪑 ${first ? "" : `${reg.seatNo} → `}${seatNo}`, {
    type: "mock_registration",
    id: `${reg.id}:seat:${seatNo}`,
  }).catch(() => {});
  return moved;
}

/** When registration closes, anyone still without a seat (moved up from the waiting list) gets the lowest free one. */
export async function assignMissingSeats(sessionId: string) {
  const db = await getDb();
  const regs = await db
    .select()
    .from(schema.mockRegistrations)
    .where(and(eq(schema.mockRegistrations.sessionId, sessionId), sql`${schema.mockRegistrations.status} in ('registered','attended','no_show')`))
    .orderBy(asc(schema.mockRegistrations.createdAt));
  const used = new Set(regs.map((r) => r.seatNo).filter((n): n is number => n != null));
  let n = 0;
  for (const r of regs.filter((x) => x.seatNo == null)) {
    let seat = 1;
    while (used.has(seat)) seat++;
    try {
      await db
        .update(schema.mockRegistrations)
        .set({ seatNo: seat, updatedAt: new Date() })
        .where(and(eq(schema.mockRegistrations.id, r.id), sql`${schema.mockRegistrations.seatNo} is null`));
    } catch (e) {
      if (uniqueViolation(e) === "seat") continue; // taken a moment ago; the next run picks another
      throw e;
    }
    used.add(seat);
    n++;
    await notify(r.studentId, { kind: "mock", title: `Your Sunday mock seat: ${seat}`, body: `Registration has closed, so we kept seat ${seat} for you.`, link: "/student/register", dedupeKey: `seat-auto:${r.id}` });
  }
  return n;
}
