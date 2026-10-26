"use client";

import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cx } from "@/components/ui";

export type ReviewComment = { quote: string; comment: string; suggestion?: string; criterion?: "ta" | "cc" | "lr" | "gra" };

const CRIT = (task: 1 | 2) =>
  ({
    ta: { label: task === 1 ? "Task Achievement" : "Task Response", mark: "bg-skip-bg decoration-skip-line", dot: "bg-skip-line" },
    cc: { label: "Coherence & Cohesion", mark: "bg-paper-2 decoration-ink-2", dot: "bg-ink-2" },
    lr: { label: "Lexical Resource", mark: "bg-red-50 decoration-red", dot: "bg-red" },
    gra: { label: "Grammar", mark: "bg-bad-bg decoration-bad", dot: "bg-bad" },
  }) as const;

const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ");

/**
 * The student's own essay with every AI note highlighted where it applies, coloured by criterion,
 * next to the list of fixes ("You wrote" → "Try"). Clicking either side selects the other.
 */
export function EssayReview({ essay, comments, task = 2 }: { essay: string; comments: ReviewComment[]; task?: 1 | 2 }) {
  const [active, setActive] = useState<number | null>(null);
  const crit = CRIT(task);

  // map each quote to its position in the essay (case/space/quote-style insensitive), no overlaps
  const { pieces, found } = useMemo(() => {
    const n = norm(essay);
    // positions in the normalised text map 1:1 except collapsed whitespace, so build an index map
    const map: number[] = [];
    let prevSpace = false;
    for (let i = 0; i < essay.length; i++) {
      const sp = /\s/.test(essay[i]);
      if (sp && prevSpace) continue;
      map.push(i);
      prevSpace = sp;
    }
    const ranges: { s: number; e: number; k: number }[] = [];
    comments.forEach((c, k) => {
      const q = norm(c.quote.trim().replace(/^["“]|["”]$/g, ""));
      if (q.length < 2) return;
      let from = 0;
      while (from <= n.length) {
        const at = n.indexOf(q, from);
        if (at < 0) break;
        const s = map[at];
        const e = (map[at + q.length - 1] ?? essay.length - 1) + 1;
        if (!ranges.some((r) => s < r.e && e > r.s)) {
          ranges.push({ s, e, k });
          break;
        }
        from = at + 1;
      }
    });
    ranges.sort((a, b) => a.s - b.s);
    const out: { text: string; k?: number }[] = [];
    let i = 0;
    for (const r of ranges) {
      if (r.s > i) out.push({ text: essay.slice(i, r.s) });
      out.push({ text: essay.slice(r.s, r.e), k: r.k });
      i = r.e;
    }
    if (i < essay.length) out.push({ text: essay.slice(i) });
    return { pieces: out, found: new Set(ranges.map((r) => r.k)) };
  }, [essay, comments]);

  const select = (k: number, scrollTo: "note" | "essay") => {
    setActive(k);
    document.getElementById(scrollTo === "note" ? `note-${k}` : `mark-${k}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const used = (["ta", "cc", "lr", "gra"] as const).filter((c) => comments.some((x) => x.criterion === c));

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="font-display text-[16px] font-extrabold">Your essay, marked</div>
        {used.length ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
            {used.map((c) => (
              <span key={c} className="inline-flex items-center gap-1.5">
                <span className={cx("h-2.5 w-2.5 rounded-full", crit[c].dot)} /> {crit[c].label}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="thin-scroll max-h-[620px] overflow-y-auto border-b border-line px-5 py-5 lg:border-b-0 lg:border-r">
          <div className="whitespace-pre-wrap text-[15px] leading-[1.9] text-ink">
            {pieces.map((p, i) =>
              p.k === undefined ? (
                <span key={i}>{p.text}</span>
              ) : (
                <mark
                  key={i}
                  id={`mark-${p.k}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => select(p.k!, "note")}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && select(p.k!, "note")}
                  className={cx(
                    "cursor-pointer rounded-[4px] px-0.5 text-ink underline decoration-2 underline-offset-[5px] transition-shadow duration-200",
                    crit[comments[p.k].criterion ?? "lr"].mark,
                    active === p.k && "shadow-[0_0_0_2px_var(--ink)]",
                  )}
                >
                  {p.text}
                  <sup className="ml-0.5 select-none text-[10px] font-bold text-muted">{p.k + 1}</sup>
                </mark>
              ),
            )}
          </div>
        </div>
        <ol className="thin-scroll max-h-[620px] space-y-2.5 overflow-y-auto p-4">
          {comments.map((c, k) => {
            const cr = crit[c.criterion ?? "lr"];
            return (
              <li key={k} id={`note-${k}`}>
                <button
                  type="button"
                  onClick={() => found.has(k) && select(k, "essay")}
                  className={cx(
                    "w-full rounded-xl border p-3.5 text-left transition-[border-color,box-shadow,background-color] duration-200",
                    active === k ? "border-ink bg-paper shadow-[0_0_0_3px_rgb(31_32_35/0.08)]" : "border-line hover:border-line-2",
                  )}
                >
                  <div className="flex items-center gap-2 text-[11.5px] font-semibold text-muted">
                    <span className="tabular grid h-5 w-5 shrink-0 place-items-center rounded-full bg-paper-2 text-[11px] font-bold text-ink">{k + 1}</span>
                    <span className={cx("h-2 w-2 shrink-0 rounded-full", cr.dot)} />
                    <span className="truncate">{cr.label}</span>
                    {!found.has(k) ? <span className="ml-auto shrink-0 font-normal">not found in the text</span> : null}
                  </div>
                  <div className="mt-2 space-y-1.5 text-[13.5px] leading-relaxed">
                    <div>
                      <span className="mr-1.5 text-[11px] font-bold uppercase tracking-wider text-bad">You wrote</span>
                      <span className="text-ink-2 line-through decoration-bad/60">{c.quote}</span>
                    </div>
                    {c.suggestion ? (
                      <div className="flex gap-1.5">
                        <ArrowRight size={14} className="mt-[3px] shrink-0 text-ok" />
                        <span>
                          <span className="mr-1.5 text-[11px] font-bold uppercase tracking-wider text-ok">Try</span>
                          <span className="font-semibold text-ink">{c.suggestion}</span>
                        </span>
                      </div>
                    ) : null}
                    <p className="text-[12.5px] text-muted">{c.comment}</p>
                  </div>
                </button>
              </li>
            );
          })}
          {!comments.length ? <li className="p-3 text-[13px] text-muted">No specific fixes for this essay.</li> : null}
        </ol>
      </div>
    </div>
  );
}
