import { and, eq, gte, inArray, lt, lte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/lib/db";
import { finalizeExpired } from "@/lib/attempts";
import { retryPendingDeliveries } from "@/lib/telegram";
import { ensureUpcomingSessions } from "@/lib/mock-registration";
import { notify } from "@/lib/audit";
import { addDays, isoDay, weekday } from "@/lib/dates";
import { periodReport } from "@/lib/progress";
import { runMockAutomation } from "@/lib/mock-reminders";
import { runNewsSync } from "@/lib/news";

export const runtime = "nodejs";
export const maxDuration = 60;

/*
 * Daily job (Vercel Cron, 08:00 Tashkent). Idempotent — notifications use dedupe keys.
 *  - auto-submits abandoned attempts whose time ran out
 *  - retries failed Telegram deliveries, creates upcoming Sunday sessions
 *  - syncs news from foundersenglishschool.uz
 *  - reminders: today’s plan tasks, exam mocks tomorrow, Sunday mock tomorrow, inactive students
 *  - weekly (Mondays) and monthly (1st) progress reports
 */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if ((secret || process.env.NODE_ENV === "production") && auth !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = await getDb();
  const today = isoDay();
  const out: Record<string, number> = {};

  out.finalized = await finalizeExpired();
  out.telegram = (await retryPendingDeliveries(50)).sent;
  await ensureUpcomingSessions();

  // school website news: add new posts, update changed ones (posts edited here are kept)
  try {
    const n = await runNewsSync(null, "cron");
    out.newsAdded = n.added;
    out.newsUpdated = n.updated;
  } catch {
    out.newsFailed = 1;
  }

  // plan reminders
  const due = await db
    .select({ studentId: schema.planTasks.studentId, n: sql<number>`count(*)::int`, mins: sql<number>`sum(${schema.planTasks.minutes})::int` })
    .from(schema.planTasks)
    .innerJoin(schema.plans, and(eq(schema.plans.id, schema.planTasks.planId), eq(schema.plans.status, "active")))
    .where(and(eq(schema.planTasks.dueDate, today), eq(schema.planTasks.status, "todo")))
    .groupBy(schema.planTasks.studentId);
  for (const d of due)
    await notify(d.studentId, { kind: "plan", title: `Today: ${d.n} task${d.n > 1 ? "s" : ""} (~${d.mins} min)`, body: "Complete them to earn IELTSPoints.", link: "/student", dedupeKey: `plan:${today}` });
  out.planReminders = due.length;

  // exam mocks tomorrow
  const tomorrowStart = new Date(`${addDays(today, 1)}T00:00:00+05:00`);
  const tomorrowEnd = new Date(`${addDays(today, 2)}T00:00:00+05:00`);
  const mocks = await db
    .select({ a: schema.assignments, studentId: schema.assignmentStudents.studentId })
    .from(schema.assignmentStudents)
    .innerJoin(schema.assignments, eq(schema.assignments.id, schema.assignmentStudents.assignmentId))
    .where(and(eq(schema.assignments.kind, "exam_mock"), gte(schema.assignments.scheduledAt, tomorrowStart), lt(schema.assignments.scheduledAt, tomorrowEnd), eq(schema.assignmentStudents.status, "assigned")));
  for (const m of mocks)
    await notify(m.studentId, { kind: "mock", title: `Exam mock tomorrow: ${m.a.title}`, body: "Sleep well, bring headphones, and plan 2h 40m without interruptions.", link: "/student/mocks", dedupeKey: `mock-1d:${m.a.id}` });
  out.mockReminders = mocks.length;

  // Sunday offline mocks: reminders + lists (also runs hourly via /api/cron/reminders)
  Object.assign(out, await runMockAutomation());

  // inactive nudges (7 days)
  const inactive = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.role, "student"), eq(schema.users.status, "active"), lte(schema.users.lastActiveAt, new Date(Date.now() - 7 * 86400000))));
  for (const u of inactive) await notify(u.id, { kind: "reminder", title: "We miss you! One reading passage takes 20 minutes", link: "/student/tests", dedupeKey: `inactive:${today.slice(0, 8)}${Math.floor(Number(today.slice(8)) / 7)}` });

  // weekly / monthly reports
  const isMonday = weekday(today) === 1;
  const isFirst = today.endsWith("-01");
  if (isMonday || isFirst) {
    const students = await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.role, "student"), eq(schema.users.status, "active"), inArray(schema.users.onboarded, [true])));
    for (const s of students.slice(0, 400)) {
      const period = isFirst ? "month" : "week";
      const r = await periodReport(s.id, period);
      const parts = r.skills
        .filter((k) => k.current !== null && k.previous !== null && k.current !== k.previous)
        .map((k) => `${k.skill} ${k.current! > k.previous! ? "+" : ""}${(k.current! - k.previous!).toFixed(1)}`);
      await notify(s.id, {
        kind: "report",
        title: `Your ${period === "week" ? "weekly" : "monthly"} report: ${r.testsDone} test${r.testsDone === 1 ? "" : "s"}, ${r.tasksDone}/${r.tasksTotal} tasks`,
        body: parts.length ? `Change: ${parts.join(", ")}.` : "Open your plan to see the details.",
        link: "/student/plan?r=" + period,
        dedupeKey: `report:${period}:${today}`,
      });
    }
    out.reports = students.length;
  }
  return NextResponse.json({ ok: true, ...out });
}
