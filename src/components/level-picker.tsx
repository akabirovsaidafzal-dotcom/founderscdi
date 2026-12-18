"use client";

import { Check } from "lucide-react";
import { cx } from "./ui";
import { LEVELS } from "@/lib/levels";


/**
 * Pick one or several CEFR levels, or "Mixed" (any level the topic needs).
 * Value: "mixed" or a comma list such as "B1,B2,C1". With `name`, it is also posted with a form.
 */
export function LevelPicker({ value, onChange, name, compact }: { value: string; onChange: (v: string) => void; name?: string; compact?: boolean }) {
  const mixed = value === "mixed" || !value;
  const picked = mixed ? [] : value.split(",").filter(Boolean);
  const toggle = (l: string) => {
    const next = picked.includes(l) ? picked.filter((x) => x !== l) : [...picked, l];
    onChange(next.length ? LEVELS.filter((x) => next.includes(x)).join(",") : "mixed");
  };
  const chip = (on: boolean) =>
    cx(
      "inline-flex items-center justify-center gap-1 rounded-lg border-[1.5px] font-semibold transition-[background-color,border-color,color] duration-150",
      compact ? "h-8 px-2 text-[12px]" : "h-9 px-2.5 text-[13px]",
      on ? "border-ink bg-ink text-white" : "border-line bg-card text-ink-2 hover:border-line-2",
    );
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Word levels">
      {name ? <input type="hidden" name={name} value={mixed ? "mixed" : picked.join(",")} /> : null}
      <button type="button" aria-pressed={mixed} onClick={() => onChange("mixed")} className={chip(mixed)}>
        {mixed ? <Check size={12} strokeWidth={3} className="pop-in" /> : null} Mixed
      </button>
      {LEVELS.map((l) => (
        <button key={l} type="button" aria-pressed={picked.includes(l)} onClick={() => toggle(l)} className={chip(picked.includes(l))}>
          {l}
        </button>
      ))}
    </div>
  );
}
