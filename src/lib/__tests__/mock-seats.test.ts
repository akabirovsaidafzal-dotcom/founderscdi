/*
 * Sunday mock seat picking against a real database (throw-away PGlite, migrated from ./drizzle):
 * two students racing for one seat, seat changes, waiting-list promotion, deadlines, room layout.
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { addDays, isoDay } from "../dates";
import { cancelOpen, registrationClosesAt, registrationOpen, seatChangeClosesAt, seatChangeOpen } from "../mock-rules";
import { SEATS } from "../../components/seat-picker-3d/seatLayout";
import { DEFAULT_SETTINGS } from "../settings";

process.env.PGLITE_DIR = mkdtempSync(path.join(tmpdir(), "fcdi-seats-"));
delete process.env.DATABASE_URL;
delete process.env.TELEGRAM_BOT_TOKEN;

let db: typeof import("../db");
let reg: typeof import("../mock-registration");
const SESSION = "ms_test";
const date = addDays(isoDay(), 21);
const student = (n: number) => ({ id: `usr_s${n}`, fullName: `Student ${n}`, publicId: `FC9${String(n).padStart(4, "0")}`, phone: null, teacherId: null, telegramChatId: null });

before(async () => {
  db = await import("../db");
  reg = await import("../mock-registration");
  const d = await db.getDb();
  for (let n = 1; n <= 12; n++)
    await d.insert(db.schema.users).values({ id: `usr_s${n}`, publicId: student(n).publicId, role: "student", fullName: `Student ${n}`, fullNameKey: `student ${n}` });
  await d.insert(db.schema.mockSessions).values({ id: SESSION, date, startTime: "10:00", endTime: "13:00", location: "Test room", capacity: 10 });
});

const book = (n: number, seat: number | null, waitlist = false) => reg.register(SESSION, student(n), null, waitlist, "@student_test", seat);
const code = (e: unknown) => (e as { code?: string }).code;

test("room layout: 10 unique seats numbered 1-10, matching the default capacity", () => {
  const ids = SEATS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort((a, b) => a - b), Array.from({ length: 10 }, (_, i) => i + 1));
  assert.equal(DEFAULT_SETTINGS.mock.capacity, SEATS.length);
  assert.equal(DEFAULT_SETTINGS.mock.startTime, "10:00");
  assert.equal(DEFAULT_SETTINGS.mock.endTime, "13:00");
});

test("deadlines: register and cancel until Saturday 23:00, change seat until Saturday 14:00 (Tashkent)", () => {
  const sunday = "2026-11-29";
  const sat = (hm: string) => new Date(`2026-11-28T${hm}:00+05:00`).getTime();
  assert.equal(registrationClosesAt(sunday), sat("23:00"));
  assert.equal(seatChangeClosesAt(sunday), sat("14:00"));
  const s = { date: sunday, startTime: "10:00", status: "open" };
  assert.equal(registrationOpen(s, sat("22:59")), true);
  assert.equal(registrationOpen(s, sat("23:00")), false);
  assert.equal(cancelOpen(s, sat("22:59")), true);
  assert.equal(cancelOpen(s, sat("23:00")), false);
  assert.equal(seatChangeOpen(s, sat("13:59")), true);
  assert.equal(seatChangeOpen(s, sat("14:00")), false);
  assert.equal(registrationOpen({ ...s, status: "closed" }, sat("10:00")), false);
});

test("two students booking the same seat at the same moment: exactly one gets it", async () => {
  const results = await Promise.allSettled([book(1, 4), book(2, 4)]);
  const ok = results.filter((r) => r.status === "fulfilled");
  const bad = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
  assert.equal(ok.length, 1);
  assert.equal(bad.length, 1);
  assert.equal(code(bad[0].reason), "SEAT_TAKEN");
  const [s] = (await reg.listSessions()).filter((x) => x.id === SESSION);
  assert.deepEqual(s.taken, [4]);
  assert.equal(s.seatsTaken, 1, "the losing booking must not use up a place");
});

test("a seat must be chosen, and must exist", async () => {
  await assert.rejects(book(3, null), /Choose a seat/);
  await assert.rejects(book(3, 11), /Choose a seat/);
});

test("the same student can't book twice", async () => {
  const winner = (await reg.listSessions("usr_s1")).find((x) => x.id === SESSION)?.mine ? 1 : 2;
  await assert.rejects(book(winner, 5), /already registered/);
});

test("changing seat: free seat works, a taken seat is refused", async () => {
  const r3 = await book(3, 5);
  const moved = await reg.changeSeat(r3.id, "usr_s3", 6);
  assert.equal(moved.seatNo, 6);
  await assert.rejects(reg.changeSeat(r3.id, "usr_s3", 4), (e) => code(e) === "SEAT_TAKEN");
  await assert.rejects(reg.changeSeat(r3.id, "usr_s4", 7), /not found/);
});

test("waiting list: the promoted student is asked to choose a seat, then picks a free one", async () => {
  // fill the room: seats 4 and 6 are taken; book the other eight
  const free = [1, 2, 3, 5, 7, 8, 9, 10];
  const regs = [];
  for (let i = 0; i < free.length; i++) regs.push(await book(4 + i, free[i]));
  await assert.rejects(book(12, 1), (e) => code(e) === "FULL" || code(e) === "SEAT_TAKEN");
  const w = await book(12, null, true);
  assert.equal(w.status, "waitlist");
  // seat 7's student cancels → student 12 is promoted without a seat
  await reg.cancel(regs[4].id, "usr_s8", "usr_s8");
  const mine = (await reg.listSessions("usr_s12")).find((x) => x.id === SESSION)!;
  assert.equal(mine.mine?.status, "registered");
  assert.equal(mine.mine?.seatNo, null);
  assert.ok(!mine.taken.includes(7));
  const chosen = await reg.changeSeat(w.id, "usr_s12", 7);
  assert.equal(chosen.seatNo, 7);
});

test("anyone still without a seat when registration closes gets the lowest free seat", async () => {
  const d = await db.getDb();
  const { eq } = await import("drizzle-orm");
  await d.update(db.schema.mockRegistrations).set({ seatNo: null }).where(eq(db.schema.mockRegistrations.studentId, "usr_s12"));
  const n = await reg.assignMissingSeats(SESSION);
  assert.equal(n, 1);
  const [r] = await d.select().from(db.schema.mockRegistrations).where(eq(db.schema.mockRegistrations.studentId, "usr_s12"));
  assert.equal(r.seatNo, 7);
});
