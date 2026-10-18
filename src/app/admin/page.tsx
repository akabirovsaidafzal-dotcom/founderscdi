import Link from "next/link";
import { and, count, countDistinct, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { studentsFor } from "@/lib/staff";
import { addDays, isoDay } from "@/lib/dates";
import { listSessions } from "@/lib/mock-registration";
import { Badge, Card, CardHeader, LinkButton, PageHeader, ProgressBar, Stat, Table, Td } from "@/components/ui";
import { ActivityHeatmap } from "@/components/charts";
import { redirect } from "next/navigation";

export const metadata = { title: "Admin overview" };

export default async function AdminHome() {
  const u = await requireUser(["admin", "content_manager"]);
  if (u.role === "content_manager") redirect("/admin/tests");
  const db = await getDb();
  const today = isoDay();
  const d7 = new Date(Date.now() - 7 * 86400000);
  const d30 = new Date(Date.now() - 30 * 86400000);

  const [[tot], [neu], [act7], [dau], [wau], [mau]] = await Promise.all([
    db.select({ n: count() }).from(schema.users).where(eq(schema.users.role, "student")),
    db.select({ n: count() }).from(schema.users).where(and(eq(schema.users.role, "student"), gte(schema.users.createdAt, d7))),
    db.select({ n: count() }).from(schema.users).where(and(eq(schema.users.role, "student"), gte(schema.users.lastActiveAt, d7))),
    db.select({ n: countDistinct(schema.activityDays.userId) }).from(schema.activityDays).where(eq(schema.activityDays.day, today)),
    db.select({ n: countDistinct(schema.activityDays.userId) }).from(schema.activityDays).where(gte(schema.activityDays.day, addDays(today, -6))),
    db.select({ n: countDistinct(schema.activityDays.userId) }).from(schema.activityDays).where(gte(schema.activityDays.day, addDays(today, -29))),
  ]);
  const [att] = await db
    .select({
      started: count(),
      completed: sql<number>`count(*) filter (where ${schema.attempts.status} in ('submitted','auto_submitted'))::int`,
      auto: sql<number>`count(*) filter (where ${schema.attempts.status} = 'auto_submitted')::int`,
      left: sql<number>`count(*) filter (where ${schema.attempts.status} = 'forfeited')::int`,
      live: sql<number>`count(*) filter (where ${schema.attempts.status} = 'in_progress')::int`,
    })
    .from(schema.attempts)
    .where(gte(schema.attempts.startedAt, d30));
  const bands = await db
    .select({ skill: schema.attempts.skill, avg: sql<number>`round(avg(${schema.attempts.band})::numeric * 2) / 2`, n: count() })
    .from(schema.attempts)
    .where(and(gte(schema.attempts.submittedAt, d30), inArray(schema.attempts.status, ["submitted", "auto_submitted"]), sql`${schema.attempts.band} is not null`, sql`${schema.attempts.mode} <> 'drill'`))
    .groupBy(schema.attempts.skill);
  const students = await studentsFor(u);
  const improving = students.filter((s) => Object.values(s.trend).some((v) => v !== null && v >= 0.5)).length;
  const declining = students.filter((s) => s.flags.includes("declining")).length;

  const teachers = await db.select().from(schema.users).where(eq(schema.users.role, "teacher"));
  const assess = await db
    .select({ id: schema.writingAssessments.assessorId, n: count() })
    .from(schema.writingAssessments)
    .where(and(eq(schema.writingAssessments.source, "teacher"), gte(schema.writingAssessments.createdAt, d30)))
    .groupBy(schema.writingAssessments.assessorId);
  const asg = await db.select({ id: schema.assignments.createdBy, n: count() }).from(schema.assignments).where(gte(schema.assignments.createdAt, d30)).groupBy(schema.assignments.createdBy);

  const [liab] = await db.select({ s: sql<number>`coalesce(sum(${schema.pointTransactions.amount}), 0)::int` }).from(schema.pointTransactions);
  const [pend] = await db.select({ n: count() }).from(schema.redemptions).where(eq(schema.redemptions.status, "pending"));
  const [failed] = await db.select({ n: count() }).from(schema.deliveries).where(eq(schema.deliveries.status, "failed"));
  const sessions = (await listSessions()).slice(0, 3);
  const heatRows = await db
    .select({ day: schema.activityDays.day, n: countDistinct(schema.activityDays.userId) })
    .from(schema.activityDays)
    .where(gte(schema.activityDays.day, addDays(today, -83)))
    .groupBy(schema.activityDays.day);
  const heat = Array.from({ length: 84 }, (_, i) => {
    const d = addDays(today, i - 83);
    const v = Number(heatRows.find((h) => h.day === d)?.n ?? 0);
    return { day: d, value: v === 0 ? 0 : v < 3 ? 1 : v < 10 ? 3 : 5 };
  });
  const recentAudit = await db.select().from(schema.auditLogs).orderBy(desc(schema.auditLogs.createdAt)).limit(8);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Founders CDI" title="Admin overview" subtitle="Students, tests, teachers and operations at a glance (last 30 days unless stated)." action={<LinkButton href="/admin/students?new=1">Add student</LinkButton>} />
      {Number(pend?.n) || Number(failed?.n) ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Number(pend?.n) ? (
            <Link href="/admin/rewards" className="flex items-center gap-3 rounded-2xl border border-amber/30 bg-amber-50 px-4 py-3 text-[14px] font-semibold text-amber">
              <AlertTriangle size={16} /> {pend.n} reward request{Number(pend.n) > 1 ? "s" : ""} waiting for approval <ArrowRight size={15} className="ml-auto" />
            </Link>
          ) : null}
          {Number(failed?.n) ? (
            <Link href="/admin/sessions" className="flex items-center gap-3 rounded-2xl border border-red/20 bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-600">
              <AlertTriangle size={16} /> {failed.n} Telegram notification{Number(failed.n) > 1 ? "s" : ""} failed — retry <ArrowRight size={15} className="ml-auto" />
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <Stat label="Registered students" value={Number(tot?.n ?? 0)} hint={`+${neu?.n ?? 0} new this week`} />
        </Card>
        <Card className="p-5">
          <Stat label="Active this week" value={Number(act7?.n ?? 0)} hint={`DAU ${dau?.n ?? 0} · WAU ${wau?.n ?? 0} · MAU ${mau?.n ?? 0}`} />
        </Card>
        <Card className="p-5">
          <Stat label="Tests started / completed" value={`${att?.started ?? 0} / ${att?.completed ?? 0}`} hint={`${att?.auto ?? 0} auto-submitted · ${att?.left ?? 0} left early · ${att?.live ?? 0} live now`} />
        </Card>
        <Card className="p-5">
          <Stat label="Improving / declining" value={`${improving} / ${declining}`} hint="≥ 0.5 band change across recent tests" />
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1fr_1fr]">
        <Card className="p-5">
          <div className="mb-4 text-[14px] font-bold">Average bands</div>
          {(["listening", "reading", "writing"] as const).map((k) => {
            const b = bands.find((x) => x.skill === k);
            return (
              <div key={k} className="mb-3">
                <div className="mb-1 flex justify-between text-[13px]">
                  <span className="capitalize">{k}</span>
                  <span className="font-display font-extrabold">
                    {b?.avg ? Number(b.avg).toFixed(1) : "—"} <span className="text-[11px] font-normal text-muted">({b?.n ?? 0} results)</span>
                  </span>
                </div>
                <ProgressBar value={b?.avg ? (Number(b.avg) / 9) * 100 : 0} tone={k === "listening" ? "blue" : k === "reading" ? "green" : "amber"} />
              </div>
            );
          })}
        </Card>
        <Card className="p-5">
          <div className="mb-3 text-[14px] font-bold">Sunday mocks</div>
          {sessions.map((s) => (
            <div key={s.id} className="mb-3">
              <div className="mb-1 flex justify-between text-[13px]">
                <span>{s.date}</span>
                <span className="font-semibold">
                  {s.seatsTaken}/{s.capacity} booked {s.waitlist ? `· ${s.waitlist} waiting` : ""}
                </span>
              </div>
              <ProgressBar value={(s.seatsTaken / s.capacity) * 100} tone="ink" />
            </div>
          ))}
          <LinkButton href="/admin/sessions" variant="ghost" size="sm" className="mt-1 px-0">
            Manage registrations →
          </LinkButton>
        </Card>
        <Card className="p-5">
          <div className="mb-3 text-[14px] font-bold">IELTSPoints</div>
          <Stat label="Outstanding balance (liability)" value={Number(liab?.s ?? 0).toLocaleString()} hint="sum of all student balances" />
          <div className="mt-4 text-[12px] text-muted">Daily active students, last 12 weeks</div>
          <div className="mt-2 overflow-x-auto thin-scroll">
            <ActivityHeatmap days={heat} />
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Teacher activity" subtitle="Last 30 days" />
          <Table head={["Teacher", "Students", "Writing assessed", "Assignments", "Needing attention"]}>
            {teachers.map((t) => {
              const mine = students.filter((s) => s.teacherId === t.id);
              return (
                <tr key={t.id}>
                  <Td className="font-semibold">{t.fullName}</Td>
                  <Td className="tabular">{mine.length}</Td>
                  <Td className="tabular">{Number(assess.find((a) => a.id === t.id)?.n ?? 0)}</Td>
                  <Td className="tabular">{Number(asg.find((a) => a.id === t.id)?.n ?? 0)}</Td>
                  <Td>{mine.filter((s) => s.flags.some((f) => f !== "no_plan")).length ? <Badge tone="amber">{mine.filter((s) => s.flags.some((f) => f !== "no_plan")).length}</Badge> : <span className="text-muted">0</span>}</Td>
                </tr>
              );
            })}
          </Table>
        </Card>
        <Card>
          <CardHeader title="Recent activity" action={<LinkButton href="/admin/audit" variant="ghost" size="sm">Audit log</LinkButton>} />
          <div className="divide-y divide-line px-5 pb-3 text-[13px]">
            {recentAudit.map((a) => (
              <div key={a.id} className="flex justify-between gap-3 py-2">
                <span className="font-mono text-[12px]">{a.action}</span>
                <span className="text-muted">{new Date(a.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
