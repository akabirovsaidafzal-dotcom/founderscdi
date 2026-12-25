import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { HeroLaptop } from "./hero-laptop";

/**
 * The first screen, follows the theme. One centred column at every size: headline, sentence, button, then (set apart by a
 * hairline) the section list and the laptop on a desk in a room, which the visitor walks into through a doorway.
 */
export function Hero() {
  return (
    <section className="h-hero relative overflow-clip bg-card pt-16 text-ink">
      <div className="h-top relative z-10 mx-auto max-w-[1240px] px-4 sm:px-6">
        <h1 className="h-title font-display font-extrabold">
          <span className="h-line1">
            Prepare for{" "}
            <span className="h-ielts relative inline-block">
              IELTS.
              <svg className="h-ink" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden>
                <path d="M4 13 C 52 4, 98 17, 150 9 S 246 5, 296 11" pathLength={1} />
              </svg>
            </span>
          </span>
        </h1>
        <div className="h-side">
          <p className="l-rise l-rise-2 h-lead">Full tests, single parts, drills, essays and vocabulary — on the real CDI screen.</p>
          <Link href="/login?tab=register" className={buttonClass("primary", "lg", "l-rise l-rise-3 l-cta h-12 px-6 text-[16px]")}>
            Create free account <ArrowRight size={18} className="l-arrow" aria-hidden />
          </Link>
        </div>
      </div>
      <HeroLaptop />
      <span className="r-door" aria-hidden><i /><i /><i /></span>
    </section>
  );
}
