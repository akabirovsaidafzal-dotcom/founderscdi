/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { HeroPen } from "./hero-pen";

const BOOK = { w: 757, h: 985 };

/**
 * The first screen: text on top, three real objects rising from the bottom edge. They come up as one, fan out from
 * behind the red book, then the pen underlines "IELTS." and lands on the notebook (hero-pen.tsx). Photos: Unsplash
 * License (free commercial use), cut out: headphones photo-1628116709703-c1c9ad550d36, books photo-1721134555977-81f5aeb8fbed
 * (the notebook is the same photo in black), pen photo-1518674660708-0e2c0473e68e.
 */
export function Hero() {
  return (
    <section className="h-hero relative overflow-clip bg-paper pt-16 text-ink" data-hero>
      <div className="relative z-10 mx-auto max-w-[1240px] px-4 pt-9 text-center sm:px-6">
        <h1 className="h-title text-balance font-display font-extrabold">
          <span className="h-line1">
            Prepare for{" "}
            <span className="h-red relative inline-block">
              IELTS.
              <svg className="h-ink" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden>
                <path data-ink d="M4 13 C 52 4, 98 17, 150 9 S 246 5, 296 11" pathLength={1} />
              </svg>
            </span>
          </span>
        </h1>
        <p className="l-rise l-rise-2 mx-auto mt-6 max-w-[21rem] text-pretty text-[17px] leading-relaxed text-ink-2 sm:max-w-none lg:mt-7 lg:text-[19px]">
          Full tests, single parts, drills, essays and vocabulary — on the real CDI screen.
        </p>
        <Link href="/login?tab=register" className={buttonClass("primary", "lg", "l-rise l-rise-3 l-cta mt-5 h-12 px-7 text-[16px] lg:h-[52px]")}>
          Create free account <ArrowRight size={18} className="l-arrow" aria-hidden />
        </Link>
      </div>
      <div className="h-stage">
        <a href="#listening" className="h-obj h-headphones" data-depth="14">
          <span className="h-in"><img src="/hero/headphones.webp" alt="" width={989} height={1200} decoding="async" draggable={false} /></span>
          <span className="h-name">Listening</span>
        </a>
        <a href="#writing" className="h-obj h-notebook" data-depth="12">
          <span className="h-in"><img src="/hero/notebook.webp" alt="" width={BOOK.w} height={BOOK.h} decoding="async" draggable={false} /></span>
          <span className="h-name">Writing</span>
        </a>
        <a href="#reading" className="h-obj h-book" data-depth="-8">
          <span className="h-in"><img src="/hero/book.webp" alt="" width={BOOK.w} height={BOOK.h} decoding="async" draggable={false} /></span>
          <span className="h-name">Reading</span>
        </a>
        <span className="h-obj h-pen" data-depth="24" aria-hidden>
          <HeroPen />
        </span>
      </div>
    </section>
  );
}
