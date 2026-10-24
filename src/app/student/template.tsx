"use client";

import { motion } from "motion/react";

/** Re-mounts on every navigation inside this area: a quick fade (no transform, so sticky and fixed children stay put). */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
