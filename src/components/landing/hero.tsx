/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { fmtPoints } from "@/lib/points";
import { HeroPlay } from "./hero-play";

/**
 * The first screen. A poster-size headline with the live 3D cluster beside it, and below it a small game: three
 * True / False / Not Given questions that stamp the free-seat ticket and finally tear it off (hero-play.tsx).
 * Entrances are CSS and never hide the headline; runtime/hero.ts adds the drift with the cursor.
 */
export function Hero({ goal }: { goal: number }) {
  return (
    <section className="h-hero relative overflow-clip pt-16" data-hero>
      <div className="relative mx-auto max-w-[1700px] px-4 pb-24 pt-7 sm:px-6 lg:px-10 lg:pb-28 lg:pt-10">
        <div className="relative">
          <h1 className="h-title text-balance font-display font-extrabold uppercase">
            <span className="l-line"><span>Prepare for IELTS.</span></span>
            <span className="l-line"><span className="h-red">Win a free seat.</span></span>
          </h1>
          {/* the 3D cluster (CD, pen, headphones) where the second line leaves room; a still picture without 3D */}
          <div className="h-cluster" aria-hidden>
            <img data-float-a src="/login/01-headphones.webp" alt="" width={260} height={260} className="absolute inset-0 m-auto w-[72%]" />
            <div data-3d="hero" data-clip="false" data-fill="1" data-depth="4" className="absolute inset-0" />
          </div>
        </div>
        <div className="h-stage mt-6 grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-9 lg:mt-9 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,2fr)] lg:items-center xl:gap-x-14">
          <div className="relative z-10">
            <p className="l-rise l-rise-2 max-w-[34rem] text-pretty text-[16.5px] leading-relaxed text-white/90 lg:text-[18.5px]">
              Every test, drill and essay you finish earns IELTSPoints. Collect {fmtPoints(goal)} and Founders pays for your official IELTS exam.
            </p>
            <div className="l-rise l-rise-3 mt-6 flex flex-wrap gap-3">
              <Link href="/login?tab=register" className={buttonClass("primary", "lg", "l-cta h-12 px-6")}>
                Create free account <ArrowRight size={17} className="l-arrow" aria-hidden />
              </Link>
              <Link href="/login" className="btn inline-flex h-12 items-center justify-center rounded-lg border border-white/30 bg-void px-6 text-[15px] font-semibold text-white hover:border-white/60 hover:bg-[#232327]">
                I have an account
              </Link>
            </div>
            <p className="l-rise l-rise-4 mt-6 hidden items-center gap-2 text-[13.5px] font-medium text-white/85 lg:flex">
              <Gift size={15} aria-hidden /> Made by Founders English School, Tashkent
            </p>
          </div>
          <div className="relative isolate">
            <Dial />
            <HeroPlay goal={fmtPoints(goal)} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** A giant exam clock rising behind the game: dashed rings for the minute marks, a hand that ticks every second. */
function Dial() {
  return (
    <svg className="h-dial" viewBox="-400 -400 800 800" aria-hidden>
      <circle r="400" className="h-face" />
      <g className="h-ticks">
        <circle r="382" pathLength={60} strokeWidth="12" strokeDasharray="0.05 0.95" />
        <circle r="375" pathLength={12} strokeWidth="26" strokeDasharray="0.025 0.975" />
      </g>
      <line className="h-hand" x1="0" x2="0" y1="40" y2="-388" />
    </svg>
  );
}
