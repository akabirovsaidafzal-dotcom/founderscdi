"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cx } from "@/components/ui";

type Book = { key: string; label: string; count: number; panel: ReactNode };

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Book switcher for the Cambridge page. Every book is rendered on the server; switching is instant on the
 * client: the active pill slides between tabs, the old book slides out and the new one slides in from the side
 * you moved towards, and its test cards rise in one after another. The URL keeps ?book= for sharing / reloads.
 */
export function CambridgeBooks({ books, initial }: { books: Book[]; initial: string }) {
  const [active, setActive] = useState(initial);
  const [dir, setDir] = useState(0); // +1 = moving to a later book, -1 = earlier: the panel slides that way
  const idx = books.findIndex((b) => b.key === active);
  const current = books[idx] ?? books[0];

  const select = (key: string) => {
    if (key === active) return;
    setDir(books.findIndex((b) => b.key === key) > idx ? 1 : -1);
    setActive(key);
    const url = new URL(window.location.href);
    url.searchParams.set("book", key);
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  };

  return (
    <div>
      <div role="tablist" aria-label="Cambridge books" className="mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-card p-1 shadow-xs thin-scroll">
        {books.map((b) => {
          const on = b.key === current.key;
          return (
            <button
              key={b.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => select(b.key)}
              className={cx(
                "relative flex h-8 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[13.5px] font-semibold transition-colors duration-300",
                on ? "text-white" : "text-muted hover:bg-paper-2 hover:text-ink",
              )}
            >
              {on ? <motion.span layoutId="cambridge-book-pill" className="absolute inset-0 rounded-lg bg-ink" transition={{ type: "spring", stiffness: 480, damping: 38 }} /> : null}
              <span className="relative">{b.label}</span>
              <span className={cx("tabular relative text-[11.5px] transition-colors duration-300", on ? "text-white/60" : "text-muted")}>{b.count}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div
          key={current.key}
          role="tabpanel"
          custom={dir}
          variants={{
            enter: (d: number) => ({ opacity: 0, x: d * 28 }),
            center: { opacity: 1, x: 0 },
            exit: (d: number) => ({ opacity: 0, x: d * -20 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.32, ease: EASE }}
        >
          {current.panel}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
