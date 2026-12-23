import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Flame, Info, RefreshCcw, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { activePlan, resolveTaskHref, tasksBetween } from "@/lib/plan";
import { periodReport, skillTrends, type Period } from "@/lib/progress";
import { addDays, daysBetween, fmtDay, isoDay, weekday } from "@/lib/dates";
import { Badge, Card, CardHeader, EmptyState, LinkButton, Notice, PageHeader, ProgressBar, Ring, Tabs, cx } from "@/components/ui";
import { GlassSurface } from "@/components/ui/glass";
import { getJourney } from "@/lib/journey";
import type { Questionnaire } from "@/lib/plan";
import { AdjustPlan } from "./adjust";

export const metadata = { title: "My plan" };

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ w?: string; r?: string; new?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  // the journey read model also re-plans when days were missed (adaptive, no backlog)
  const journey = await getJourney(u.id);
  const plan = await activePlan(u.id);
  if (!plan)
    return (
      <div>
        <PageHeader title="My plan" />
        <EmptyState title="No plan yet" body="Answer a few questions to build your plan." action={<LinkButton href="/onboarding?redo=1">Build my plan</LinkButton>} />
      </div>
    );
  const offset = Number(sp.w ?? 0) || 0;
  const today = isoDay();
  const monday = addDays(today, -((weekday(today) + 6) % 7) + offset * 7);
  const sunday = addDays(monday, 6);
  const period: Period = sp.r === "day" || sp.r === "month" ? sp.r : "week";
  const [tasks, report, trends, allTasks] = await Promise.all([
    tasksBetween(u.id, monday, sunday),
    periodReport(u.id, period),
    skillTrends(u.id),
    tasksBetween(u.id, plan.startDate, plan.endDate),
  ]);
  const hrefs = new Map(await Promise.all(tasks.map(async (t) => [t.id, await resolveTaskHref(u.id, t)] as const)));
  const doneAll = allTasks.filter((t) => t.status === "done").length;
  const pastDue = allTasks.filter((t) => t.dueDate <= today);
  const onTrack = pastDue.length ? pastDue.filter((t) => t.status === "done").length / pastDue.length : 1;
  const daysLeft = u.examDate ? daysBetween(today, u.examDate) : null;
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  return (
    <div>
      <PageHeader
        eyebrow={`Plan v${plan.version}`}
        title="My plan"
        subtitle={`Target ${plan.targetBand.toFixed(1)} · ${plan.dailyMinutes} min a day · ${fmtDay(plan.startDate, { day: "numeric", month: "short" })} – ${fmtDay(plan.endDate, { day: "numeric", month: "short" })}`}
        action={
          <LinkButton href="/onboarding?redo=1" variant="outline">
            <RefreshCcw size={15} /> Rebuild plan
          </LinkButton>
        }
      />
      {sp.new ? (
        <Notice tone="green" title="Your personal plan is ready" className="rise mb-5">
          Complete tasks to earn IELTSPoints.
        </Notice>
      ) : null}

      {journey.replanned ? (
        <Notice tone="neutral" title={journey.replanned} className="rise mb-5">
          Missed tasks are kept in your history; nothing was lost.
        </Notice>
      ) : null}
      <TodayCard journey={journey} q={plan.questionnaire as unknown as Questionnaire} minutes={plan.dailyMinutes} />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="p-4 sm:p-5">
          <div className="text-[12.5px] text-muted">Plan completion</div>
          <div className="font-display tabular mt-1 text-[28px] font-extrabold">{allTasks.length ? Math.round((doneAll / allTasks.length) * 100) : 0}%</div>
          <ProgressBar value={allTasks.length ? (doneAll / allTasks.length) * 100 : 0} className="mt-3" />
        </Card>
        <Card className="p-4 sm:p-5">
          <div className="text-[12.5px] text-muted">On track</div>
          <div className={cx("font-display tabular mt-1 text-[28px] font-extrabold", onTrack >= 0.8 ? "text-green" : onTrack >= 0.5 ? "text-amber" : "text-red-600")}>{Math.round(onTrack * 100)}%</div>
          <div className="mt-1 text-[12px] text-muted">of tasks due so far are done</div>
        </Card>
        <Card className="p-4 sm:p-5">
          <div className="text-[12.5px] text-muted">Exam in</div>
          <div className="font-display tabular mt-1 text-[28px] font-extrabold">{daysLeft !== null ? `${daysLeft} days` : "—"}</div>
          <div className="mt-1 text-[12px] text-muted">{u.examDate ? fmtDay(u.examDate, { day: "numeric", month: "long", year: "numeric" }) : "Not booked yet"}</div>
        </Card>
        <Card className="p-4 sm:p-5">
          <div className="text-[12.5px] text-muted">Tasks done</div>
          <div className="font-display tabular mt-1 text-[28px] font-extrabold">
            {doneAll}
            <span className="text-[16px] text-muted">/{allTasks.length}</span>
          </div>
          <div className="mt-1 text-[12px] text-muted">≈ {allTasks.filter((t) => t.status === "done").reduce((a, t) => a + t.points, 0)} points earned from the plan</div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <div className="text-[15px] font-bold">
                {fmtDay(monday, { day: "numeric", month: "short" })} – {fmtDay(sunday, { day: "numeric", month: "short" })}
              </div>
              <div className="text-[12.5px] text-muted">{offset === 0 ? "This week" : offset > 0 ? `In ${offset} week${offset > 1 ? "s" : ""}` : `${-offset} week${offset < -1 ? "s" : ""} ago`}</div>
            </div>
            <div className="flex gap-1">
              <Link scroll={false} href={`/student/plan?w=${offset - 1}&r=${period}`} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-paper-2" aria-label="Previous week">
                <ChevronLeft size={18} />
              </Link>
              {offset !== 0 ? (
                <Link scroll={false} href={`/student/plan?r=${period}`} className="flex h-9 items-center rounded-xl px-3 text-[13px] font-semibold hover:bg-paper-2">
                  Today
                </Link>
              ) : null}
              <Link scroll={false} href={`/student/plan?w=${offset + 1}&r=${period}`} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-paper-2" aria-label="Next week">
                <ChevronRight size={18} />
              </Link>
            </div>
          </div>
          <div className="divide-y divide-line">
            {days.map((d) => {
              const list = tasks.filter((t) => t.dueDate === d);
              const isToday = d === today;
              return (
                <div key={d} className={cx("flex gap-4 px-5 py-4", isToday && "plan-today bg-red-50/40")}>
                  <div className="w-14 shrink-0 text-center">
                    <div className={cx("text-[11.5px] font-semibold uppercase", isToday ? "text-red" : "text-muted")}>{fmtDay(d, { weekday: "short" })}</div>
                    <div className={cx("font-display tabular text-[22px] font-extrabold", isToday ? "text-red" : d < today ? "text-muted" : "")}>{Number(d.slice(8))}</div>
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    {list.length ? (
                      list.map((t) => (
                        <div key={t.id} className={cx("flex items-start gap-3 rounded-xl border px-3 py-2.5", t.status === "done" ? "border-green/25 bg-green-50/50" : t.dueDate < today ? "border-amber/30 bg-amber-50/40" : "border-line bg-card")}>
                          <span className={cx("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", t.status === "done" ? "border-green bg-green text-white" : "border-line-2")}>
                            {t.status === "done" ? <svg width="10" height="10" viewBox="0 0 12 12"><path d="M2 6.5 5 9l5-6" stroke="currentColor" strokeWidth="2.2" fill="none" /></svg> : null}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={cx("text-[14px] font-semibold", t.status === "done" && "text-muted line-through")}>{t.title}</span>
                              {t.source === "teacher" ? <Badge tone="blue">From teacher</Badge> : null}
                            </div>
                            <div className="mt-0.5 flex items-start gap-1 text-[12.5px] text-muted">
                              <Info size={12} className="mt-[3px] shrink-0" /> {t.reason}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <Badge tone={t.status === "done" ? "green" : "red"}>+{t.points}</Badge>
                            {t.status !== "done" ? (
                              <Link href={hrefs.get(t.id) ?? "#"} className="text-[12.5px] font-semibold text-ink hover:text-red">
                                Start →
                              </Link>
                            ) : (
                              <span className="text-[11.5px] text-muted">{t.minutes} min</span>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-2 text-[13px] text-muted">{weekday(d) === 0 ? "Rest day — or join the Sunday offline mock." : "Rest day"}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Progress report" subtitle={`${fmtDay(report.from, { day: "numeric", month: "short" })} – ${fmtDay(report.to, { day: "numeric", month: "short" })}, compared with the period before`} />
            <div className="px-5 pt-3">
              <Tabs
                active={period}
                items={[
                  { key: "day", href: `/student/plan?w=${offset}&r=day`, label: "Daily" },
                  { key: "week", href: `/student/plan?w=${offset}&r=week`, label: "Weekly" },
                  { key: "month", href: `/student/plan?w=${offset}&r=month`, label: "Monthly" },
                ]}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 px-5">
              <MiniCell label="Tests done" value={report.testsDone} />
              <MiniCell label="Minutes in tests" value={report.minutes} />
              <MiniCell label="Plan tasks" value={`${report.tasksDone}/${report.tasksTotal}`} />
              <MiniCell label="Points earned" value={report.pointsEarned} />
            </div>
            <div className="space-y-2 p-5">
              {report.skills.map((s) => {
                const d = s.current !== null && s.previous !== null ? s.current - s.previous : null;
                return (
                  <div key={s.skill} className="flex items-center justify-between rounded-xl bg-paper px-3.5 py-2.5 text-[13.5px]">
                    <span className="font-semibold capitalize">{s.skill}</span>
                    <span className="flex items-center gap-3">
                      <span className="text-muted">{s.count} test{s.count === 1 ? "" : "s"}</span>
                      <span className="font-display tabular font-extrabold">{s.current?.toFixed(1) ?? "—"}</span>
                      {d !== null ? (
                        <span className={cx("flex items-center gap-0.5 text-[12.5px] font-bold", d > 0 ? "text-green" : d < 0 ? "text-red-600" : "text-muted")}>
                          {d > 0 ? <TrendingUp size={14} /> : d < 0 ? <TrendingDown size={14} /> : <Minus size={14} />}
                          {d > 0 ? "+" : ""}
                          {d.toFixed(1)}
                        </span>
                      ) : null}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-2 text-[14px] font-bold">Real growth so far</div>
            <div className="space-y-2.5">
              {trends.map((t) => (
                <div key={t.skill} className="text-[13.5px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold capitalize">{t.skill}</span>
                    {t.growth ? (
                      <span className={cx("font-display text-[15px] font-extrabold", t.growth.value > 0 ? "text-green" : t.growth.value < 0 ? "text-red-600" : "text-muted")}>
                        {t.growth.value > 0 ? `≈ +${t.growth.value.toFixed(1)}` : t.growth.value < 0 ? `≈ ${t.growth.value.toFixed(1)}` : "± 0.0"}
                      </span>
                    ) : (
                      <span className="text-[12px] text-muted">collecting data</span>
                    )}
                  </div>
                  <div className="text-[12px] text-muted">{t.growth ? `${t.growth.from.toFixed(1)} → ${t.growth.to.toFixed(1)}. ${t.growth.evidence}` : t.growthNote}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-2 text-[14px] font-bold">Why your plan looks like this</div>
            <ul className="space-y-2 text-[13px] text-ink-2">
              {plan.rationale.map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red" />
                  {r}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MiniCell({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2.5">
      <div className="font-display tabular text-[20px] font-extrabold">{value}</div>
      <div className="text-[11.5px] text-muted">{label}</div>
    </div>
  );
}

/** Today: progress ring, streak, the next task and why, the milestone, and "Adjust my plan". */
function TodayCard({ journey, q, minutes }: { journey: Awaited<ReturnType<typeof getJourney>>; q: Questionnaire; minutes: number }) {
  const done = journey.today.filter((t) => t.done).length;
  const total = journey.today.length;
  const next = journey.next;
  return (
    <GlassSurface interactive className="mb-5 rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <Ring value={total ? (done / total) * 100 : 0} size={64} stroke={7}>
          <span className="tabular text-[13px] font-extrabold">
            {done}/{total}
          </span>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-muted">
            <span>Today</span>
            {journey.streak > 0 ? (
              <span className="flex items-center gap-1 normal-case tracking-normal text-ink-2">
                <Flame size={13} className="text-red" /> {journey.streak}-day streak
              </span>
            ) : null}
          </div>
          <div className="mt-0.5 font-display text-[19px] font-extrabold leading-snug">{next ? next.title : "All done for today"}</div>
          {next ? (
            <p className="text-[13.5px] text-ink-2">
              <span className="font-semibold">Why:</span> {next.why}
            </p>
          ) : null}
        </div>
        {next ? (
          <Link href={next.href} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red px-5 text-[15px] font-bold text-[#fff] transition hover:bg-red-600 sm:w-auto">
            Continue · {next.minutes} min <ArrowRight size={17} />
          </Link>
        ) : null}
      </div>
      {journey.milestone ? (
        <div className="mt-4 flex items-center gap-3 text-[13px]">
          <span className="shrink-0 text-muted">Next milestone · {journey.milestone.label}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper-2">
            <span className="block h-full rounded-full bg-ink" style={{ width: `${journey.milestone.pct}%` }} />
          </span>
          <span className="tabular shrink-0 font-bold">{journey.milestone.pct}%</span>
        </div>
      ) : null}
      <div className="mt-4">
        <AdjustPlan minutes={minutes} days={q.days ?? []} weakest={q.weakest ?? null} />
      </div>
    </GlassSurface>
  );
}
