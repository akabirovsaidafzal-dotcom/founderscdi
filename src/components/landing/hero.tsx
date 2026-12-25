/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/ui";

/**
 * The first screen: text on top, three real objects rising from the bottom edge, the middle one largest. Photos from
 * Unsplash under the Unsplash License (free commercial use), cut out: headphones photo-1628116709703-c1c9ad550d36,
 * book photo-1721134555977-81f5aeb8fbed, pen photo-1518674660708-0e2c0473e68e. Follows day / night.
 */
const OBJECTS = [
  { name: "Listening", img: "headphones", w: 989, h: 1200, depth: 14 },
  { name: "Reading", img: "book", w: 846, h: 1045, depth: -8 },
  { name: "Writing", img: "pen", w: 421, h: 1300, depth: 20 },
];

export function Hero() {
  return (
    <section className="h-hero relative overflow-clip bg-paper pt-16 text-ink" data-hero>
      <div className="relative z-10 mx-auto max-w-[1240px] px-4 pt-9 text-center sm:px-6">
        <h1 className="h-title text-balance font-display font-extrabold">
          <span className="l-line"><span>Prepare for <span className="h-red">IELTS.</span></span></span>
        </h1>
        <p className="l-rise l-rise-2 mx-auto mt-4 max-w-[21rem] text-pretty text-[17px] leading-relaxed text-ink-2 sm:max-w-none lg:mt-5 lg:text-[19px]">
          Full tests, single parts, drills, essays and vocabulary — on the real CDI screen.
        </p>
        <Link href="/login?tab=register" className={buttonClass("primary", "lg", "l-rise l-rise-3 l-cta mt-6 h-12 px-7 text-[16px] lg:h-[52px]")}>
          Create free account <ArrowRight size={18} className="l-arrow" aria-hidden />
        </Link>
      </div>
      <div className="h-stage">
        {OBJECTS.map((o) => (
          <a key={o.name} href={`#${o.name.toLowerCase()}`} className={`h-obj h-${o.img}`} data-depth={o.depth}>
            <span className="h-up">
              <img src={`/hero/${o.img}.webp`} alt="" width={o.w} height={o.h} decoding="async" draggable={false} />
              <span className="h-name">{o.name}</span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
