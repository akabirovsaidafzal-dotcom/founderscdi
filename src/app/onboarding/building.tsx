"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";

/*
 * Shown while the plan is generated (~4.6 s):
 *  1. a band gauge sweeps from 4.0 up to the target while the number rolls up with it;
 *  2. the plan's weeks fill in, one study day at a time, weekly test days in red;
 *  3. a checklist names each step as it finishes.
 */
export function BuildingBand({ target, days, minutes }: { target: number; days: number; minutes: number }) {
  const band = useMotionValue(4);
  const label = useTransform(band, (v) => (Math.floor(v * 2) / 2).toFixed(1));
  const R = 84;
  const C = 2 * Math.PI * R * 0.75; // a 270° arc
  const dash = useTransform(band, (v) => C * (1 - v / 9));
  useEffect(() => {
    const c = animate(band, target, { duration: 2.4, delay: 0.35, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [band, target]);

  const lines = [
    "Reading your answers",
    `Measuring the gap to ${target.toFixed(1)}`,
    "Weighting Listening, Reading and Writing",
    `Fitting ${minutes} min into ${days} day${days === 1 ? "" : "s"} a week`,
    "Adding drills for your weak question types",
  ];
  const [done, setDone] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDone((d) => Math.min(lines.length, d + 1)), 850);
    return () => clearInterval(t);
  }, [lines.length]);

  const weeks = 8;
  const rows = Math.max(1, Math.min(7, days));

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-paper px-4 py-8 text-ink"
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[400px]"
      >
        {/* gauge */}
        <div className="relative mx-auto h-[210px] w-[210px]">
          <svg viewBox="0 0 210 210" className="h-full w-full rotate-[135deg]" aria-hidden>
            <circle cx="105" cy="105" r={R} fill="none" stroke="var(--paper-2)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${C} 999`} />
            <motion.circle cx="105" cy="105" r={R} fill="none" stroke="var(--red)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${C} 999`} style={{ strokeDashoffset: dash }} />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div className="text-center">
              <motion.div className="tabular font-display text-[54px] font-extrabold leading-none tracking-[-0.03em]">{label}</motion.div>
              <div className="mt-1 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-muted">Target band</div>
            </div>
          </div>
          <span className="tabular absolute bottom-[14px] left-[38px] text-[11px] font-semibold text-muted">0</span>
          <span className="tabular absolute bottom-[14px] right-[38px] text-[11px] font-semibold text-muted">9</span>
        </div>

        {/* the plan's calendar filling in */}
        <div className="mx-auto mt-5 w-fit rounded-2xl border border-line bg-card p-3 shadow-xs">
          <div className="grid gap-[5px]" style={{ gridTemplateColumns: `repeat(${weeks}, 18px)` }}>
            {Array.from({ length: rows * weeks }, (_, k) => {
              const w = k % weeks;
              const d = Math.floor(k / weeks);
              const test = d === rows - 1;
              return (
                <motion.span
                  key={k}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: test ? 1 : 0.2 + ((w * 3 + d * 5) % 7) / 11, scale: 1 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 1.1 + (w + d) * 0.09 }}
                  className="h-[18px] w-[18px] rounded-[5px]"
                  style={{ background: test ? "var(--red)" : "var(--ink)" }}
                />
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-[10.5px] font-semibold text-muted">
            <span>Week 1</span>
            <span>Week {weeks}</span>
          </div>
        </div>

        <h2 className="mt-6 text-center font-display text-[22px] font-extrabold tracking-[-0.02em]">Building your plan</h2>
        <ul className="mx-auto mt-4 max-w-[320px] space-y-2.5 text-[14px]">
          {lines.map((l, i) => (
            <li key={l} className={`flex items-center gap-2.5 transition-colors duration-300 ${i <= done ? "text-ink" : "text-muted/60"}`}>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full transition-colors duration-300 ${i < done ? "bg-ok text-[#fff]" : "border border-line-2"}`}>
                {i < done ? (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 28 }}>
                    <Check size={12} strokeWidth={3} />
                  </motion.span>
                ) : i === done ? (
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red" />
                ) : null}
              </span>
              {l}
            </li>
          ))}
        </ul>
      </motion.div>
    </motion.div>
  );
}
