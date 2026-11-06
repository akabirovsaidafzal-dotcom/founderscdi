"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Clock3, X } from "lucide-react";

/** Shown on the sign-in page after a session ended for inactivity or reached its time limit. */
export function ExpiredNotice() {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    // drop ?expired=1 so a refresh doesn't show it again
    const url = new URL(window.location.href);
    if (url.searchParams.has("expired")) {
      url.searchParams.delete("expired");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, []);
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="status"
          className="fixed inset-x-0 top-4 z-[80] mx-auto flex w-[min(92vw,440px)] items-center gap-3 rounded-2xl border border-line bg-paper px-4 py-3 text-[13.5px] text-ink shadow-[0_18px_40px_-18px_rgb(31_32_35/0.45)]"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-red/10 text-red">
            <Clock3 size={16} />
          </span>
          <span className="flex-1 leading-snug">For your security you were signed out. Please sign in again to continue.</span>
          <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-paper-2 hover:text-ink" aria-label="Dismiss">
            <X size={15} />
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
