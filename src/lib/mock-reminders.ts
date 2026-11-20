import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb, schema } from "./db";
import { notify } from "./audit";
import { addDays, fmtDay } from "./dates";
import { esc, queueTelegram, queueTelegramTo, syncTelegramUpdates } from "./telegram";
import { registrationClosesAt, startsAt } from "./mock-rules";
import { assignMissingSeats } from "./mock-registration";

export { startsAt };

/*
 * Sunday mock automation, run by the scheduler (every hour) — idempotent, so extra runs are harmless.
 *  - students: Telegram + in-app reminders 2 days, 1 day, 12 h, 6 h and 1 h before the start.
 *    Each registration remembers which reminders were handled; a student who registers late
 *    only gets the reminders still ahead of them (never a burst of old ones).
 *  - Founders inbox: the list so far 1 day before, and the FINAL list when registration closes (Saturday 23:00).
 *    At that moment anyone still without a seat (moved up from the waiting list) gets the lowest free one.
 */

const STEPS = [
  { key: "48h", hours: 48, when: "in 2 days" },
  { key: "24h", hours: 24, when: "tomorrow" },
  { key: "12h", hours: 12, when: "in 12 hours" },
  { key: "6h", hours: 6, when: "in 6 hours" },
  { key: "1h", hours: 1, when: "in 1 hour" },
] as const;

const HOUR = 3600_000;
const when = (s: { date: string; startTime: string; endTime: string }) => `${fmtDay(s.date, { weekday: "long", day: "numeric", month: "long" })}, ${s.startTime}–${s.endTime}`;

export async function runMockAutomation(now = Date.now()) {
  await syncTelegramUpdates().catch((e) => console.error("tg sync", e));
  const db = await getDb();
  const today = new Date(now + 5 * HOUR).toISOString().slice(0, 10); // Tashkent date
  const sessions = await db
    .select()
    .from(schema.mockSessions)
    .where(and(gte(schema.mockSessions.date, addDays(today, -1)), lte(schema.mockSessions.date, addDays(today, 3)), inArray(schema.mockSessions.status, ["open", "closed"])));
  let reminders = 0;
  let lists = 0;
  for (const s of sessions) {
    const start = startsAt(s);
    if (now >= start) continue;
    const closes = registrationClosesAt(s.date);
    if (now >= closes) await assignMissingSeats(s.id);
    const regs = await db
      .select({ r: schema.mockRegistrations, chatId: schema.users.telegramChatId, teacherId: schema.users.teacherId, publicId: schema.users.publicId })
      .from(schema.mockRegistrations)
      .innerJoin(schema.users, eq(schema.users.id, schema.mockRegistrations.studentId))
      .where(and(eq(schema.mockRegistrations.sessionId, s.id), eq(schema.mockRegistrations.status, "registered")))
      .orderBy(asc(schema.mockRegistrations.seatNo));

    for (const { r, chatId } of regs) {
      const due = STEPS.filter((st) => now >= start - st.hours * HOUR && !r.reminders.includes(st.key));
      if (!due.length) continue;
      const step = due[due.length - 1]; // the closest one; older missed ones are skipped
      // skip steps whose time had already passed when the student registered (they got a confirmation)
      const fresh = start - step.hours * HOUR >= new Date(r.createdAt).getTime() - 5 * 60_000;
      if (fresh) {
        const text = [
          `⏰ <b>Reminder: Sunday CDI mock ${step.when}</b>`,
          `📅 ${when(s)}`,
          `📍 ${esc(s.location)}`,
          r.seatNo ? `🪑 Your seat: ${r.seatNo}` : "",
          step.hours <= 1 ? "Please arrive 10–15 minutes early. Good luck! 🍀" : "Your seat is confirmed. Can’t come? Cancel on the website so another student can take it.",
        ]
          .filter(Boolean)
          .join("\n");
        if (chatId) await queueTelegramTo(chatId, text, { type: "mock_reminder", id: `${r.id}:${step.key}` }).catch(() => {});
        await notify(r.studentId, { kind: "mock", title: `Sunday mock ${step.when} · ${s.startTime}`, body: `${s.location}${r.seatNo ? ` · seat ${r.seatNo}` : ""}`, link: "/student/register", dedupeKey: `sunday:${s.id}:${step.key}` });
        reminders++;
      }
      await db
        .update(schema.mockRegistrations)
        .set({ reminders: [...r.reminders, ...due.map((d) => d.key)] })
        .where(eq(schema.mockRegistrations.id, r.id));
    }

    // lists for the Founders inbox
    for (const kind of ["24h", "final"] as const) {
      const at = kind === "24h" ? start - 24 * HOUR : closes;
      if (now < at || (kind === "24h" && now >= closes)) continue;
      const ref = `${s.id}:${kind}`;
      const [sent] = await db
        .select({ id: schema.deliveries.id })
        .from(schema.deliveries)
        .where(and(eq(schema.deliveries.refType, "mock_list"), eq(schema.deliveries.refId, ref)));
      if (sent) continue;
      await queueTelegram(await sessionList(s.id, kind === "final"), { type: "mock_list", id: ref }).catch(() => {});
      lists++;
    }
  }
  return { reminders, lists };
}

/** The ready-to-use list for one Sunday. */
export async function sessionList(sessionId: string, final: boolean) {
  const db = await getDb();
  const [s] = await db.select().from(schema.mockSessions).where(eq(schema.mockSessions.id, sessionId));
  const rows = await db
    .select({ r: schema.mockRegistrations, publicId: schema.users.publicId, tg: schema.users.telegram, teacherId: schema.users.teacherId })
    .from(schema.mockRegistrations)
    .innerJoin(schema.users, eq(schema.users.id, schema.mockRegistrations.studentId))
    .where(and(eq(schema.mockRegistrations.sessionId, sessionId), inArray(schema.mockRegistrations.status, ["registered", "waitlist"])))
    .orderBy(asc(schema.mockRegistrations.seatNo), asc(schema.mockRegistrations.createdAt));
  const teachers = new Map(
    (await db.select({ id: schema.users.id, name: schema.users.fullName }).from(schema.users).where(eq(schema.users.role, "teacher"))).map((t) => [t.id, t.name]),
  );
  const line = (x: (typeof rows)[number], i: number) =>
    `${x.r.status === "registered" ? `🪑${x.r.seatNo ?? "?"}` : `${i + 1}.`} <b>${esc(x.r.fullName)}</b> · ${x.publicId}\n    📞 ${esc(x.r.phone ?? "—")} · ${esc(x.r.telegram ?? x.tg ?? "—")}${x.teacherId ? ` · ${esc(teachers.get(x.teacherId) ?? "")}` : " · external"}`;
  const seated = rows.filter((x) => x.r.status === "registered");
  const waiting = rows.filter((x) => x.r.status === "waitlist");
  return [
    final ? "📋 <b>FINAL LIST — Sunday CDI mock</b>" : "📋 <b>List so far — Sunday CDI mock (tomorrow)</b>",
    `📅 ${when(s)}`,
    `📍 ${esc(s.location)}`,
    `🪑 ${seated.length} / ${s.capacity} seats`,
    "",
    seated.length ? seated.map(line).join("\n") : "No registrations.",
    waiting.length ? `\n⏳ <b>Waiting list</b>\n${waiting.map(line).join("\n")}` : "",
    final ? "\nRegistration is closed." : "",
  ]
    .filter((x) => x !== "")
    .join("\n");
}
