/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/ui";

/** Each section as one object, its name and one drawn line: a sound wave, a highlighted sentence, handwriting. */
const SECTIONS = [
  { name: "Listening", kind: "cd", fill: 0.8, line: "M2 14h10l5-9 7 18 7-22 8 26 7-20 6 12 5-5h12l6-8 7 16 7-19 7 17 6-9 5 3h11" },
  { name: "Reading", kind: "book", fill: 0.74, line: "M2 6h114M2 14h114M2 22h70" },
  { name: "Writing", kind: "pen", fill: 0.76, line: "M2 18c7-14 13-14 11-3s6 7 11-3 9-6 7 1 7 6 12-3 9-5 7 2 8 5 13-3 8-4 7 2 8 4 13-3 9-4 9 1 6 3 11 0" },
];

/** The first screen: headline, one sentence, one button, three sections. Follows day / night like the rest of the site. */
export function Hero() {
  return (
    <section className="h-hero relative overflow-clip bg-paper pt-16 text-ink">
      <div className="mx-auto flex max-w-[1240px] flex-col px-4 pb-20 pt-9 sm:px-6 lg:pb-24">
        <h1 className="h-title text-balance font-display font-extrabold">
          <span className="l-line"><span>Prepare for <span className="h-red">IELTS.</span></span></span>
        </h1>
        <div className="mt-5 flex flex-col items-start gap-6 lg:mt-7 lg:flex-row lg:items-center lg:justify-between">
          <p className="l-rise l-rise-2 max-w-[30rem] text-pretty text-[17px] leading-relaxed text-ink-2 lg:text-[19px]">
            Full tests, single parts, drills, essays and vocabulary — on the real CDI screen.
          </p>
          <Link href="/login?tab=register" className={buttonClass("primary", "lg", "l-rise l-rise-3 l-cta h-12 shrink-0 px-6 lg:h-14 lg:px-8 lg:text-[17px]")}>
            Create free account <ArrowRight size={18} className="l-arrow" aria-hidden />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-3 gap-3 sm:gap-5 lg:mt-7 lg:gap-6">
          {SECTIONS.map((s, i) => (
            <li key={s.name} className="h-item" style={{ ["--i" as string]: i }}>
              <a href={`#${s.name.toLowerCase()}`} className="block">
                <span className="h-object" data-kind={s.kind} aria-hidden>
                  <img src={`/media/3d/${s.kind}.webp`} alt="" width={640} height={640} decoding="async" className="l-poster" />
                  <span data-3d={s.kind} data-clip="false" data-fill={s.fill} data-depth="4" className="absolute inset-0" />
                </span>
                <svg className="h-line" viewBox="0 0 118 28" preserveAspectRatio="xMinYMid meet" aria-hidden><path d={s.line} pathLength={1} /></svg>
                <span className="mt-2 block font-display text-[clamp(16px,4.6vw,20px)] font-extrabold tracking-[-0.03em] lg:mt-3 lg:text-[30px]">{s.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
