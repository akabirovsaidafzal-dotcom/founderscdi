"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Check, Crown, Minus } from "lucide-react";
import { buttonClass, cx } from "@/components/ui";

export type TariffRow = [string, string, string];
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Standard vs VIP. Values come from lib/tier via the page (unchanged). VIP has a slowly turning red border
 * (CSS, transform only) and a cursor spotlight; rows rise one after another; a highlight follows the
 * hovered row across both cards (motion layoutId). Reduced motion: MotionConfig drops the movement.
 */
export function Pricing({ rows }: { rows: TariffRow[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const plans = [
    { name: "Standard", note: "Free for everyone", vip: false, col: 1 as const },
    { name: "VIP", note: "No limits", vip: true, col: 2 as const },
  ];
  return (
    <div className="mt-12 grid gap-5 md:grid-cols-2" onPointerLeave={() => setHover(null)}>
      {plans.map((p) => {
        const card = (
          <div
            className={cx("relative h-full rounded-[1.4rem] p-6 sm:p-9", p.vip ? "l-tile l-block l-block-card" : "border border-line bg-card shadow-xs")}
            onPointerMove={
              p.vip
                ? (e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
                    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
                  }
                : undefined
            }
          >
            {p.vip ? <span className="l-tile-spot" aria-hidden /> : null}
            <h3 className="flex items-center gap-2 font-display text-[28px] font-extrabold tracking-[-0.02em]">
              {p.vip ? <Crown size={20} className="text-red" aria-hidden /> : null} {p.name}
            </h3>
            <div className={cx("text-[13.5px]", p.vip ? "text-white/75" : "text-ink-2")}>{p.note}</div>
            <ul className="mt-6 space-y-1 text-[15px]">
              {rows.map((r, i) => {
                const yes = r[p.col] === "Yes" || r[p.col].startsWith("All");
                return (
                  <motion.li
                    key={r[0]}
                    data-row className="relative flex items-center justify-between gap-3 rounded-lg px-2 py-1.5"
                    onPointerEnter={() => setHover(i)}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "0px 0px -10% 0px" }}
                    transition={{ duration: 0.6, ease: EASE, delay: i * 0.06 + (p.vip ? 0.1 : 0) }}
                  >
                    {hover === i ? (
                      <motion.span
                        layoutId={`row-hl-${p.col}`}
                        className={cx("absolute inset-0 -z-0 rounded-lg", p.vip ? "bg-white/[0.08]" : "bg-paper-2")}
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                        aria-hidden
                      />
                    ) : null}
                    <span className="relative flex items-center gap-2">
                      {yes ? <Check size={15} className={p.vip ? "text-red" : "text-ok"} aria-hidden /> : <Minus size={15} className={p.vip ? "text-white/60" : "text-ink-2"} aria-hidden />}
                      {r[0]}
                    </span>
                    <b className="relative">{r[p.col]}</b>
                  </motion.li>
                );
              })}
            </ul>
            <Link href="/login?tab=register" className={buttonClass(p.vip ? "primary" : "outline", "md", "relative mt-7 w-full")}>
              {p.vip ? "Start free, upgrade any time" : "Create free account"}
            </Link>
          </div>
        );
        return p.vip ? (
          <div key={p.name} className="l-vip shadow-pop">
            {card}
          </div>
        ) : (
          <div key={p.name}>{card}</div>
        );
      })}
    </div>
  );
}
