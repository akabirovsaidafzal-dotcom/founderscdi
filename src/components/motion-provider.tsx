"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** One motion language for the whole site: long-tail ease-out, and the OS "reduce motion" setting is honoured
 *  (transform animations are skipped, opacity still fades). */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </MotionConfig>
  );
}
