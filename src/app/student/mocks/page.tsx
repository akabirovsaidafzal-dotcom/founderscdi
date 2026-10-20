import Link from "next/link";
import { and, eq, gte, lte } from "drizzle-orm";
import { CalendarClock, CheckCircle2, Lock, Play, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { FREE, isVip, usedMockIds } from "@/lib/tier";
import { Locked } from "@/components/vip";
import { getDb, schema } from "@/lib/db";
import { studentAssignments } from "@/lib/student";
import { explainResult } from "@/lib/progress";
import { overallBand } from "@/lib/tests/engine";
import type { AttemptResult } from "@/lib/tests/types";
import { fmtDateTime, isoDay } from "@/lib/dates";
import { Badge, BandPill, Card, CardHeader, EmptyState, PageHeader, SkillIcon, buttonClass, cx } from "@/components/ui";
import { MonthCalendar, type CalEvent } from "@/components/calendar";
import { Countdown } from "@/components/countdown";

export const metadata = { title: "Exam mocks" };

export default async function MocksPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : isoDay().slice(0, 7);
  const db = await getDb();
  const all = await studentAssignments(u.id);
  const mocks = all.filter((a) => a.kind === "exam_mock");
  // Standard: the mock already started, or the first one; the rest are shown but locked
  const used = isVip(u) ? null : await usedMockIds(u.id);
  const mockOpen = (id: string, i: number) => !used || used.has(id) || (used.size < FREE.mocks && i === 0);
  const sessions = await db
    .select()
    .from(schema.mockSessions)
    .where(and(gte(schema.mockSessions.date, `${month}-01`), lte(schema.mockSessions.date, `${month}-31`)));
  const myRegs = await db.select().from(schema.mockRegistrations).where(eq(schema.mockRegistrations.studentId, u.id));

  const events: CalEvent[] = [
    ...mocks
      .filter((m) => m.scheduledAt)
      .map((m) => ({
        date: isoDay(m.scheduledAt!),
        label: m.title,
        tone: (m.status === "submitted" || m.status === "reviewed" ? "green" : "red") as CalEvent["tone"],
        href: "#mock-" + m.id,
      })),
    ...sessions.map((s) => ({
      date: s.date,
      label: myRegs.some((r) => r.sessionId === s.id && r.status === "registered") ? "Offline mock ✓" : `Offline · ${Math.max(0, s.capacity - s.seatsTaken)} seats`,
      tone: "dark" as const,
      href: "/student/register",
    })),
  ];

  const upcoming = mocks.filter((m) => m.status !== "submitted" && m.status !== "reviewed");
  const past = mocks.filter((m) => m.status === "submitted" || m.status === "reviewed");
  const last = past.at(-1);
  const lastBands = last ? last.sections.map((s) => (s.attempt?.status === "forfeited" ? 0 : s.attempt?.band ?? null)).filter((b): b is number => b !== null) : [];
  const merged: Record<string, { correct: number; total: number }> = {};
  if (last)
    for (const s of last.sections) {
      const by = (s.attempt?.result as AttemptResult | null)?.byCategory ?? {};
      for (const [k, v] of Object.entries(by)) {
        merged[k] ??= { correct: 0, total: 0 };
        merged[k].correct += v.correct;
        merged[k].total += v.total;
      }
    }
  const explain = last ? explainResult({ skill: "the weakest section", band: overallBand(lastBands), target: u.targetBand, byCategory: merged }) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Restricted"
        title="Exam mocks"
        subtitle="Full CDI mocks. They open on the scheduled day."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {upcoming.length ? (
            upcoming.map((m, mi) => {
              const nextSection = m.sections.find((s) => !s.attempt || s.attempt.status === "in_progress");
              return (
                <Locked key={m.id} locked={!mockOpen(m.id, mi)}>
                <Card id={`mock-${m.id}`} className="overflow-hidden">
                  <div className="relative bg-ink px-6 py-5 text-white">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-[radial-gradient(circle,rgb(237_21_21/0.5),transparent_65%)]" />
                    <div className="relative flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-white/60">
                          <CalendarClock size={14} /> {m.scheduledAt ? fmtDateTime(m.scheduledAt) : "Scheduled"}
                        </div>
                        <div className="mt-1 font-display text-[22px] font-extrabold">{m.title}</div>
                      </div>
                      {m.overdue ? <Badge tone="red">Missed</Badge> : m.open ? <Badge tone="green">Open now</Badge> : <Badge tone="neutral">Opens {m.opensAt ? fmtDateTime(m.opensAt) : "soon"}</Badge>}
                    </div>
                    {!m.open && m.opensAt && !m.overdue ? <Countdown to={m.opensAt.toISOString()} className="relative mt-4 max-w-sm [&>div]:bg-white/10" /> : null}
                  </div>
                  <div className="divide-y divide-line">
                    {m.sections.map((s, i) => {
                      const doneS = s.attempt && s.attempt.status !== "in_progress";
                      const isNext = nextSection === s;
                      return (
                        <div key={s.testId} className="flex items-center gap-4 px-6 py-4">
                          <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl", s.skill === "listening" ? "bg-blue-50 text-listening" : s.skill === "reading" ? "bg-green-50 text-reading" : "bg-[#f6dcd6] text-writing")}>
                            <SkillIcon skill={s.skill} className="h-5 w-5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[14px] font-semibold capitalize">
                              {i + 1}. {s.skill}
                            </div>
                            <div className="text-[12.5px] text-muted">{s.title}</div>
                          </div>
                          {doneS ? (
                            <span className="flex items-center gap-2 text-[13px] font-semibold text-green">
                              <CheckCircle2 size={16} /> Done
                            </span>
                          ) : isNext && m.open ? (
                            <Link href={`/student/tests/${s.testId}/start?scope=full&assignment=${m.id}`} className={buttonClass("primary", "sm")}>
                              <Play size={13} fill="currentColor" /> {s.attempt ? "Resume" : "Start"}
                            </Link>
                          ) : (
                            <Lock size={16} className="text-muted" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
                </Locked>
              );
            })
          ) : (
            <EmptyState
              icon={<Lock size={22} />}
              title="No exam mock assigned"
              body="No mocks assigned yet."
              action={
                <Link href="/student/tests" className={buttonClass("dark", "md")}>
                  Practice tests
                </Link>
              }
            />
          )}

          {last ? (
            <Card className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted">
                    <Sparkles size={15} className="text-red" /> Your last mock
                  </div>
                  <div className="mt-1 font-display text-[20px] font-extrabold">{last.title}</div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] text-muted">Overall (L/R/W)</div>
                  <BandPill band={overallBand(lastBands)} size="lg" />
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {last.sections.map((s) => (
                  <Link key={s.testId} href={s.attempt ? `/student/history/${s.attempt.id}` : "#"} className="rounded-xl border border-line p-3 transition hover:border-line-2">
                    <div className="text-[12px] capitalize text-muted">{s.skill}</div>
                    <div className="mt-1">
                      <BandPill band={s.attempt?.status === "forfeited" ? 0 : s.attempt?.band} />
                    </div>
                  </Link>
                ))}
              </div>
              {explain ? (
                <ul className="mt-5 space-y-2">
                  {explain.lines.map((l, i) => (
                    <li key={i} className="flex gap-2.5 text-[14px]">
                      <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", l.tone === "good" ? "bg-green" : l.tone === "bad" ? "bg-red" : "bg-blue")} />
                      {l.text}
                    </li>
                  ))}
                </ul>
              ) : null}
              {explain ? <div className="mt-4 rounded-xl bg-paper px-4 py-3 text-[13.5px] font-semibold">{explain.next}</div> : null}
            </Card>
          ) : null}
        </div>
        <div className="space-y-5">
          <Card className="p-5">
            <MonthCalendar month={month} events={events} basePath="/student/mocks" />
            <div className="mt-4 flex flex-wrap gap-3 text-[12px] text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-red" /> Exam mock
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-ink" /> Sunday offline mock
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-green-50 ring-1 ring-green" /> Completed
              </span>
            </div>
          </Card>
          {past.length > 1 ? (
            <Card>
              <CardHeader title="Previous mocks" />
              <div className="divide-y divide-line px-5 pb-3">
                {past
                  .slice(0, -1)
                  .reverse()
                  .map((m) => (
                    <div key={m.id} className="flex items-center justify-between py-3 text-[13.5px]">
                      <span>{m.title}</span>
                      <BandPill band={overallBand(m.sections.map((s) => s.attempt?.band).filter((b): b is number => b !== null && b !== undefined))} size="sm" />
                    </div>
                  ))}
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
