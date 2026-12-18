"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Check, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { cx, inputClass } from "@/components/ui";
import { generateStudyItems, type QuizQ, type VocabItem } from "./study-actions";

/**
 * Edit a library item's study pack: quiz questions and key vocabulary. Add or remove items by hand,
 * or ask the AI for more (taken only from the text). Saved with the rest of the form as JSON.
 */
export function StudyPackEditor({ quiz: q0, vocab: v0, ai }: { quiz: QuizQ[]; vocab: VocabItem[]; ai: boolean }) {
  const [quiz, setQuiz] = useState<QuizQ[]>(q0);
  const [vocab, setVocab] = useState<VocabItem[]>(v0);
  const ref = useRef<HTMLDivElement>(null);

  const setQ = (i: number, patch: Partial<QuizQ>) => setQuiz((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => setQuiz((l) => {
    const j = i + d;
    if (j < 0 || j >= l.length) return l;
    const n = [...l];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  const setV = (i: number, patch: Partial<VocabItem>) => setVocab((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  const formText = () => {
    const f = ref.current?.closest("form");
    const fd = f ? new FormData(f) : new FormData();
    return { title: String(fd.get("title") ?? ""), body: String(fd.get("body") ?? "") };
  };

  return (
    <div ref={ref} className="space-y-6">
      <input type="hidden" name="quizJson" value={JSON.stringify(quiz)} />
      <input type="hidden" name="vocabJson" value={JSON.stringify(vocab)} />

      <section>
        <Head title="Quiz questions" count={quiz.length}>
          <AiMore ai={ai} what="questions" onRun={async (n) => {
            const r = await generateStudyItems({ kind: "quiz", count: n, ...formText(), existing: quiz.map((x) => x.q) });
            if (r.ok && r.quiz) setQuiz((l) => [...l, ...r.quiz!]);
            return r.ok ? null : r.error;
          }} />
          <button type="button" onClick={() => setQuiz((l) => [...l, { q: "", options: ["", "", "", ""], answer: 0, why: "" }])} className={smallBtn}>
            <Plus size={14} /> Add question
          </button>
        </Head>
        <ol className="space-y-3">
          {quiz.map((q, i) => (
            <li key={i} className="rounded-2xl border border-line bg-card p-4">
              <div className="flex items-start gap-2">
                <span className="tabular mt-2 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-paper-2 text-[12px] font-bold">{i + 1}</span>
                <input value={q.q} onChange={(e) => setQ(i, { q: e.target.value })} placeholder="Question" className={cx(inputClass, "flex-1 font-semibold")} />
                <div className="flex shrink-0 gap-1">
                  <IconBtn label="Move up" onClick={() => move(i, -1)}><ArrowUp size={14} /></IconBtn>
                  <IconBtn label="Move down" onClick={() => move(i, 1)}><ArrowDown size={14} /></IconBtn>
                  <IconBtn label="Delete question" onClick={() => setQuiz((l) => l.filter((_, k) => k !== i))} danger><Trash2 size={14} /></IconBtn>
                </div>
              </div>
              <div className="mt-3 grid gap-2 pl-8 sm:grid-cols-2">
                {q.options.map((o, oi) => (
                  <div key={oi} className={cx("flex items-center gap-2 rounded-xl border-[1.5px] px-2 py-1", q.answer === oi ? "border-ok bg-ok-bg" : "border-line")}>
                    <button
                      type="button"
                      onClick={() => setQ(i, { answer: oi })}
                      aria-label={`Mark option ${String.fromCharCode(65 + oi)} correct`}
                      className={cx("grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] text-[11px] font-bold leading-none", q.answer === oi ? "border-ok bg-ok text-[#fff]" : "border-line-2 text-muted")}
                    >
                      {q.answer === oi ? <Check size={12} strokeWidth={3} className="pop-in" /> : String.fromCharCode(65 + oi)}
                    </button>
                    <input value={o} onChange={(e) => setQ(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} placeholder={`Option ${String.fromCharCode(65 + oi)}`} className="h-9 min-w-0 flex-1 bg-transparent text-[13.5px] outline-none" />
                    {q.options.length > 2 ? (
                      <button type="button" aria-label="Remove option" onClick={() => setQ(i, { options: q.options.filter((_, k) => k !== oi), answer: q.answer === oi ? 0 : q.answer > oi ? q.answer - 1 : q.answer })} className="hit-44 text-muted hover:text-bad">
                        <Trash2 size={13} />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 pl-8">
                {q.options.length < 5 ? (
                  <button type="button" onClick={() => setQ(i, { options: [...q.options, ""] })} className="text-[12.5px] font-semibold text-ink-2 hover:text-ink">
                    + Option
                  </button>
                ) : null}
                <input value={q.why ?? ""} onChange={(e) => setQ(i, { why: e.target.value })} placeholder="Why (shown after checking)" className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-card px-2.5 text-[13px]" />
              </div>
            </li>
          ))}
          {!quiz.length ? <Empty>No questions yet.</Empty> : null}
        </ol>
      </section>

      <section>
        <Head title="Key vocabulary" count={vocab.length}>
          <AiMore ai={ai} what="words" onRun={async (n) => {
            const r = await generateStudyItems({ kind: "vocab", count: n, ...formText(), existing: vocab.map((x) => x.word) });
            if (r.ok && r.vocab) setVocab((l) => [...l, ...r.vocab!]);
            return r.ok ? null : r.error;
          }} />
          <button type="button" onClick={() => setVocab((l) => [...l, { word: "", meaning: "", example: "" }])} className={smallBtn}>
            <Plus size={14} /> Add word
          </button>
        </Head>
        <div className="space-y-2">
          {vocab.map((v, i) => (
            <div key={i} className="grid items-center gap-2 rounded-2xl border border-line bg-card p-3 sm:grid-cols-[160px_minmax(0,1fr)_minmax(0,1.2fr)_64px_auto]">
              <input value={v.word} onChange={(e) => setV(i, { word: e.target.value })} placeholder="Word" className={cx(inputClass, "font-semibold")} />
              <input value={v.meaning} onChange={(e) => setV(i, { meaning: e.target.value })} placeholder="Meaning" className={inputClass} />
              <input value={v.example ?? ""} onChange={(e) => setV(i, { example: e.target.value })} placeholder="Example from the text" className={inputClass} />
              <select value={v.level ?? ""} onChange={(e) => setV(i, { level: e.target.value || undefined })} aria-label="Level" className={inputClass}>
                <option value="">—</option>
                {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
              <IconBtn label="Delete word" onClick={() => setVocab((l) => l.filter((_, k) => k !== i))} danger><Trash2 size={14} /></IconBtn>
            </div>
          ))}
          {!vocab.length ? <Empty>No words yet.</Empty> : null}
        </div>
      </section>
      <p className="text-[12px] text-muted">Changes are saved when you press Save below.</p>
    </div>
  );
}

const smallBtn = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-2 bg-card px-3 text-[13px] font-semibold transition hover:bg-paper-2";

function Head({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-baseline gap-2">
        <span className="font-display text-[16px] font-extrabold">{title}</span>
        <span className="tabular text-[12.5px] text-muted">{count}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function AiMore({ ai, what, onRun }: { ai: boolean; what: string; onRun: (n: number) => Promise<string | null> }) {
  const [n, setN] = useState(5);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  if (!ai) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="inline-flex h-9 items-center overflow-hidden rounded-lg border border-line-2 bg-card">
        <input type="number" min={1} max={15} value={n} onChange={(e) => setN(Number(e.target.value))} aria-label={`How many ${what}`} className="h-full w-12 bg-transparent pl-2.5 text-[13px] outline-none" />
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setErr(await onRun(n)))}
          className="inline-flex h-full items-center gap-1.5 bg-ink px-3 text-[13px] font-semibold text-white transition hover:bg-ink-2 disabled:opacity-70"
        >
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {pending ? "Writing…" : `More ${what} with AI`}
        </button>
      </span>
      {err ? <span className="text-[12.5px] font-semibold text-bad">{err}</span> : null}
    </span>
  );
}

function IconBtn({ children, label, onClick, danger }: { children: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={cx("grid h-9 w-9 place-items-center rounded-lg text-muted transition hover:bg-paper-2", danger ? "hover:text-bad" : "hover:text-ink")}>
      {children}
    </button>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line-2 px-4 py-5 text-center text-[13px] text-muted">{children}</p>;
}
