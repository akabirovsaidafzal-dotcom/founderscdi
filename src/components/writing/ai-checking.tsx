"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";

const CRITERIA = (task: 1 | 2) => [
  { id: "ta", label: task === 1 ? "Task Achievement" : "Task Response", what: task === 1 ? "overview, key features, data" : "position, ideas, support" },
  { id: "cc", label: "Coherence & Cohesion", what: "paragraphs, linking, progression" },
  { id: "lr", label: "Lexical Resource", what: "range, collocation, spelling" },
  { id: "gra", label: "Grammatical Range & Accuracy", what: "structures, errors, punctuation" },
];

/*
 * Shown while the AI marks an essay (usually 15–30 s). The essay is read sentence by sentence
 * (the current one is marked, read ones are underlined) while the four official criteria are
 * checked one after another. Purely visual: it runs until the parent unmounts it.
 */
export function AiChecking({ essay, task = 2, open }: { essay?: string; task?: 1 | 2; open: boolean }) {
  const sentences = useMemo(() => (essay ?? "").match(/[^.!?\n]+[.!?]*\s*/g)?.filter((s) => s.trim()) ?? [], [essay]);
  const [i, setI] = useState(0);
  const [crit, setCrit] = useState(0);
  useEffect(() => {
    if (!open) return;
    const a = setInterval(() => setI((x) => x + 1), 650);
    const b = setInterval(() => setCrit((x) => Math.min(3, x + 1)), 4500);
    return () => {
      clearInterval(a);
      clearInterval(b);
      setI(0);
      setCrit(0);
    };
  }, [open]);
  const cur = sentences.length ? i % (sentences.length + 3) : -1;
  const list = CRITERIA(task);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 grid place-items-center bg-[rgb(31_32_35/0.45)] p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[620px] overflow-hidden rounded-3xl border border-line bg-card text-ink shadow-pop"
          >
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <span className="relative grid h-9 w-9 place-items-center rounded-full bg-red text-[#fff]">
                <span className="absolute inset-0 animate-ping rounded-full bg-red/30" />
                <span className="relative font-display text-[13px] font-extrabold">AI</span>
              </span>
              <div className="min-w-0">
                <div className="font-display text-[17px] font-extrabold">The AI examiner is reading your essay</div>
                <div className="text-[12.5px] text-muted">Marked with the official IELTS band descriptors · usually 15–30 seconds</div>
              </div>
            </div>

            {sentences.length ? (
              <div className="relative max-h-[190px] overflow-hidden border-b border-line bg-paper px-5 py-4 text-[13.5px] leading-[1.75] text-ink-2">
                {sentences.slice(0, 40).map((s, k) => (
                  <span
                    key={k}
                    className="rounded-[3px] transition-[background-color,text-decoration-color] duration-300"
                    style={{
                      background: k === cur ? "var(--skip-bg)" : "transparent",
                      textDecoration: "underline",
                      textDecorationThickness: "1.5px",
                      textUnderlineOffset: "3px",
                      textDecorationColor: k < cur ? "var(--ok-line)" : "transparent",
                    }}
                  >
                    {s}
                  </span>
                ))}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-paper to-transparent" />
              </div>
            ) : null}

            <ul className="space-y-3 px-5 py-5">
              {list.map((c, k) => {
                const done = k < crit;
                const active = k === crit;
                return (
                  <li key={c.id} className="flex items-center gap-3">
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors duration-300 ${done ? "bg-ok text-[#fff]" : active ? "bg-ink text-white" : "border border-line-2"}`}>
                      {done ? <Check size={13} strokeWidth={3} className="pop-in" /> : active ? <span className="h-2 w-2 animate-pulse rounded-full bg-current" /> : null}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`text-[14px] font-semibold ${done || active ? "text-ink" : "text-muted"}`}>{c.label}</span>
                        <span className="hidden text-[12px] text-muted sm:inline">{c.what}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2">
                        {done ? (
                          <div className="h-full w-full rounded-full bg-ok" />
                        ) : active ? (
                          <div className="ai-check-bar h-full w-1/3 rounded-full bg-ink" />
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-line px-5 py-3 text-[12px] text-muted">The score is an estimate, not an official IELTS result. Keep this page open.</div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
