/*
 * Deadlines for the Sunday offline mock, in Tashkent time (UTC+5, no DST).
 * Pure functions: the server enforces them and the registration page shows the same times.
 *   - register and cancel: until the day before at 23:00 (Saturday 23:00)
 *   - change seat: until the day before at 14:00 (Saturday 14:00)
 */
const HOUR = 3_600_000;

/** Midnight at the start of the mock day, Tashkent time. */
const dayStart = (date: string) => new Date(`${date}T00:00:00+05:00`).getTime();

export const startsAt = (s: { date: string; startTime: string }) => new Date(`${s.date}T${s.startTime}:00+05:00`).getTime();
export const registrationClosesAt = (date: string) => dayStart(date) - 1 * HOUR; // Saturday 23:00
export const cancelClosesAt = registrationClosesAt;
export const seatChangeClosesAt = (date: string) => dayStart(date) - 10 * HOUR; // Saturday 14:00

export function registrationOpen(s: { date: string; startTime: string; status: string }, now = Date.now()) {
  return s.status === "open" && now < registrationClosesAt(s.date) && now < startsAt(s);
}
export const cancelOpen = (s: { date: string }, now = Date.now()) => now < cancelClosesAt(s.date);
export const seatChangeOpen = (s: { date: string }, now = Date.now()) => now < seatChangeClosesAt(s.date);
/** A student moved up from the waiting list chooses a seat until the list is final. */
export const firstSeatChoiceOpen = (s: { date: string }, now = Date.now()) => now < registrationClosesAt(s.date);

/** Seat numbers 1..capacity. */
export const validSeat = (seat: unknown, capacity: number): seat is number => Number.isInteger(seat) && (seat as number) >= 1 && (seat as number) <= capacity;
