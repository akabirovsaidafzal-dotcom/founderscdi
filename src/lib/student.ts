import { and, asc, desc, eq, gte, inArray, sql, ne } from "drizzle-orm";
import { getDb, schema } from "./db";
import { addDays, isoDay } from "./dates";

export async function studentAssignments(studentId: string) {
  const db = await getDb();
  const rows = await db
    .select({ a: schema.assignments, link: schema.assignmentStudents })
    .from(schema.assignmentStudents)
    .innerJoin(schema.assignments, eq(schema.assignments.id, schema.assignmentStudents.assignmentId))
    .where(and(eq(schema.assignmentStudents.studentId, studentId), eq(schema.assignments.archived, false)))
    .orderBy(asc(schema.assignments.scheduledAt));
  const ids = rows.map((r) => r.a.id);
  const atts = ids.length
    ? await db
        .select()
        .from(schema.attempts)
        .where(and(eq(schema.attempts.studentId, studentId), inArray(schema.attempts.assignmentId, ids)))
    : [];
  const testIds = [...new Set(rows.flatMap((r) => r.a.items.map((i) => i.testId)))];
  const tests = testIds.length ? await db.select().from(schema.tests).where(inArray(schema.tests.id, testIds)) : [];
  const now = Date.now();
  return rows.map(({ a, link }) => {
    const sections = a.items.map((it) => {
      const t = tests.find((x) => x.id === it.testId);
      const att = atts.filter((x) => x.assignmentId === a.id && x.testId === it.testId).sort((x, y) => +y.startedAt - +x.startedAt)[0];
      return { testId: it.testId, scope: it.scope, title: t?.title ?? "Test", skill: t?.skill ?? "reading", attempt: att ?? null };
    });
    const open = (!a.opensAt || now >= +a.opensAt) && (!a.dueAt || now <= +a.dueAt);
    const overdue = !!a.dueAt && now > +a.dueAt && link.status !== "submitted" && link.status !== "reviewed";
    return { ...a, status: link.status, sections, open, overdue };
  });
}

export async function upcomingSessions(limit = 6) {
  const db = await getDb();
  return db
    .select()
    .from(schema.mockSessions)
    .where(and(gte(schema.mockSessions.date, isoDay()), eq(schema.mockSessions.status, "open")))
    .orderBy(asc(schema.mockSessions.date))
    .limit(limit);
}

export async function activityStreak(userId: string) {
  const db = await getDb();
  const since = addDays(isoDay(), -120);
  const days = await db
    .select({ day: schema.activityDays.day })
    .from(schema.activityDays)
    .where(and(eq(schema.activityDays.userId, userId), gte(schema.activityDays.day, since)));
  const att = await db
    .select({ day: sql<string>`to_char(${schema.attempts.submittedAt} at time zone 'Asia/Tashkent', 'YYYY-MM-DD')` })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, userId), ne(schema.attempts.skill, "speaking" as "reading"), gte(schema.attempts.submittedAt, new Date(`${since}T00:00:00Z`))));
  const counts = new Map<string, number>();
  for (const d of days) counts.set(d.day, (counts.get(d.day) ?? 0) + 1);
  for (const d of att) if (d.day) counts.set(d.day, (counts.get(d.day) ?? 0) + 1);
  let streak = 0;
  let cur = isoDay();
  if (!counts.has(cur)) cur = addDays(cur, -1);
  while (counts.has(cur)) {
    streak++;
    cur = addDays(cur, -1);
  }
  const heat: { day: string; value: number }[] = [];
  for (let i = 83; i >= 0; i--) {
    const d = addDays(isoDay(), -i);
    heat.push({ day: d, value: counts.get(d) ?? 0 });
  }
  return { streak, heat };
}

export async function attemptCounts(studentId: string) {
  const db = await getDb();
  const rows = await db
    .select({ testId: schema.attempts.testId, scopeKey: schema.attempts.scopeKey, n: sql<number>`count(*)::int`, best: sql<number | null>`max(${schema.attempts.band})` })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), inArray(schema.attempts.status, ["submitted", "auto_submitted", "forfeited"])))
    .groupBy(schema.attempts.testId, schema.attempts.scopeKey);
  return rows;
}

export async function latestSubmitted(studentId: string, limit = 5) {
  const db = await getDb();
  return db
    .select({
      id: schema.attempts.id,
      skill: schema.attempts.skill,
      band: schema.attempts.band,
      raw: schema.attempts.rawScore,
      max: schema.attempts.maxScore,
      scope: schema.attempts.scope,
      status: schema.attempts.status,
      mode: schema.attempts.mode,
      submittedAt: schema.attempts.submittedAt,
      title: schema.tests.title,
    })
    .from(schema.attempts)
    .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
    .where(and(eq(schema.attempts.studentId, studentId), inArray(schema.attempts.status, ["submitted", "auto_submitted", "forfeited"])))
    .orderBy(desc(schema.attempts.submittedAt))
    .limit(limit);
}
