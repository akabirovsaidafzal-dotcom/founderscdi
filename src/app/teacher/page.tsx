import Link from "next/link";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import { AlertTriangle, ArrowRight, CalendarClock, ClipboardCheck, PenLine, TrendingDown, UserX, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { pendingWritingAttempts, studentsFor, FLAG_LABEL } from "@/lib/staff";
import { fmtDateTime, relTime } from "@/lib/dates";
import { Avatar, Badge, BandPill, Card, CardHeader, EmptyState, LinkButton, PageHeader, Stat, cx } from "@/components/ui";

export const metadata = { title: "Teacher overview" };

export default async function TeacherHome() {
  const u = await requireUser(["teacher", "admin"]);
  const db = await getDb();
  const students = await studentsFor(u);
  const ids = students.map((s) => s.id);
  const pending = await pendingWritingAttempts(ids);
  const asg = ids.length
    ? await db
        .select({ a: schema.assignments, link: schema.assignmentStudents })
        .from(schema.assignmentStudents)
        .innerJoin(schema.assignments, eq(schema.assignments.id, schema.assignmentStudents.assignmentId))
        .where(and(inArray(schema.assignmentStudents.studentId, ids), eq(schema.assignments.archived, false)))
        .orderBy(asc(schema.assignments.scheduledAt))
    : [];
  const now = new Date();
  const upcomingMocks = [...new Map(asg.filter((x) => x.a.kind === "exam_mock" && x.a.scheduledAt && x.a.scheduledAt >= new Date(now.getTime() - 86400000)).map((x) => [x.a.id, x.a])).values()];
  const overdue = asg.filter((x) => x.a.dueAt && x.a.dueAt < now && !["submitted", "reviewed"].includes(x.link.status));
  const attention = students.filter((s) => s.flags.some((f) => f !== "no_plan")).sort((a, b) => b.flags.length - a.flags.length);
  const recent = ids.length
    ? await db
        .select({ id: schema.attempts.id, studentId: schema.attempts.studentId, band: schema.attempts.band, skill: schema.attempts.skill, at: schema.attempts.submittedAt, title: schema.tests.title, status: schema.attempts.status })
        .from(schema.attempts)
        .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
        .where(and(inArray(schema.attempts.studentId, ids), inArray(schema.attempts.status, ["submitted", "auto_submitted", "forfeited"]), gte(schema.attempts.submittedAt, new Date(Date.now() - 7 * 86400000))))
        .orderBy(asc(schema.attempts.submittedAt))
    : [];
  const name = (id: string) => students.find((s) => s.id === id)?.fullName ?? "Student";

  // prioritised daily action list
  const actions: { icon: React.ReactNode; text: string; href: string; tone: "red" | "amber" | "blue" }[] = [
    ...pending.slice(0, 5).map((p) => ({ icon: <PenLine size={16} />, text: `Assess ${name(p.studentId)}’s writing (${p.title})`, href: `/teacher/writing/${p.id}`, tone: "red" as const })),
    ...students
      .filter((s) => s.flags.includes("declining"))
      .slice(0, 4)
      .map((s) => ({ icon: <TrendingDown size={16} />, text: `${s.fullName} is declining — review mistakes and adjust the plan`, href: `/teacher/students/${s.id}`, tone: "red" as const })),
    ...overdue.slice(0, 4).map((x) => ({ icon: <ClipboardCheck size={16} />, text: `${name(x.link.studentId)} missed “${x.a.title}”`, href: `/teacher/students/${x.link.studentId}`, tone: "amber" as const })),
    ...students
      .filter((s) => s.flags.includes("inactive"))
      .slice(0, 4)
      .map((s) => ({ icon: <UserX size={16} />, text: `${s.fullName} hasn’t studied for a week — send a reminder`, href: `/teacher/students/${s.id}`, tone: "amber" as const })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={u.role === "admin" ? "All students" : "Teacher"} title={`Hello, ${u.fullName.split(" ")[0]}`} subtitle="Here’s who needs you today." action={<LinkButton href="/teacher/assignments/new">Assign a test or mock</LinkButton>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <Stat label="Students" value={students.length} hint={`${students.filter((s) => s.attempts > 0).length} have test results`} />
        </Card>
        <Card className="p-5">
          <Stat label="Need attention" value={attention.length} hint="declining, inactive or overdue" />
        </Card>
        <Card className="p-5">
          <Stat label="Writing to review" value={pending.length} hint={pending[0] ? `oldest ${relTime(pending[0].submittedAt!)}` : "all caught up"} />
        </Card>
        <Card className="p-5">
          <Stat label="Overdue assignments" value={overdue.length} hint={`${upcomingMocks.length} exam mock${upcomingMocks.length === 1 ? "" : "s"} scheduled`} />
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Today’s priorities" subtitle="Ordered by impact: reviews first, then students slipping behind." />
          <div className="p-3">
            {actions.length ? (
              actions.slice(0, 10).map((a, i) => (
                <Link key={i} href={a.href} className="group flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-paper">
                  <span className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-xl", a.tone === "red" ? "bg-red-50 text-red-600" : a.tone === "amber" ? "bg-amber-50 text-amber" : "bg-blue-50 text-blue")}>{a.icon}</span>
                  <span className="flex-1 text-[14px] font-medium">{a.text}</span>
                  <ArrowRight size={16} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
                </Link>
              ))
            ) : (
              <EmptyState icon={<ClipboardCheck size={22} />} title="Nothing urgent" body="No pending reviews, declines or overdue work. A good day to assign a mock." />
            )}
          </div>
        </Card>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Upcoming exam mocks" action={<LinkButton href="/teacher/assignments" variant="ghost" size="sm">All</LinkButton>} />
            <div className="divide-y divide-line px-5 pb-3">
              {upcomingMocks.slice(0, 5).map((m) => (
                <div key={m.id} className="flex items-center justify-between py-3 text-[13.5px]">
                  <span className="flex items-center gap-2">
                    <CalendarClock size={15} className="text-red" /> {m.title}
                  </span>
                  <span className="text-muted">{fmtDateTime(m.scheduledAt)}</span>
                </div>
              ))}
              {!upcomingMocks.length ? <div className="py-6 text-center text-[13px] text-muted">No mocks scheduled.</div> : null}
            </div>
          </Card>
          <Card>
            <CardHeader title="Students needing attention" />
            <div className="divide-y divide-line px-3 pb-2">
              {attention.slice(0, 6).map((s) => (
                <Link key={s.id} href={`/teacher/students/${s.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-paper">
                  <Avatar name={s.fullName} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold">{s.fullName}</span>
                    <span className="flex flex-wrap gap-1">
                      {s.flags.map((f) => (
                        <Badge key={f} tone={FLAG_LABEL[f]?.tone ?? "neutral"}>
                          {FLAG_LABEL[f]?.label ?? f}
                        </Badge>
                      ))}
                    </span>
                  </span>
                </Link>
              ))}
              {!attention.length ? <div className="py-6 text-center text-[13px] text-muted">Everyone is on track.</div> : null}
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader title="This week’s results" subtitle="Latest submissions from your students" />
        {recent.length ? (
          <div className="divide-y divide-line px-3 pb-2">
            {recent
              .slice(-12)
              .reverse()
              .map((r) => (
                <Link key={r.id} href={`/teacher/history/${r.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-paper">
                  <Avatar name={name(r.studentId)} size={30} />
                  <span className="flex-1 text-[13.5px]">
                    <b>{name(r.studentId)}</b> <span className="text-muted">· {r.title}</span>
                  </span>
                  {r.status === "forfeited" ? <Badge tone="red">Left exam</Badge> : null}
                  <span className="text-[12px] text-muted">{r.at ? relTime(r.at) : ""}</span>
                  <BandPill band={r.status === "forfeited" ? 0 : r.band} size="sm" />
                </Link>
              ))}
          </div>
        ) : (
          <div className="p-5 text-[13px] text-muted">No submissions this week.</div>
        )}
      </Card>
      {!students.length ? <EmptyState icon={<Users size={22} />} title="No students yet" body="Students choose you as their teacher when they register — they’ll appear here automatically." /> : null}
      {attention.length > 6 ? (
        <p className="flex items-center gap-1.5 text-[12.5px] text-muted">
          <AlertTriangle size={13} /> {attention.length - 6} more students need attention — see My students.
        </p>
      ) : null}
    </div>
  );
}
