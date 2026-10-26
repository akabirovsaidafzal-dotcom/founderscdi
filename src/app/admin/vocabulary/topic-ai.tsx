"use client";

import { useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { createTopicWithAi, recheckLevels } from "./ai-actions";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

function Go() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-red px-4 text-[14px] font-semibold text-white transition hover:bg-red-600 disabled:opacity-70">
      {pending ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
      {pending ? "Generating words… (up to a minute)" : "Create topic with AI"}
    </button>
  );
}

/** Type a topic → the AI writes every word (definition, uz/ru, example, context, collocations, IPA, level). */
export function TopicWithAi({ ai }: { ai: boolean }) {
  if (!ai) return null;
  return (
    <form action={createTopicWithAi} className="mt-2 space-y-2 border-t border-line p-2">
      <div className="px-1 text-[12px] font-semibold uppercase tracking-wider text-muted">New topic with AI</div>
      <input name="title" required placeholder="Topic, e.g. Music" className="h-9 w-full rounded-lg border border-line bg-card px-2 text-[13px]" />
      <div className="flex gap-2">
        <label className="flex-1 text-[11.5px] text-muted">
          Words
          <input name="count" type="number" min={5} max={30} defaultValue={15} className="mt-0.5 h-9 w-full rounded-lg border border-line bg-card px-2 text-[13px] text-ink" />
        </label>
        <label className="flex-1 text-[11.5px] text-muted">
          Mostly
          <select name="level" defaultValue="B2" className="mt-0.5 h-9 w-full rounded-lg border border-line bg-card px-2 text-[13px] text-ink">
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <Go />
      <p className="px-1 text-[11.5px] leading-snug text-muted">Saved as a draft topic. Each word’s level is checked against the official CEFR rules and word frequency.</p>
    </form>
  );
}

export function RecheckLevels() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="mt-2 border-t border-line p-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await recheckLevels();
            setMsg(r.ok ? `${r.changed} of ${r.words} word levels corrected · ${r.library} library levels corrected.` : r.error);
          })
        }
        className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-line-2 bg-card text-[13px] font-semibold transition hover:bg-paper-2 disabled:opacity-70"
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
        {pending ? "Checking levels…" : "Recheck all levels"}
      </button>
      {msg ? <p className="mt-1.5 px-1 text-[12px] text-muted">{msg}</p> : null}
    </div>
  );
}
