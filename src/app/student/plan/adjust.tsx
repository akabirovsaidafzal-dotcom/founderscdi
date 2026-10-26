"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { SlidersHorizontal } from "lucide-react";
import { cx } from "@/components/ui";
import type { Area } from "@/lib/planner";
import { adjustPlan } from "./actions";

const MINUTES = [10, 20, 40, 60] as const;
type Minutes = (typeof MINUTES)[number];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const AREAS: [Area, string][] = [
  ["reading", "Reading"],
  ["listening", "Listening"],
  ["writing", "Writing"],
  ["vocabulary", "Vocabulary"],
  ["typing", "Typing"],
];

/** A small sheet that grows out of its button (spring layout): daily time, study days and weakest area. */
export function AdjustPlan({ minutes, days, weakest }: { minutes: number; days: number[]; weakest: Area | null }) {
  const [open, setOpen] = useState(false);
  const [m, setM] = useState<Minutes>((MINUTES as readonly number[]).includes(minutes) ? (minutes as Minutes) : 20);
  const [d, setD] = useState<number[]>(days.length ? days : [1, 2, 3, 4, 5, 6]);
  const [w, setW] = useState<Area | null>(weakest);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <motion.div layout transition={{ type: "spring", stiffness: 320, damping: 30 }} className={cx("overflow-hidden rounded-2xl border border-line bg-card", open && "p-4")}>
      {!open ? (
        <motion.button layout="position" type="button" onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-2 px-4 text-[14px] font-semibold">
          <SlidersHorizontal size={16} /> Adjust my plan
        </motion.button>
      ) : null}
      {msg && !open ? <p className="px-4 pb-3 text-[13px] text-muted" role="status">{msg}</p> : null}
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="text-[13px] font-semibold">Minutes a day</div>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Minutes a day">
              {MINUTES.map((x) => (
                <Chip key={x} on={m === x} onClick={() => setM(x)} role="radio">
                  {x} min
                </Chip>
              ))}
            </div>
            <div className="mt-4 text-[13px] font-semibold">Study days</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {DAYS.map((x, i) => (
                <Chip key={x} on={d.includes(i)} onClick={() => setD(d.includes(i) ? d.filter((y) => y !== i) : [...d, i].sort())} role="checkbox">
                  {x}
                </Chip>
              ))}
            </div>
            <div className="mt-4 text-[13px] font-semibold">Give extra time to</div>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Weakest area">
              {AREAS.map(([k, l]) => (
                <Chip key={k} on={w === k} onClick={() => setW(w === k ? null : k)} role="radio">
                  {l}
                </Chip>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={pending || !d.length}
                onClick={() =>
                  start(async () => {
                    const r = await adjustPlan({ dailyMinutes: m, days: d, weakest: w });
                    setMsg(r.ok ? "Done: the rest of your plan now matches. Finished work is kept." : r.error);
                    if (r.ok) setOpen(false);
                  })
                }
                className="flex min-h-11 items-center rounded-xl bg-ink px-4 text-[14px] font-semibold text-white disabled:opacity-60"
              >
                {pending ? "Updating…" : "Update my plan"}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-xl px-4 text-[14px] font-semibold text-muted hover:text-ink">
                Cancel
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

function Chip({ on, onClick, role, children }: { on: boolean; onClick: () => void; role: "radio" | "checkbox"; children: React.ReactNode }) {
  return (
    <button type="button" role={role} aria-checked={on} onClick={onClick} className={cx("min-h-11 rounded-xl border px-3.5 text-[13.5px] font-semibold transition", on ? "border-ink bg-ink text-white" : "border-line bg-card hover:border-line-2")}>
      {children}
    </button>
  );
}
