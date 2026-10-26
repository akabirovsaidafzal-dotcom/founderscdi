"use client";

import { useState, useTransition } from "react";
import { Loader2, SpellCheck, Sparkles, Volume2 } from "lucide-react";
import { Button, Card, CardHeader, Input, cx } from "@/components/ui";
import { LevelPicker } from "@/components/level-picker";
import { addWords, checkSpelling, fillPronunciation, generateWords, type GeneratedWord, type SpellNote } from "./ai-actions";

export function VocabTools({ unitId, unitTitle, ai }: { unitId: string; unitTitle: string; ai: boolean }) {
  const [topic, setTopic] = useState(unitTitle);
  const [count, setCount] = useState(10);
  const [level, setLevel] = useState("mixed");
  const [words, setWords] = useState<(GeneratedWord & { keep: boolean })[]>([]);
  const [notes, setNotes] = useState<SpellNote[] | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad" | "skip"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  const run = (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setMsg(null);
    start(async () => {
      try {
        await fn();
      } finally {
        setBusy(null);
      }
    });
  };

  return (
    <Card>
      <CardHeader title="Word tools" subtitle={ai ? undefined : "AI tools switch on when the AI key is connected."} />
      <div className="space-y-5 p-5 pt-3">
        {/* AI generator */}
        <div className="rounded-xl border border-line p-4">
          <div className="mb-3 flex items-center gap-2 text-[14px] font-bold">
            <Sparkles size={15} className="text-red" /> Generate words
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_90px_auto]">
            <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Topic, e.g. Renewable energy" aria-label="Topic" />
            <Input type="number" min={3} max={30} value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="How many words" />
            <Button
              disabled={!ai || !!busy || !topic.trim()}
              onClick={() =>
                run("gen", async () => {
                  const r = await generateWords({ topic, count, level, unitId });
                  if (!r.ok) return setMsg({ tone: "bad", text: r.error });
                  setWords(r.words.map((w) => ({ ...w, keep: true })));
                })
              }
            >
              {busy === "gen" ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} Generate
            </Button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold text-muted">Levels</span>
            <LevelPicker value={level} onChange={setLevel} compact />
            <span className="text-[12px] text-muted">Pick one, several, or Mixed.</span>
          </div>
          {words.length ? (
            <div className="mt-4">
              <div className="divide-y divide-line rounded-xl border border-line">
                {words.map((w, i) => (
                  <label key={w.word + i} className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-[13px]">
                    <input type="checkbox" checked={w.keep} onChange={(e) => setWords((ws) => ws.map((x, k) => (k === i ? { ...x, keep: e.target.checked } : x)))} className="mt-1 h-4 w-4 accent-[#ed1515]" />
                    <span className="min-w-0 flex-1">
                      <span className="font-bold">{w.word}</span> <span className="text-muted">{w.ipa}</span> <i className="text-muted">{w.pos}</i> <span className="text-[11px] font-semibold text-muted">{w.level}</span>
                      <span className="block text-ink-2">{w.definition}</span>
                      <span className="block text-muted">
                        {w.uz} · {w.ru}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="dark"
                  disabled={!!busy || !words.some((w) => w.keep)}
                  onClick={() =>
                    run("add", async () => {
                      const r = await addWords(unitId, words.filter((w) => w.keep).map(({ keep: _k, ...w }) => w));
                      if (!r.ok) return setMsg({ tone: "bad", text: r.error });
                      setWords([]);
                      setMsg({ tone: "ok", text: `${r.added} words added to this unit.` });
                    })
                  }
                >
                  {busy === "add" ? <Loader2 size={15} className="animate-spin" /> : null} Add {words.filter((w) => w.keep).length} words
                </Button>
                <Button variant="ghost" onClick={() => setWords([])}>
                  Discard
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {/* spelling + pronunciation */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!!busy}
            onClick={() =>
              run("spell", async () => {
                const r = await checkSpelling(unitId);
                if (!r.ok) return setMsg({ tone: "bad", text: r.error });
                setNotes(r.notes);
                if (!r.notes.length) setMsg({ tone: "ok", text: r.ai ? "No spelling mistakes found (dictionary + AI)." : "Every word is in the dictionary." });
              })
            }
          >
            {busy === "spell" ? <Loader2 size={15} className="animate-spin" /> : <SpellCheck size={15} />} Check spelling
          </Button>
          <Button
            variant="outline"
            disabled={!!busy}
            onClick={() =>
              run("ipa", async () => {
                const r = await fillPronunciation(unitId);
                if (!r.ok) return setMsg({ tone: "bad", text: r.error });
                setMsg(
                  r.filled + r.missing === 0
                    ? { tone: "ok", text: `All ${r.total} words already have their pronunciation — nothing to add.` }
                    : { tone: r.missing ? "skip" : "ok", text: `${r.filled} pronunciation${r.filled === 1 ? "" : "s"} added.${r.missing ? ` ${r.missing} not found in the dictionary — type them in the word’s Pronunciation field.` : ""}` },
                );
              })
            }
          >
            {busy === "ipa" ? <Loader2 size={15} className="animate-spin" /> : <Volume2 size={15} />} Add pronunciation
          </Button>
        </div>
        {notes?.length ? (
          <ul className="space-y-1.5 rounded-xl bg-skip-bg px-4 py-3 text-[13px]">
            {notes.map((n) => (
              <li key={n.id}>
                <b>{n.word}</b>
                {n.suggestions.length ? <span className="text-ink-2"> → did you mean {n.suggestions.join(", ")}?</span> : null}
                {n.note ? <span className="block text-ink-2">{n.note}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {msg ? <p className={cx("rounded-lg px-3 py-2 text-[13px]", msg.tone === "ok" ? "bg-ok-bg text-ok" : msg.tone === "bad" ? "bg-bad-bg text-bad" : "bg-skip-bg text-skip")}>{msg.text}</p> : null}
      </div>
    </Card>
  );
}
