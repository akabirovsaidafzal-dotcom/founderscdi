/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import { Check, Flag, Minus, Ticket, X } from "lucide-react";
import { fmtPoints } from "@/lib/points";

type QState = "ok" | "bad" | "skip";
const QS: { n: number; text: string; state: QState; key: string; given?: string }[] = [
  { n: 1, text: "Tea was first drunk in China.", state: "ok", key: "TRUE" },
  { n: 2, text: "Monks disliked tea.", state: "bad", key: "NOT GIVEN", given: "FALSE" },
  { n: 3, text: "Tea was used as medicine.", state: "skip", key: "TRUE" },
];

/**
 * The hero's Reading test card, rendered by the server in its finished state (readable with JS off and
 * with reduced motion). runtime/hero.ts rewinds it and plays the ~12 s loop. Built in HTML: crisp, no image.
 */
export function HeroDemo({ goal }: { goal: number }) {
  const to = Math.round(goal * 0.82);
  return (
    <div className="relative" data-hero-demo data-goal={goal}>
      {/* 3D cluster (CD, pen, headphones) beside the card: an empty tracked slot, drawn by the 3D layer on capable devices */}
      <div data-3d="hero" data-clip="false" data-fill="1" data-depth="4" aria-hidden className="pointer-events-auto absolute -left-12 -top-28 z-0 hidden h-32 w-32 lg:block" />
      <div data-float-a className="pointer-events-none absolute -top-20 right-0 z-10 hidden w-24 sm:block lg:-left-10 lg:-top-24 lg:right-auto" aria-hidden>
        <img src="/login/01-headphones.webp" alt="" width={96} height={96} className="l-float w-full" style={{ ["--rot" as string]: "-10deg" }} />
      </div>
      <div data-float-b className="pointer-events-none absolute -bottom-14 -right-6 z-10 hidden w-24 sm:block" aria-hidden>
        <img src="/login/03-pen.webp" alt="" width={96} height={96} className="l-float w-full" style={{ ["--rot" as string]: "8deg", animationDelay: "-3s" }} />
      </div>

      {/* l-paper: the exam screen keeps its light look at night, like the real test */}
      <div className="l-demo relative mx-auto w-full max-w-[540px]" data-tilt>
      <div className="l-lift l-paper relative overflow-hidden rounded-3xl border border-white/10 bg-card text-ink shadow-[0_40px_120px_-40px_rgb(237_21_21/0.55),0_24px_60px_-24px_rgb(0_0_0/0.8)]">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Image src="/brand/mark-red.png" alt="" width={18} height={20} />
          <span className="text-[12.5px] font-bold tracking-wide">READING · PASSAGE 1</span>
          <Flag size={14} className="ml-auto text-red-deep" aria-label="Flagged for review" />
          <span className="tabular rounded-md bg-paper-2 px-2 py-1 text-[13px] font-bold" data-timer>
            52:07
          </span>
        </div>
        <div className="grid sm:grid-cols-2">
          <div className="border-b border-line p-4 text-[13px] leading-relaxed text-ink-2 sm:border-b-0 sm:border-r" data-source>
            <div className="font-display text-[15px] font-bold text-ink">The Story of Tea</div>
            <p className="mt-2">
              According to Chinese tradition,{" "}
              <span className="l-sent" data-sent data-on="ok" data-final="ok">
                tea was discovered in 2737 BC
              </span>{" "}
              when leaves blew into the emperor’s water.
            </p>
            <p className="mt-2">
              For centuries it was valued for its{" "}
              <span className="l-sent" data-sent data-on="skip" data-final="skip">
                healing powers
              </span>
              .
            </p>
          </div>
          <div className="space-y-2.5 p-4 text-[13px]">
            {QS.map((x) => (
              <div key={x.n} data-q data-state={x.state} data-final={x.state} className="l-q rounded-xl border px-3 py-2">
                <div className="flex items-start gap-2">
                  <span className="tabular grid h-5 w-5 shrink-0 place-items-center rounded border border-ink/20 bg-card text-[11px] font-bold">{x.n}</span>
                  <span className="font-medium">{x.text}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 pl-7 text-[11.5px] font-semibold">
                  <span data-stamp className={`l-stamp ${x.state === "ok" ? "text-ok" : x.state === "bad" ? "text-bad" : "text-ink-2"}`}>
                    {x.state === "ok" ? <Check size={12} strokeWidth={3} aria-hidden /> : x.state === "bad" ? <X size={12} strokeWidth={3} aria-hidden /> : <Minus size={12} strokeWidth={3} aria-hidden />}
                    {x.state === "ok" ? "Correct" : x.state === "bad" ? "Wrong" : "Not answered"}
                  </span>
                  {x.given ? (
                    <span className="text-ink-2">
                      · you:{" "}
                      <s className="relative inline-block no-underline">
                        {x.given}
                        <span data-strike className="l-strike" aria-hidden />
                      </s>
                    </span>
                  ) : null}
                  <span data-key className="text-ink-2">
                    · key: <b className="text-ink">{x.key}</b>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>

      {/* the free-seat goal, overlapping the exam screen on wider screens */}
      <div className="l-lift l-lift-2 l-paper relative z-20 mx-auto mt-4 flex w-full max-w-[340px] items-center gap-4 rounded-2xl border border-line bg-card p-4 text-ink shadow-pop sm:absolute sm:-bottom-12 sm:-left-6 sm:mt-0 sm:w-[350px] lg:-left-10">
        <span data-sink className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red text-white">
          <Ticket size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="whitespace-nowrap text-[12.5px] font-semibold text-ink-2">Free IELTS seat</span>
            <span className="tabular whitespace-nowrap text-[12.5px] font-bold">
              <span data-pts className="inline-block min-w-[7.5ch] text-right">{fmtPoints(to)}</span> <span className="font-medium text-ink-2">/ {fmtPoints(goal)}</span>
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-2">
            <div data-fill className="h-full w-full origin-left rounded-full bg-red" style={{ transform: `scaleX(${to / goal})` }} />
          </div>
        </div>
      </div>

      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className="l-particle z-30" aria-hidden />
      ))}
    </div>
  );
}
