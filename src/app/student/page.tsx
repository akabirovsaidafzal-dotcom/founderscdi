import Link from "next/link";
import { ArrowRight, CalendarClock, Flame, Gift, Target, Armchair } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { activePlan, resolveTaskHref, tasksBetween } from "@/lib/plan";
import { earnedTotal, fmtPoints, seatGoal } from "@/lib/points";
import { categoryStats, skillTrends } from "@/lib/progress";
import { activityStreak, latestSubmitted, studentAssignments, upcomingSessions } from "@/lib/student";
import { addDays, fmtDay, isoDay, relTime } from "@/lib/dates";
import { scopeLabel } from "@/lib/tests/engine";
import { Badge, BandPill, Card, CardHeader, EmptyState, LinkButton, ProgressBar, SkillIcon, skillTone, cx } from "@/components/ui";
import { ActivityHeatmap, Sparkline } from "@/components/charts";
import { Countdown } from "@/components/countdown";
import { AssignedPanel } from "@/components/assigned-panel";
import { CountUp } from "@/components/count-up";
import { getJourney } from "@/lib/journey";
import { WorldMap } from "@/components/world/world-map";
import { CharacterBadge, DEFAULT_CHARACTER } from "@/components/world/avatar";

export const metadata = { title: "Dashboard" };

const SKILL_COLOR = { listening: "var(--listening)", reading: "var(--reading)", writing: "var(--writing)" } as const;

export default async function StudentHome() {
  const u = await requireUser(["student"]);
  const today = isoDay();
  const goal = await seatGoal();
  const [plan, todays, earned, trends, cats, assignments, sessions, activity, recent] = await Promise.all([
    activePlan(u.id),
    tasksBetween(u.id, addDays(today, -3), today),
    earnedTotal(u.id),
    skillTrends(u.id),
    categoryStats(u.id),
    studentAssignments(u.id),
    upcomingSessions(1),
    activityStreak(u.id),
    latestSubmitted(u.id, 5),
  ]);
  const todayTasks = todays.filter((t) => t.dueDate === today || t.status === "todo");
  const hrefs = await Promise.all(todayTasks.map((t) => resolveTaskHref(u.id, t)));
  const doneToday = todayTasks.filter((t) => t.status === "done").length;
  const nextMock = assignments.find((a) => a.kind === "exam_mock" && a.status !== "submitted" && a.status !== "reviewed" && !a.overdue);
  const weakest = cats.filter((c) => c.total >= 4)[0];
  const session = sessions[0];
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Tashkent" }).format(new Date()));
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <div className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] font-medium text-muted">{fmtDay(today, { weekday: "long", day: "numeric", month: "long" })}</div>
          <h1 className="mt-1 font-display text-[30px] font-extrabold leading-tight sm:text-[34px]">
            {greet}, {u.fullName.split(" ")[0]}
          </h1>
          <p className="mt-1 text-[14.5px] text-muted">
            {plan ? (
              <>
                Target <b className="text-ink">{plan.targetBand.toFixed(1)}</b>
                {u.examDate ? (
                  <>
                    {" "}· exam on <b className="text-ink">{fmtDay(u.examDate, { day: "numeric", month: "long" })}</b>
                  </>
                ) : null}
              </>
            ) : (
              "Let’s build your study plan."
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-card px-4 py-2.5 shadow-soft">
          <Flame size={20} className={activity.streak ? "text-red" : "text-muted"} />
          <div className="leading-tight">
            <div className="font-display tabular text-[18px] font-extrabold">{activity.streak} day{activity.streak === 1 ? "" : "s"}</div>
            <div className="text-[11.5px] text-muted">study streak</div>
          </div>
        </div>
      </div>

      <AssignedPanel items={assignments} compact />

      <WorldCard studentId={u.id} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Card className="rise rise-1 overflow-hidden">
          <CardHeader
            title="Today’s plan"
            subtitle={todayTasks.length ? `${doneToday} of ${todayTasks.length} done · tasks earn IELTSPoints` : "Nothing scheduled today — a perfect day for a full test."}
            action={<LinkButton href="/student/plan" variant="ghost" size="sm">Full plan <ArrowRight size={14} /></LinkButton>}
          />
          <div className="px-5 pb-2 pt-3">
            <ProgressBar value={todayTasks.length ? (doneToday / todayTasks.length) * 100 : 0} />
          </div>
          <ul className="divide-y divide-line/70 px-2 pb-2">
            {todayTasks.slice(0, 6).map((t, i) => (
              <li key={t.id}>
                <Link href={t.status === "done" ? "#" : hrefs[i]} className={cx("group flex items-center gap-3 rounded-xl px-3 py-3 transition", t.status !== "done" && "hover:bg-paper")}>
                  <span
                    className={cx(
                      "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition",
                      t.status === "done" ? "border-green bg-green text-white" : "border-line-2 group-hover:border-red",
                    )}
                  >
                    {t.status === "done" ? <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 6.5 5 9l5-6" stroke="currentColor" strokeWidth="2" fill="none" /></svg> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cx("block truncate text-[14px] font-semibold", t.status === "done" && "text-muted line-through")}>{t.title}</span>
                    <span className="block truncate text-[12.5px] text-muted">{t.reason}</span>
                  </span>
                  {t.dueDate < today && t.status === "todo" ? <Badge tone="amber">Overdue</Badge> : null}
                  <span className="hidden shrink-0 text-[12px] text-muted sm:block">{t.minutes} min</span>
                  <Badge tone={t.status === "done" ? "green" : "red"} className="shrink-0">
                    +{t.points}
                  </Badge>
                </Link>
              </li>
            ))}
            {!todayTasks.length ? (
              <li className="px-3 py-6">
                <LinkButton href="/student/tests" variant="dark">
                  Browse tests
                </LinkButton>
              </li>
            ) : null}
          </ul>
        </Card>

        <div className="grid gap-5">
          <Card className="rise rise-2 relative overflow-hidden p-5">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgb(237_21_21/0.16),transparent_70%)]" />
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[12.5px] font-semibold text-muted">Free IELTS seat</div>
                <div className="mt-1 font-display tabular text-[28px] font-extrabold leading-none">
                  <CountUp value={Math.min(earned, goal)} />
                  <span className="text-[16px] text-muted"> / {fmtPoints(goal)}</span>
                </div>
              </div>
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-red text-white">
                <Gift size={20} />
              </div>
            </div>
            <ProgressBar value={(earned / goal) * 100} className="mt-4" />
            <div className="mt-2 flex justify-between text-[12px] text-muted">
              <span>{earned >= goal ? "Unlocked — redeem it now!" : `${fmtPoints(goal - earned)} points to go`}</span>
              <Link href="/student/rewards" className="font-semibold text-ink hover:text-red">
                Rewards →
              </Link>
            </div>
          </Card>

          {nextMock ? (
            <Card className="rise rise-3 p-5">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted">
                <CalendarClock size={15} /> Next exam mock
              </div>
              <div className="mt-1.5 font-display text-[18px] font-extrabold leading-snug">{nextMock.title}</div>
              {nextMock.scheduledAt ? <Countdown to={nextMock.scheduledAt.toISOString()} className="mt-3" /> : null}
              <LinkButton href="/student/mocks" variant={nextMock.open ? "primary" : "outline"} size="sm" className="mt-4 w-full">
                {nextMock.open ? "Open exam mock" : "See details"}
              </LinkButton>
            </Card>
          ) : null}

          {session ? (
            <Card className="rise rise-4 flex items-center gap-4 p-5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-paper-2">
                <Armchair size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold">Sunday offline mock · {fmtDay(session.date, { day: "numeric", month: "short" })}</div>
                <div className="text-[12.5px] text-muted">
                  <b className={session.capacity - session.seatsTaken <= 3 ? "text-red-600" : "text-ink"}>{Math.max(0, session.capacity - session.seatsTaken)}</b> of {session.capacity} seats left
                </div>
              </div>
              <LinkButton href="/student/register" size="sm" variant="dark">
                Register
              </LinkButton>
            </Card>
          ) : null}
        </div>
      </div>

      <div className="stagger grid gap-5 md:grid-cols-3">
        {trends.map((t, i) => (
          <Link key={t.skill} href={`/student/progress#${t.skill}`} className={cx("rise group", `rise-${i + 2}`)}>
            <Card className="lift h-full p-5">
              <div className="flex items-center justify-between">
                <Badge tone={skillTone(t.skill)} className="capitalize">
                  <SkillIcon skill={t.skill} className="h-3.5 w-3.5" /> {t.skill}
                </Badge>
                <Sparkline values={t.points.map((p) => p.band)} color={SKILL_COLOR[t.skill]} />
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <div className="text-[12px] text-muted">Estimated band</div>
                  <div className="font-display tabular text-[34px] font-extrabold leading-none">{t.current !== null ? <CountUp value={t.current} decimals={1} /> : "—"}</div>
                </div>
                <div className="text-right text-[12px]">
                  {t.growth ? (
                    <span className={cx("font-display text-[16px] font-extrabold", t.growth.value > 0 ? "text-green" : t.growth.value < 0 ? "text-red-600" : "text-muted")}>
                      {t.growth.value > 0 ? "≈ +" : t.growth.value < 0 ? "≈ " : "± "}
                      {t.growth.value.toFixed(1)}
                    </span>
                  ) : (
                    <span className="text-muted">{t.points.length} test{t.points.length === 1 ? "" : "s"}</span>
                  )}
                  <div className="text-muted">{t.growth ? "growth" : "so far"}</div>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="rise">
          <CardHeader title="Recent results" action={<LinkButton href="/student/history" variant="ghost" size="sm">History <ArrowRight size={14} /></LinkButton>} />
          {recent.length ? (
            <ul className="mt-2 divide-y divide-line/70 px-2 pb-2">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/student/history/${r.id}`} className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-paper">
                    <div className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-xl", r.skill === "listening" ? "bg-blue-50 text-listening" : r.skill === "reading" ? "bg-green-50 text-reading" : "bg-[#f6dcd6] text-writing")}>
                      <SkillIcon skill={r.skill} className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-semibold">
                        {r.title} <span className="font-normal text-muted">· {scopeLabel({ skill: r.skill }, r.scope)}</span>
                      </div>
                      <div className="text-[12px] text-muted">
                        {r.status === "forfeited" ? "Left the exam — scored 0" : r.max ? `${r.raw}/${r.max} correct` : "Awaiting assessment"} · {r.submittedAt ? relTime(r.submittedAt) : ""}
                      </div>
                    </div>
                    <BandPill band={r.band} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5">
              <EmptyState title="No tests yet" body="Your results and mistakes will appear here." action={<LinkButton href="/student/tests">Take your first test</LinkButton>} />
            </div>
          )}
        </Card>

        <div className="grid gap-5">
          {weakest ? (
            <Card className="rise p-5">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted">
                <Target size={15} /> Biggest opportunity
              </div>
              <div className="mt-1.5 font-display text-[18px] font-extrabold">{weakest.label}</div>
              <p className="mt-1 text-[13px] text-muted">
                {weakest.correct}/{weakest.total} correct overall ({Math.round(weakest.accuracy * 100)}%). A 10-minute focus drill with explanations fixes the pattern fastest.
              </p>
              <LinkButton href={`/student/drills/${weakest.category}`} size="sm" className="mt-4">
                Start focus drill
              </LinkButton>
            </Card>
          ) : null}
          <Card className="rise p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-semibold">Last 12 weeks</span>
              <span className="text-[12px] text-muted">{activity.heat.filter((h) => h.value).length} active days</span>
            </div>
            <div className="overflow-x-auto thin-scroll">
              <ActivityHeatmap days={activity.heat} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/** Compact learning-world preview: where you are and what's next. The full map opens on its own page. */
async function WorldCard({ studentId }: { studentId: string }) {
  const j = await getJourney(studentId);
  const isl = j.islands[j.current];
  const next = isl.checkpoints.find((c) => c.status === "next") ?? Object.values(j.islands).flatMap((i) => i.checkpoints).find((c) => c.status === "next");
  const names = { reading: "the Reading jungle", listening: "the Listening coast", writing: "the Writing ice peaks" } as const;
  return (
    <Card className="rise rise-1 overflow-hidden">
      <div className="grid md:grid-cols-[minmax(0,1.35fr)_minmax(260px,1fr)]">
        <Link href="/student/world" className="group relative block bg-[#e2dfdb]" aria-label="Open the learning world map">
          <div className="transition duration-500 group-hover:scale-[1.015]">
            <WorldMap journey={j} studentId={studentId} compact />
          </div>
        </Link>
        <div className="flex flex-col justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-2xl bg-paper-2">
              <CharacterBadge id={j.avatar ?? DEFAULT_CHARACTER} size={56} />
            </span>
            <div>
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Learning world</div>
              <div className="font-display text-[18px] font-extrabold">You are on {names[j.current]}</div>
              <div className="text-[12.5px] text-muted">
                {isl.done}/{isl.total} tasks · {isl.mastered} mastered
              </div>
            </div>
          </div>
          {next ? (
            <div className="rounded-xl bg-paper p-3">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Next checkpoint</div>
              <div className="mt-0.5 text-[14px] font-semibold">{next.title}</div>
              <div className="text-[12px] text-muted">{next.minutes} min</div>
            </div>
          ) : (
            <p className="text-[13px] text-muted">{j.hasPlan ? "All checkpoints done. Record your IELTS result at the summit." : "Build your plan to place checkpoints on the map."}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {next ? <LinkButton href={next.href} size="sm">Start next task</LinkButton> : null}
            <LinkButton href="/student/world" variant="outline" size="sm">
              Open the map <ArrowRight size={14} />
            </LinkButton>
            {!j.avatar ? (
              <LinkButton href="/student/world/avatar" variant="ghost" size="sm">
                Choose your character
              </LinkButton>
            ) : null}
          </div>
        </div>
      </div>
    </Card>
  );
}
