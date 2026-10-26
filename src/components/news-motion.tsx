"use client";

import { motion, useReducedMotion } from "motion/react";
import { cx } from "./ui";

/*
 * The entrance animations of foundersenglishschool.uz/news, rebuilt with motion:
 *  - headline: each letter rises out of a mask from 125% with an 8° tilt (origin bottom-left), staggered;
 *  - the highlighted word gets a red bar that sweeps in from the left behind white letters;
 *  - text lines slide up out of a mask from 110%;
 *  - cards rise 48 px and fade in, one after another, when they scroll into view.
 */
const EASE = [0.22, 1, 0.36, 1] as const;

export function SplitTitle({ text, highlight, className, as: Tag = "h1" }: { text: string; highlight?: string; className?: string; as?: "h1" | "h2" }) {
  const reduce = useReducedMotion();
  let n = 0;
  const words = text.split(" ");
  return (
    <Tag className={className} aria-label={text}>
      <span className="block overflow-hidden pb-[0.2em] -mb-[0.2em]" aria-hidden>
        {words.map((w, wi) => {
          const hl = highlight && w === highlight;
          const chars = w.split("").map((ch) => {
            const i = n++;
            return (
              <motion.span
                key={i}
                className="inline-block"
                style={{ transformOrigin: "0% 100%" }}
                initial={reduce ? false : { y: "125%", rotate: 8 }}
                animate={{ y: "0%", rotate: 0 }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.05 + i * 0.028 }}
              >
                {ch}
              </motion.span>
            );
          });
          return (
            <span key={wi}>
              {hl ? (
                <span className="relative inline-block whitespace-nowrap px-[0.14em] -mx-[0.04em]">
                  <motion.span
                    aria-hidden
                    className="absolute inset-x-0 -bottom-[0.12em] top-[0.1em] origin-left bg-red"
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.8, ease: EASE, delay: 0.35 + wi * 0.05 }}
                  />
                  <span className="relative text-[#fff]">{chars}</span>
                </span>
              ) : (
                <span className="inline-block whitespace-nowrap">{chars}</span>
              )}
              {wi < words.length - 1 ? " " : null}
            </span>
          );
        })}
      </span>
    </Tag>
  );
}

/** Lines of text slide up out of a mask. Pass the lines yourself (keeps the wording under your control). */
export function LineReveal({ lines, className, delay = 0.25 }: { lines: string[]; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <p className={className}>
      {lines.map((l, i) => (
        <span key={i} className="block overflow-hidden">
          <motion.span className="block" initial={reduce ? false : { y: "110%" }} animate={{ y: "0%" }} transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.08 }}>
            {l}
          </motion.span>
        </span>
      ))}
    </p>
  );
}

/** A list item that rises 48 px and fades in once it scrolls into view. */
export function RiseIn({ index = 0, children, className }: { index?: number; children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.li
      className={cx("flex", className)}
      initial={reduce ? false : { opacity: 0, y: 48 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay: (index % 3) * 0.08 }}
    >
      {children}
    </motion.li>
  );
}

/** Fade-and-rise for blocks such as an article cover or body. */
export function Rise({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 48 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay }}>
      {children}
    </motion.div>
  );
}
