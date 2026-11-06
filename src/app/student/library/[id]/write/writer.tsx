"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Sparkles, Target, Timer } from "lucide-react";
import { Button, Card, CardHeader, cx } from "@/components/ui";
import { submitLibraryEssay } from "./actions";
import { AiChecking } from "@/components/writing/ai-checking";
import { EssayReview, type ReviewComment } from "@/components/writing/essay-review";

type Result = { ta: number; cc: number; lr: number; gra: number; feedback: string; comments: ReviewComment[]; targets: string[] };
type Last = { id: string; essay: string; words: number; band: number | null; result: Result | null; at: string } | null;

const CRITERIA: [keyof Result, string][] = [
  ["ta", "Task Response"],
  ["cc", "Coherence & Cohesion"],
  ["lr", "Lexical Resource"],
  ["gra", "Grammar"],
];

export function EssayWriter({ itemId, prompt, ai, last, history }: { itemId: string; prompt: string; ai: boolean; last: Last; history: { id: string; band: number | null; words: number; at: string }[] }) {
  const router = useRouter();
  const key = `fcdi_essay_${itemId}`;
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [secs, setSecs] = useState(40 * 60);
  const started = useRef(false);

  // keep a draft in this browser so a refresh never loses the essay
  useEffect(() => {
    try {
      const d = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (d) setText(d);
    } catch {}
  }, [key]);
  useEffect(() => {
    try {
      localStorage.setItem(key, text);
    } catch {}
    if (text && !started.current) started.current = true;
  }, [key, text]);
  useEffect(() => {
    const t = setInterval(() => started.current && setSecs((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const submit = () =>
    start(async () => {
      setError(null);
      const r = await submitLibraryEssay(itemId, text);
      if (!r.ok) return setError(r.error);
      try {
        localStorage.removeItem(key);
      } catch {}
      setText("");
      router.push(`/student/library/${itemId}/write?e=${r.id}`);
      router.refresh();
    });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card className="p-5">
          <p className="rounded-xl border-l-4 border-red bg-paper px-4 py-3 text-[15px] font-semibold leading-relaxed">{prompt}</p>
        </Card>
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5 text-[13px]">
            <span className={cx("tabular font-semibold", words >= 250 ? "text-ok" : "text-muted")}>{words} words</span>
            <span className={cx("tabular flex items-center gap-1.5 font-semibold", secs < 300 ? "text-bad" : "text-muted")}>
              <Timer size={14} /> {String(Math.floor(secs / 60)).padStart(2, "0")}:{String(secs % 60).padStart(2, "0")}
            </span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            placeholder="Start writing…"
            className="block min-h-[420px] w-full resize-y bg-card px-4 py-3 text-base leading-relaxed outline-none sm:text-[15.5px]"
          />
        </Card>
        {error ? <p className="rounded-lg bg-bad-bg px-3 py-2 text-[13px] text-bad">{error}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" disabled={pending || words < 120 || !ai} onClick={submit} title={!ai ? "The AI checker isn’t connected yet" : words < 120 ? `Write at least 120 words (${words} so far)` : undefined}>
            {pending ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {pending ? "Checking…" : "Check with AI"}
          </Button>
          {!ai ? (
            <span className="text-[13px] font-medium text-bad">AI checking isn’t connected yet.</span>
          ) : words < 120 ? (
            <span className="flex min-w-[220px] flex-1 items-center gap-3">
              <span className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-paper-2">
                <span className="block h-full origin-left rounded-full bg-red transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)]" style={{ transform: `scaleX(${Math.min(1, words / 120)})` }} />
              </span>
              <span className="text-[13px] font-medium text-ink-2">
                Write <b className="tabular">{120 - words}</b> more word{120 - words === 1 ? "" : "s"} to unlock the AI check
              </span>
            </span>
          ) : (
            <span className="text-[12.5px] text-muted">An estimate, not an official IELTS score.</span>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {last?.result ? <ResultCard last={last} /> : <Card className="p-5 text-[13.5px] text-muted">Your band and feedback appear here.</Card>}
        {history.length > 1 ? (
          <Card>
            <CardHeader title="Earlier attempts" />
            <div className="divide-y divide-line px-5 pb-2">
              {history.map((h) => (
                <Link key={h.id} href={`/student/library/${itemId}/write?e=${h.id}`} className="flex items-center justify-between py-2.5 text-[13px] hover:text-red">
                  <span>{new Date(h.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · {h.words} words</span>
                  <b className="tabular">{h.band?.toFixed(1) ?? "—"}</b>
                </Link>
              ))}
            </div>
          </Card>
        ) : null}
      </div>
      {last?.result && last.essay ? (
        <div id="essay-review" className="scroll-mt-24 lg:col-span-2">
          <EssayReview essay={last.essay} comments={last.result.comments} task={2} />
        </div>
      ) : null}
      <AiChecking open={pending} essay={text} task={2} />
    </div>
  );
}

function ResultCard({ last }: { last: NonNullable<Last> }) {
  const r = last.result!;
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[12px] font-semibold uppercase tracking-wider text-muted">Estimated band</div>
        <span className="tabular rounded-full bg-paper-2 px-2.5 py-0.5 text-[12px] font-semibold text-ink-2">{last.words} words</span>
      </div>
      <div className="mt-1 font-display text-[44px] font-extrabold leading-none tracking-[-0.02em]">{last.band?.toFixed(1)}</div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {CRITERIA.map(([k, label]) => (
          <div key={k} className="rounded-xl bg-paper px-3 py-2">
            <div className="text-[11.5px] text-muted">{label}</div>
            <div className="font-display tabular text-[18px] font-extrabold">{(r[k] as number).toFixed(1)}</div>
          </div>
        ))}
      </div>
      {r.feedback ? <p className="mt-4 text-[14px] leading-relaxed">{r.feedback}</p> : null}
      {r.comments.length ? (
        <a href="#essay-review" className="mt-4 flex items-center justify-between rounded-xl border border-line px-3.5 py-2.5 text-[13px] font-semibold transition hover:border-line-2">
          <span>{r.comments.length} fixes highlighted in your essay</span>
          <span className="shrink-0 whitespace-nowrap text-red">See below ↓</span>
        </a>
      ) : null}
      {r.targets.length ? (
        <ul className="mt-4 space-y-1.5 text-[13px]">
          {r.targets.map((t) => (
            <li key={t} className="flex gap-2">
              <Target size={14} className="mt-0.5 shrink-0 text-red" /> {t}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
