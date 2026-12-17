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
    <section aria-label="Founders CDI in numbers" className="border-y border-line bg-card">
      <div className="mx-auto grid max-w-[1180px] grid-cols-2 gap-y-6 px-4 pb-4 pt-8 sm:px-6 md:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="px-2">
            <div className="tabular whitespace-nowrap font-display text-[22px] font-extrabold tracking-[-0.02em] sm:text-[26px]">{f.value}</div>
            <div className="text-[13.5px] text-ink-2">{f.label}</div>
          </div>
        ))}
      </div>
      <SectionMarquee />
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
        <li key={s.name} className="flex items-center gap-3 whitespace-nowrap font-display text-[22px] font-extrabold tracking-[-0.02em] text-ink sm:text-[28px]">
          <s.icon size={22} className="text-red" aria-hidden />
          {s.name}
          <span className="ml-7 h-1.5 w-1.5 rounded-full bg-ink/25" aria-hidden />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="l-marquee border-t border-line py-5">
      {row(false)}
      {row(true)}
    </div>
  );
}
