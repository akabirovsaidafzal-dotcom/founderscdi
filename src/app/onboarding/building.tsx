"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";

/*
 * Shown while the plan is generated: the guide stacks one brick per half band, from 4.0 up to the
 * student's target, then a crane lowers the target plaque on top. Timing matches the wizard's
 * minimum wait (~4.6 s).
 */
export function BuildingBand({ target, days, minutes }: { target: number; days: number; minutes: number }) {
  const bricks = Math.max(1, Math.round((target - 4) * 2));
  const step = Math.min(0.42, 2.4 / bricks);
  const stacked = 0.5 + bricks * step;
  const H = 18;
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

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-paper px-4 text-ink"
    >
      <div className="w-full max-w-[420px]">
        <div className="relative mx-auto h-[300px] w-[300px]">
          {/* crane */}
          <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full text-ink" aria-hidden>
            <path d="M246 288 V36 H118" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="M246 36 L270 60 M246 64 L222 36" fill="none" stroke="currentColor" strokeWidth="2" opacity=".35" />
            <path d="M230 288 h32" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
            <path d="M20 289 H280" stroke="var(--line-2)" strokeWidth="2" />
          </svg>
          {/* hook + plaque, clipped under the jib so the rope always reaches it */}
          <div className="absolute inset-x-0 bottom-0 top-[36px] overflow-hidden">
            <motion.div
              className="absolute left-[150px] top-0 flex w-[96px] -translate-x-1/2 flex-col items-center"
              initial={{ y: -110 }}
              animate={{ y: 150 - bricks * H }}
              transition={{ duration: 1.1, delay: stacked, ease: [0.3, 0.7, 0.4, 1] }}
            >
              <span className="-mt-[240px] block h-[300px] w-[2px] bg-ink/50" />
              <div className="tabular rounded-xl bg-red px-3 py-2 text-center font-display text-[24px] font-extrabold leading-none text-[var(--card)] shadow-pop">
                {target.toFixed(1)}
              </div>
            </motion.div>
          </div>
          {/* the tower */}
          <div className="absolute bottom-[12px] left-[150px] flex w-[96px] -translate-x-1/2 flex-col-reverse">
            {Array.from({ length: bricks }, (_, i) => {
              const band = 4 + (i + 1) * 0.5;
              return (
                <motion.div
                  key={i}
                  initial={{ y: -220, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 22, delay: 0.5 + i * step }}
                  className="relative mb-[2px] flex items-center justify-end rounded-[5px] pr-2 text-[10px] font-bold text-[var(--card)]"
                  style={{ height: H - 2, background: i % 2 ? "var(--ink-soft)" : "var(--ink)" }}
                >
                  {Number.isInteger(band) ? <span className="tabular">{band.toFixed(1)}</span> : null}
                </motion.div>
              );
            })}
          </div>
          {/* the builder */}
          <motion.img
            src="/world/guide.webp"
            alt=""
            width={538}
            height={720}
            className="absolute bottom-[12px] left-[22px] h-[112px] w-auto origin-bottom"
            animate={{ rotate: [-3, 3, -3], y: [0, -3, 0] }}
            transition={{ duration: 0.5, repeat: Infinity }}
          />
        </div>

        <h2 className="mt-6 text-center font-display text-[24px] font-extrabold tracking-[-0.02em]">Building your band {target.toFixed(1)}</h2>
        <ul className="mx-auto mt-5 max-w-[320px] space-y-2.5 text-[14px]">
          {lines.map((l, i) => (
            <li key={l} className={i <= done ? "flex items-center gap-2.5 text-ink transition-colors" : "flex items-center gap-2.5 text-muted/60 transition-colors"}>
              <span className={i < done ? "grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ok text-[var(--card)]" : "grid h-5 w-5 shrink-0 place-items-center rounded-full border border-line-2"}>
                {i < done ? <Check size={12} strokeWidth={3} /> : i === done ? <span className="h-2 w-2 animate-pulse rounded-full bg-red" /> : null}
              </span>
              {l}
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}
