"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Keyboard, RotateCcw, Target, Timer, Trophy, Zap } from "lucide-react";
import { Badge, Button, Card, cx } from "./ui";
import { Sparkline } from "./charts";
import { Locked } from "./vip";

type T = { id: string; band: number; title: string; prompt: string; body: string; taskType: string; verbs: { lemma: string; definition: string }[] };
type H = { id: string; textId: string; wpm: number; accuracy: number; at: string; completed: boolean };

const norm = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-");

export function TypingPractice({ texts, initialBand, initialText, history, locked = [] }: { texts: T[]; initialBand: number; initialText: string | null; history: H[]; locked?: string[] }) {
  const [band, setBand] = useState(initialBand);
  const [active, setActive] = useState<T | null>(texts.find((t) => t.id === initialText && !locked.includes(t.id)) ?? null);
  const [hist, setHist] = useState(history);
  const list = texts.filter((t) => t.band === band);
  const best = hist.length ? Math.max(...hist.map((h) => h.wpm)) : null;

  if (active) return <Typer key={active.id} text={active} onBack={() => setActive(null)} onSaved={(h) => setHist((x) => [h, ...x])} />;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <div className="mb-5 flex gap-1 rounded-2xl border border-line bg-card p-1">
          {[6, 7, 8, 9].map((b) => (
            <button key={b} onClick={() => setBand(b)} className={cx("h-10 flex-1 rounded-xl text-[14px] font-bold transition", band === b ? "bg-ink text-white" : "text-muted hover:text-ink")}>
              Band {b}
            </button>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((t, i) => {
            const mine = hist.filter((h) => h.textId === t.id);
            return (
              <Locked key={t.id} locked={locked.includes(t.id)}>
              <motion.button
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => setActive(t)}
                className="group rounded-2xl border border-line bg-card p-5 text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-card"
              >
                <div className="flex items-center justify-between">
                  <Badge tone="red">Band {t.band}</Badge>
                  <span className="text-[12px] text-muted">{t.body.split(/\s+/).length} words</span>
                </div>
                <div className="mt-3 font-display text-[17px] font-extrabold">{t.title}</div>
                <div className="mt-1 text-[12.5px] font-semibold text-muted">{t.taskType}</div>
                <p className="mt-2 line-clamp-2 text-[13px] text-muted">{t.prompt}</p>
                <div className="mt-4 flex items-center justify-between text-[12.5px]">
                  <span className="text-muted">{mine.length ? `Best ${Math.max(...mine.map((m) => m.wpm)).toFixed(0)} wpm` : "Not typed yet"}</span>
                  <span className="flex items-center gap-1 font-semibold text-ink group-hover:text-red">
                    <Keyboard size={14} /> Start typing
                  </span>
                </div>
              </motion.button>
              </Locked>
            );
          })}
        </div>
      </div>
      <Card className="h-fit p-5">
        <div className="text-[14px] font-bold">Your typing</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-paper p-3">
            <div className="font-display tabular text-[24px] font-extrabold">{best?.toFixed(0) ?? "—"}</div>
            <div className="text-[11.5px] text-muted">best WPM</div>
          </div>
          <div className="rounded-xl bg-paper p-3">
            <div className="font-display tabular text-[24px] font-extrabold">{hist.length}</div>
            <div className="text-[11.5px] text-muted">sessions</div>
          </div>
        </div>
        {hist.length > 1 ? (
          <div className="mt-4">
            <div className="mb-1 text-[12px] text-muted">WPM over time</div>
            <Sparkline values={[...hist].reverse().map((h) => h.wpm)} width={260} height={50} />
          </div>
        ) : null}
        <p className="mt-4 text-[12.5px] text-muted">Aim for 35+ WPM at 95% accuracy.</p>
      </Card>
    </div>
  );
}

function Typer({ text, onBack, onSaved }: { text: T; onBack: () => void; onSaved: (h: H) => void }) {
  const target = useMemo(() => norm(text.body), [text.body]);
  const [typed, setTyped] = useState("");
  const [errors, setErrors] = useState(0);
  const [keys, setKeys] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [done, setDone] = useState<null | { wpm: number; accuracy: number; sec: number; points: number }>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!start || done) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [start, done]);
  // block bodies: newer browsers return a Promise from scrollIntoView, which React would treat as a cleanup
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    caretRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [typed.length]);

  const correctChars = useMemo(() => {
    let c = 0;
    for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) c++;
    return c;
  }, [typed, target]);
  const sec = start ? Math.max(1, ((done ? start + done.sec * 1000 : now) - start) / 1000) : 0;
  const wpm = start ? correctChars / 5 / (sec / 60) : 0;
  const accuracy = keys ? Math.max(0, ((keys - errors) / keys) * 100) : 100;

  const finish = useCallback(
    async (completed: boolean) => {
      if (!start) return;
      const s = Math.max(1, Math.round((Date.now() - start) / 1000));
      const w = correctChars / 5 / (s / 60);
      const acc = keys ? ((keys - errors) / keys) * 100 : 100;
      const r = await fetch("/api/typing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ textId: text.id, wpm: Math.round(w * 10) / 10, accuracy: Math.round(acc * 10) / 10, durationSec: s, charsTyped: typed.length, completed }),
      }).then((x) => x.json());
      setDone({ wpm: w, accuracy: acc, sec: s, points: r.points ?? 0 });
      onSaved({ id: r.id, textId: text.id, wpm: w, accuracy: acc, at: new Date().toISOString(), completed });
    },
    [start, correctChars, keys, errors, text.id, typed.length, onSaved],
  );

  const onChange = (v: string) => {
    if (done) return;
    const val = norm(v).slice(0, target.length);
    if (!start) setStart(Date.now());
    if (val.length > typed.length) {
      const added = val.slice(typed.length);
      let e = 0;
      for (let i = 0; i < added.length; i++) if (added[i] !== target[typed.length + i]) e++;
      setKeys((k) => k + added.length);
      setErrors((x) => x + e);
    }
    setTyped(val);
    if (val.length >= target.length) setTimeout(() => finish(true), 0);
  };

  if (done)
    return (
      <div className="mx-auto max-w-4xl">
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="overflow-hidden">
            <div className="relative bg-ink px-8 py-8 text-white">
              <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgb(237_21_21/0.5),transparent_65%)]" />
              <div className="relative flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-white/60">
                <Trophy size={14} /> {text.title} · Band {text.band}
              </div>
              <div className="relative mt-4 grid grid-cols-3 gap-4">
                <Big label="words per minute" value={done.wpm.toFixed(0)} />
                <Big label="accuracy" value={`${done.accuracy.toFixed(1)}%`} />
                <Big label="time" value={`${Math.floor(done.sec / 60)}:${String(done.sec % 60).padStart(2, "0")}`} />
              </div>
              {done.points ? <div className="relative mt-4 text-[13px] font-semibold text-[#ed1515]">+{done.points} IELTSPoints</div> : null}
            </div>
            <div className="p-6">
              <div className="mb-1 font-display text-[18px] font-extrabold">C1 verbs in this essay</div>
              <p className="mb-4 text-[13px] text-muted">Use two of these in your next essay.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {text.verbs.map((v) => (
                  <div key={v.lemma} className="rounded-xl border border-line px-4 py-3">
                    <div className="font-display text-[15px] font-extrabold text-red">{v.lemma}</div>
                    <div className="text-[13px] text-ink-2">{v.definition}</div>
                  </div>
                ))}
                {!text.verbs.length ? <div className="text-[13px] text-muted">No C1 verbs detected in this text.</div> : null}
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button
                  variant="dark"
                  onClick={() => {
                    setTyped("");
                    setErrors(0);
                    setKeys(0);
                    setStart(null);
                    setDone(null);
                    setTimeout(() => inputRef.current?.focus(), 50);
                  }}
                >
                  <RotateCcw size={15} /> Type it again
                </Button>
                <Button variant="outline" onClick={onBack}>
                  Choose another essay
                </Button>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    );

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button onClick={onBack} className="flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
          <ArrowLeft size={15} /> Essays
        </button>
        <div className="flex items-center gap-2">
          <Metric icon={<Zap size={14} />} label="WPM" value={wpm.toFixed(0)} />
          <Metric icon={<Target size={14} />} label="Accuracy" value={`${accuracy.toFixed(0)}%`} />
          <Metric icon={<Timer size={14} />} label="Time" value={`${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`} />
        </div>
      </div>
      <Card className="relative p-6 sm:p-8" onClick={() => inputRef.current?.focus()}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="red">Band {text.band}</Badge>
          <Badge>{text.taskType}</Badge>
          <span className="text-[12.5px] text-muted">{Math.round((typed.length / target.length) * 100)}% typed</span>
        </div>
        <p className="mb-5 rounded-xl bg-paper px-4 py-3 text-[13px] italic text-muted">{text.prompt}</p>
        <div className="thin-scroll max-h-[46vh] overflow-y-auto pr-2">
          <p className="whitespace-pre-wrap text-[19px] leading-[1.85] tracking-[0.005em]" style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}>
            {target.split("").map((ch, i) => {
              const state = i < typed.length ? (typed[i] === ch ? "ok" : "bad") : "todo";
              return (
                <span
                  key={i}
                  ref={i === typed.length ? caretRef : undefined}
                  className={cx("type-char", state === "ok" ? "text-ink" : state === "bad" ? "rounded-sm bg-red-50 text-red" : "text-[#6b6a70]", i === typed.length && "type-caret")}
                >
                  {state === "bad" && ch === " " ? "·" : ch}
                </span>
              );
            })}
          </p>
        </div>
        <textarea
          ref={inputRef}
          value={typed}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          className="absolute h-px w-px opacity-0"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Type the essay here"
        />
        <AnimatePresence>
          {!start ? (
            <motion.div exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-[13px] font-semibold text-muted">
              Start typing — the timer starts with your first key.
            </motion.div>
          ) : null}
        </AnimatePresence>
      </Card>
      <div className="mt-4 flex justify-end">
        <Button variant="outline" onClick={() => finish(false)} disabled={!start}>
          Finish now
        </Button>
      </div>
    </div>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-1.5">
      <span className="text-red">{icon}</span>
      <span className="font-display tabular text-[16px] font-extrabold">{value}</span>
      <span className="text-[11px] text-muted">{label}</span>
    </div>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="font-display tabular text-[40px] font-extrabold leading-none">{value}</div>
      <div className="mt-1 text-[12px] text-white/60">{label}</div>
    </div>
  );
}
