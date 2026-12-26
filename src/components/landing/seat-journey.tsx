import { Ticket } from "lucide-react";
import { fmtPoints } from "@/lib/points";
import { Frame, today } from "./frame";

export type SeatStep = { n: string; title: string; body: string };

/**
 * "The free seat" in three steps. Desktop: the section pins and the scroll draws a red path through
 * 01 → 02 → 03, each step lights up in turn, the ticket fills and lands a "Booked" stamp.
 * Mobile / reduced motion: no pin, steps simply fade up one after another. Server HTML is the finished state;
 * the motion lives in runtime/seat.ts.
 */
export function SeatJourney({ steps, goal, children }: { steps: SeatStep[]; goal: number; children: React.ReactNode }) {
  return (
    <div data-seat data-goal={goal} className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:flex lg:min-h-[calc(100svh-64px)] lg:flex-col lg:justify-center lg:py-12">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        {children}
        {/* the seat pass in 3D; the counter on it is the HTML ticket below (same numbers) */}
        <Frame kind="ticket" tab="FREE SEAT · PASS" meta={[["●", "ADMIT ONE"], ["DATE", today()]]} fill={1.5} className="mx-auto aspect-[2/1] w-full max-w-[540px]" note={<><span data-ticket-mirror>{fmtPoints(goal)}</span> / {fmtPoints(goal)}</>} />
      </div>
      <div className="relative mt-16 lg:mt-20">
        {/* the path the scroll draws through the three steps (desktop) */}
        <svg className="pointer-events-none absolute inset-x-0 -top-[66px] hidden h-[60px] w-full lg:block" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden>
          <path d="M40 40 C 200 -10, 260 70, 400 30 S 640 -6, 720 34 S 900 60, 980 18" fill="none" stroke="var(--line-2)" strokeWidth="2" strokeDasharray="4 8" />
          <path data-path d="M40 40 C 200 -10, 260 70, 400 30 S 640 -6, 720 34 S 900 60, 980 18" fill="none" stroke="#ed1515" strokeWidth="3" strokeLinecap="round" pathLength={1000} strokeDasharray="1000 1000" strokeDashoffset="0" />
        </svg>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} data-step data-active="" className="l-step relative rounded-2xl border border-line bg-card p-6 shadow-xs">
              <div className="l-step-n tabular inline-grid h-9 min-w-9 place-items-center rounded-lg bg-paper-2 px-2 font-display text-[13px] font-extrabold tracking-[0.1em] text-ink transition-colors duration-300">{s.n}</div>
              <div className="mt-3 font-display text-[20px] font-extrabold">{s.title}</div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{s.body}</p>
            </li>
          ))}
        </ol>

        {/* the ticket that fills as you scroll */}
        <div data-ticket className="relative mx-auto mt-6 flex max-w-[640px] items-stretch overflow-hidden rounded-2xl l-block l-block-card shadow-pop ring-1 ring-white/10">
          <div className="flex min-w-0 flex-1 items-center gap-3 p-4 sm:gap-4 sm:p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red">
              <Ticket size={20} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-x-3 gap-y-1 sm:flex-row sm:items-baseline sm:justify-between">
                <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75 sm:text-[12px] sm:tracking-[0.14em]">Free IELTS seat</span>
                <span className="tabular whitespace-nowrap text-[12px] font-bold sm:text-[13px]">
                  <span data-ticket-pts className="inline-block min-w-[7.5ch] sm:text-right">{fmtPoints(goal)}</span> <span className="font-medium text-white/70">/ {fmtPoints(goal)}</span>
                </span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/15">
                <div data-ticket-fill className="h-full w-full origin-left rounded-full bg-red" />
              </div>
            </div>
          </div>
          <div className="relative grid w-[98px] shrink-0 sm:w-[120px] place-items-center border-l-2 border-dashed border-white/20">
            <span className="absolute -left-[9px] -top-[9px] h-4 w-4 rounded-full bg-paper" aria-hidden />
            <span className="absolute -bottom-[9px] -left-[9px] h-4 w-4 rounded-full bg-paper" aria-hidden />
            <span data-booked className="l-stamp-booked rounded-md border-2 border-red px-2 py-0.5 font-display text-[15px] font-extrabold uppercase sm:text-[19px] tracking-[0.1em] text-red">
              Booked
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
