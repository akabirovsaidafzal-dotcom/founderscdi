import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { HeroLaptop } from "./hero-laptop";

/** The first screen, red on white by day and on near-black at night: text on top, the section list, and a laptop that shows each section. */
export function Hero() {
  return (
    <section className="h-hero relative overflow-clip bg-card pt-16 text-ink">
      <div className="relative z-10 mx-auto max-w-[1240px] px-4 pt-9 text-center sm:px-6 lg:pt-5">
        <h1 className="h-title text-balance font-display font-extrabold">
          <span className="h-line1">
            Prepare for{" "}
            <span className="relative inline-block">
              IELTS.
              <svg className="h-ink" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden>
                <path d="M4 13 C 52 4, 98 17, 150 9 S 246 5, 296 11" pathLength={1} />
              </svg>
            </span>
          </span>
        </h1>
        <p className="l-rise l-rise-2 mx-auto mt-6 max-w-[21rem] lg:mt-5 text-pretty text-[17px] leading-relaxed text-ink-2 sm:max-w-none lg:text-[19px]">
          Full tests, single parts, drills, essays and vocabulary — on the real CDI screen.
        </p>
      </div>
      <HeroLaptop>
        <Link href="/login?tab=register" className={buttonClass("primary", "lg", "l-rise l-rise-3 l-cta h-12 px-7 text-[16px] lg:h-[48px]")}>
          Create free account <ArrowRight size={18} className="l-arrow" aria-hidden />
        </Link>
      </HeroLaptop>
    </section>
  );
}
