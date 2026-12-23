import { BookA, BookOpen, Headphones, Keyboard, Library, PenLine } from "lucide-react";
import { fmtPoints } from "@/lib/points";

const SECTIONS = [
  { name: "Listening", icon: Headphones },
  { name: "Reading", icon: BookOpen },
  { name: "Writing", icon: PenLine },
  { name: "Vocabulary", icon: BookA },
  { name: "Typing", icon: Keyboard },
  { name: "Library", icon: Library },
];

/** Stats strip: four facts (numbers count up via runtime/stats.ts) and a marquee of the platform's sections. */
export function Strip({ goal }: { goal: number }) {
  const facts: { value: React.ReactNode; label: string }[] = [
    { value: <span data-ticker={60} data-suffix="+">60+</span>, label: "real IELTS tests" },
    { value: "L · R · W", label: "full sections or one part" },
    { value: "Every Sunday", label: "offline CDI mock" },
    { value: <span data-ticker={goal} data-suffix=" pts">{fmtPoints(goal)} pts</span>, label: "= a free official IELTS seat" },
  ];
  return (
    <section aria-label="Founders CDI in numbers" className="relative flow-root border-b border-line bg-card">
      {/* a red band laid across the seam between the black hero and the page */}
      <SectionMarquee />
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-y-8 px-4 pb-12 pt-12 sm:px-6 md:grid-cols-4 lg:pb-16 lg:pt-16">
        {facts.map((f, i) => (
          <div key={f.label} data-r="" style={{ ["--i" as string]: i }} className="l-fact">
            <div className="tabular whitespace-nowrap font-display text-[clamp(22px,2.9vw,38px)] font-extrabold leading-tight tracking-[-0.035em]">{f.value}</div>
            <div className="mt-1 text-[14px] text-ink-2">{f.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Infinite marquee of the platform's sections. Technique after Magic UI "marquee" (MIT): two copies of
 * one track sliding by their own width, in plain CSS (transform only); pauses on hover; still and
 * scrollable with reduced motion. The copy is hidden from assistive tech.
 */
function SectionMarquee() {
  const row = (copy: boolean) => (
    <ul className="l-marquee-track" aria-hidden={copy || undefined}>
      {SECTIONS.map((s) => (
        <li key={s.name} className="flex items-center gap-3 whitespace-nowrap font-display text-[22px] font-extrabold tracking-[-0.02em] sm:text-[28px]">
          <s.icon size={22} aria-hidden />
          {s.name}
          <span className="ml-7 h-1.5 w-1.5 rounded-full bg-white/60" aria-hidden />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="l-marquee l-band bg-red py-4 text-white sm:py-5">
      {row(false)}
      {row(true)}
    </div>
  );
}
