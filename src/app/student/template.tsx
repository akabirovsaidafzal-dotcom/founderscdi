"use client";

import { motion } from "motion/react";

/** Re-mounts on every navigation inside this area: a quick, springy page entrance. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 26, mass: 0.8 }}
    >
      {children}
    </motion.div>
  );
}
