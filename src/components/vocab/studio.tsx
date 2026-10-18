"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Eye, EyeOff, Layers, ListChecks, PenLine, RotateCcw, Shuffle, Sparkles, Table2, Volume2, X } from "lucide-react";
import { Badge, BandPill, Button, Card, cx } from "@/components/ui";

type Word = { id: string; word: string; pos: string; definition: string; uz: string; ru: string; example: string; context: string; collocations: string[]; level: string };
type Prog = Record<string, { box: number; correct: number; wrong: number }>;
type Sentence = { id: string; wordId: string; sentence: string; band: number; feedback: string[]; createdAt: string };
type Mode = "flashcards" | "list" | "context" | "sentences";

const post = (body: unknown) => fetch("/api/vocab", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());

export function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = window.speechSynthesis.getVoices().find((x) => /en-GB/i.test(x.lang)) ?? window.speechSynthesis.getVoices().find((x) => /^en/i.test(x.lang));
  if (v) u.voice = v;
  u.rate = 0.92;
  window.speechSynthesis.speak(u);
}

function seeded<T>(arr: T[], seed: number) {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function VocabStudio(p: { unitId: string; initialMode: Mode; taskId: string | null; words: Word[]; progress: Prog; sentences: Sentence[]; next: { slug: string; title: string } | null }) {
  const [mode, setMode] = useState<Mode>(p.initialMode);
  const [prog, setProg] = useState<Prog>(p.progress);
  const tabs: { key: Mode; label: string; icon: React.ReactNode }[] = [
    { key: "flashcards", label: "Flashcards", icon: <Layers size={15} /> },
    { key: "list", label: "Words & translations", icon: <Table2 size={15} /> },
    { key: "context", label: "Word in context", icon: <ListChecks size={15} /> },
    { key: "sentences", label: "My sentences", icon: <PenLine size={15} /> },
  ];
  const record = async (wordId: string, good: boolean, action: "review" | "context") => {
    setProg((pr) => {
      const c = pr[wordId] ?? { box: 0, correct: 0, wrong: 0 };
      return { ...pr, [wordId]: { box: good ? Math.min(5, c.box + 1) : 0, correct: c.correct + (good ? 1 : 0), wrong: c.wrong + (good ? 0 : 1) } };
    });
    await post(action === "review" ? { action, wordId, result: good ? "know" : "again" } : { action, wordId, correct: good });
  };
  const finishSession = () => post({ action: "session", unitId: p.unitId, taskId: p.taskId ?? undefined });

  return (
    <div>
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-card p-1 thin-scroll">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setMode(t.key)}
            className={cx("relative flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-[13.5px] font-semibold transition-colors", mode === t.key ? "text-white" : "text-muted hover:text-ink")}
          >
            {mode === t.key ? <motion.span layoutId="vocab-tab" className="absolute inset-0 -z-0 rounded-xl bg-ink" /> : null}
            <span className="relative flex items-center gap-2">
              {t.icon}
              {t.label}
            </span>
          </button>
        ))}
      </div>
      {mode === "flashcards" && <Flashcards words={p.words} prog={prog} record={record} onDone={finishSession} next={p.next} />}
      {mode === "list" && <WordList words={p.words} prog={prog} />}
      {mode === "context" && <Context words={p.words} record={record} onDone={finishSession} />}
      {mode === "sentences" && <Sentences words={p.words} initial={p.sentences} />}
    </div>
  );
}

/* ───────── Flashcards ───────── */

function Flashcards({ words, prog, record, onDone, next }: { words: Word[]; prog: Prog; record: (id: string, good: boolean, a: "review") => Promise<void>; onDone: () => void; next: { slug: string; title: string } | null }) {
  const [deck, setDeck] = useState(words);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [lang, setLang] = useState<"uz" | "ru">("uz");
  const [results, setResults] = useState<Record<string, boolean>>({});
  const card = deck[i];
  const done = i >= deck.length;

  const answer = (good: boolean) => {
    if (!card) return;
    record(card.id, good, "review");
    setResults((r) => ({ ...r, [card.id]: good }));
    setFlipped(false);
    setTimeout(() => setI((x) => x + 1), 120);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "TEXTAREA" || (e.target as HTMLElement).tagName === "INPUT") return;
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
      if (e.key === "1") answer(false);
      if (e.key === "2") answer(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (done) onDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  if (done) {
    const known = Object.values(results).filter(Boolean).length;
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <Sparkles size={28} className="mx-auto text-red" />
        <div className="mt-3 font-display text-[24px] font-extrabold">Session complete</div>
        <p className="mt-1 text-[14px] text-muted">
          You knew {known} of {deck.length}. Words you’re still learning come back sooner (spaced repetition).
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            variant="dark"
            onClick={() => {
              setDeck(deck.filter((w) => !results[w.id]));
              setResults({});
              setI(0);
            }}
            disabled={known === deck.length}
          >
            <RotateCcw size={15} /> Practise the {deck.length - known} I missed
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setDeck(words);
              setResults({});
              setI(0);
            }}
          >
            Start over
          </Button>
          {next ? (
            <Link href={`/student/vocabulary/${next.slug}`} className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-ink hover:bg-paper-2">
              Next: {next.title} <ArrowRight size={15} />
            </Link>
          ) : null}
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between text-[13px] text-muted">
        <span className="tabular font-semibold text-ink">
          {i + 1} / {deck.length}
        </span>
        <div className="flex items-center gap-1">
          <button onClick={() => setLang((l) => (l === "uz" ? "ru" : "uz"))} className="rounded-lg px-2.5 py-1 font-semibold hover:bg-paper-2">
            Translation: {lang === "uz" ? "O‘zbekcha" : "Русский"}
          </button>
          <button
            onClick={() => {
              setDeck((d) => [...d].sort(() => Math.random() - 0.5));
              setI(0);
            }}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold hover:bg-paper-2"
          >
            <Shuffle size={14} /> Shuffle
          </button>
        </div>
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-paper-2">
        <motion.div className="h-full bg-red" animate={{ width: `${(i / deck.length) * 100}%` }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={card.id} initial={{ opacity: 0, x: 40, rotate: 2 }} animate={{ opacity: 1, x: 0, rotate: 0 }} exit={{ opacity: 0, x: -60, rotate: -3 }} transition={{ duration: 0.25 }}>
          <div className="flip h-[340px] cursor-pointer select-none sm:h-[360px]" data-flipped={flipped} onClick={() => setFlipped((f) => !f)}>
            <div className="flip-inner">
              <div className="flip-face flex flex-col items-center justify-center rounded-[24px] border border-line bg-card p-8 text-center shadow-card">
                <Badge tone="neutral" className="absolute left-5 top-5">
                  {card.level}
                </Badge>
                {prog[card.id]?.box ? <span className="absolute right-5 top-5 text-[12px] font-semibold text-green">Level {prog[card.id].box}</span> : null}
                <div className="font-display text-[44px] font-extrabold leading-tight sm:text-[52px]">{card.word}</div>
                <div className="mt-2 text-[15px] italic text-muted">{card.pos}</div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    speak(card.word);
                  }}
                  className="mt-5 grid h-11 w-11 place-items-center rounded-full bg-paper-2 text-ink transition hover:bg-line"
                  aria-label="Pronounce"
                >
                  <Volume2 size={18} />
                </button>
                <div className="absolute bottom-5 text-[12px] text-muted">Tap or press Space to flip</div>
              </div>
              <div className="flip-face flip-back flex flex-col justify-center rounded-[24px] border border-ink bg-ink p-8 text-white shadow-card">
                <div className="text-[12px] font-semibold uppercase tracking-widest text-white/50">{card.word}</div>
                <div className="mt-2 font-display text-[22px] font-bold leading-snug sm:text-[24px]">{card.definition}</div>
                <div className="mt-4 rounded-xl bg-white/10 px-4 py-3 text-[14.5px] italic leading-relaxed text-white/90">“{card.example}”</div>
                <div className="mt-4 flex items-center gap-2 text-[15px]">
                  <span className="rounded-md bg-red px-2 py-0.5 text-[11px] font-bold uppercase">{lang}</span>
                  {lang === "uz" ? card.uz : card.ru}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button onClick={() => answer(false)} className="flex h-14 items-center justify-center gap-2 rounded-2xl border-2 border-red/30 bg-red-50 text-[15px] font-bold text-red-600 transition hover:border-red active:scale-[0.98]">
          <X size={18} /> Still learning <kbd className="ml-1 rounded bg-white/70 px-1.5 text-[11px]">1</kbd>
        </button>
        <button onClick={() => answer(true)} className="flex h-14 items-center justify-center gap-2 rounded-2xl border-2 border-green/30 bg-green-50 text-[15px] font-bold text-green transition hover:border-green active:scale-[0.98]">
          <Check size={18} /> I know it <kbd className="ml-1 rounded bg-white/70 px-1.5 text-[11px]">2</kbd>
        </button>
      </div>
    </div>
  );
}

/* ───────── Word list + quick match ───────── */

function WordList({ words, prog }: { words: Word[]; prog: Prog }) {
  const [lang, setLang] = useState<"uz" | "ru" | "hide">("uz");
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  return (
    <div className="space-y-5">
      <QuickMatch words={words} />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div className="text-[14px] font-bold">Definitions & translations</div>
          <div className="flex rounded-xl border border-line p-0.5 text-[12.5px] font-semibold">
            {(["uz", "ru", "hide"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={cx("rounded-lg px-3 py-1.5", lang === l ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                {l === "uz" ? "O‘zbekcha" : l === "ru" ? "Русский" : (
                  <span className="flex items-center gap-1">
                    <EyeOff size={13} /> Self-test
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="divide-y divide-line">
          {words.map((w) => {
            const show = lang !== "hide" || revealed.has(w.id);
            return (
              <div key={w.id} className="grid gap-3 px-5 py-4 md:grid-cols-[220px_1fr_200px]">
                <div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => speak(w.word)} className="grid h-8 w-8 place-items-center rounded-full bg-paper-2 hover:bg-line" aria-label={`Pronounce ${w.word}`}>
                      <Volume2 size={14} />
                    </button>
                    <span className="font-display text-[18px] font-extrabold">{w.word}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 pl-10 text-[12px] text-muted">
                    <i>{w.pos}</i> <Badge tone={w.level === "C2" ? "dark" : w.level === "C1" ? "red" : "neutral"}>{w.level}</Badge>
                    {(prog[w.id]?.box ?? 0) >= 3 ? <Badge tone="green">mastered</Badge> : null}
                  </div>
                </div>
                <div className="text-[14px]">
                  <div className="font-medium">{w.definition}</div>
                  <div className="mt-1 italic text-muted">“{w.example}”</div>
                  {w.collocations.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {w.collocations.map((c) => (
                        <span key={c} className="rounded-md bg-blue-50 px-2 py-0.5 text-[11.5px] font-medium text-blue">
                          {c}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
                <button
                  onClick={() => setRevealed((r) => new Set([...r, w.id]))}
                  className={cx("h-fit rounded-xl px-3 py-2 text-left text-[14px]", show ? "bg-paper" : "border border-dashed border-line-2 text-muted hover:bg-paper")}
                >
                  {show ? (
                    <>
                      <div>{lang === "ru" ? w.ru : w.uz}</div>
                      {lang === "hide" ? <div className="text-[12px] text-muted">{w.ru}</div> : null}
                    </>
                  ) : (
                    <span className="flex items-center gap-1.5 text-[13px]">
                      <Eye size={14} /> Guess, then reveal
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function QuickMatch({ words }: { words: Word[] }) {
  const [round, setRound] = useState(0);
  const set = useMemo(() => seeded(words, round + 7).slice(0, 5), [words, round]);
  const defs = useMemo(() => seeded(set, round + 99), [set, round]);
  const [pick, setPick] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  const [start, setStart] = useState(0);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const choose = (defWordId: string, t: number) => {
    if (!pick) return;
    if (pick === defWordId) {
      const m = new Set([...matched, pick]);
      setMatched(m);
      setPick(null);
      if (m.size === set.length) setElapsed(Math.round((t - start) / 1000));
    } else {
      setWrong(defWordId);
      setTimeout(() => setWrong(null), 450);
    }
  };
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-[14px] font-bold">Quick match</div>
          <div className="text-[12.5px] text-muted">Tap a word, then its definition. Beat your time!</div>
        </div>
        {elapsed !== null ? (
          <Button
            size="sm"
            variant="dark"
            onClick={() => {
              setRound((r) => r + 1);
              setMatched(new Set());
              setElapsed(null);
              setStart(0);
            }}
          >
            {elapsed}s — play again
          </Button>
        ) : null}
      </div>
      <div className="grid gap-3 md:grid-cols-[200px_1fr]">
        <div className="flex flex-wrap gap-2 md:flex-col">
          {set.map((w) => (
            <button
              key={w.id}
              disabled={matched.has(w.id)}
              onClick={(e) => {
                if (!start) setStart(e.timeStamp);
                setPick(w.id);
              }}
              className={cx(
                "h-10 rounded-xl border px-3 text-left text-[14px] font-semibold transition",
                matched.has(w.id) ? "border-green/30 bg-green-50 text-green" : pick === w.id ? "border-ink bg-ink text-white" : "border-line hover:border-line-2",
              )}
            >
              {w.word}
            </button>
          ))}
        </div>
        <div className="grid gap-2">
          {defs.map((w) => (
            <motion.button
              key={w.id}
              animate={wrong === w.id ? { x: [0, -6, 6, -4, 4, 0] } : {}}
              disabled={matched.has(w.id)}
              onClick={(e) => choose(w.id, e.timeStamp)}
              className={cx("rounded-xl border px-3 py-2 text-left text-[13.5px] transition", matched.has(w.id) ? "border-green/30 bg-green-50 text-green" : wrong === w.id ? "border-red bg-red-50" : "border-line hover:border-line-2")}
            >
              {w.definition}
            </motion.button>
          ))}
        </div>
      </div>
    </Card>
  );
}

/* ───────── Word in context ───────── */

function highlightWord(text: string, word: string) {
  const stem = word.toLowerCase().split(" ")[0].replace(/(e|y)$/, "").slice(0, Math.max(4, word.length - 2));
  const re = new RegExp(`\\b(${stem.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}[a-z]*(?:\\s+${word.split(" ").slice(1).join("\\s+")})?)`, "i");
  const m = text.match(re);
  if (!m || m.index === undefined) return <>{text}</>;
  return (
    <>
      {text.slice(0, m.index)}
      <mark className="rounded bg-[#ffe58a] px-0.5 font-bold text-ink">{m[0]}</mark>
      {text.slice(m.index + m[0].length)}
    </>
  );
}

function Context({ words, record, onDone }: { words: Word[]; record: (id: string, good: boolean, a: "context") => Promise<void>; onDone: () => void }) {
  const order = useMemo(() => seeded(words, 3), [words]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const w = order[i];
  const options = useMemo(() => {
    if (!w) return [];
    const others = seeded(words.filter((x) => x.id !== w.id), i + 11).slice(0, 3);
    return seeded([w, ...others], i + 5);
  }, [w, words, i]);

  if (!w)
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <div className="font-display text-[44px] font-extrabold">
          {score}/{order.length}
        </div>
        <p className="mt-1 text-[14px] text-muted">Guessing meaning from context is exactly what Reading questions test — great practice for coherence and cohesion.</p>
        <Button
          className="mt-5"
          variant="dark"
          onClick={() => {
            setI(0);
            setScore(0);
            setPicked(null);
          }}
        >
          <RotateCcw size={15} /> Try again
        </Button>
      </Card>
    );

  const choose = (id: string) => {
    if (picked) return;
    setPicked(id);
    const ok = id === w.id;
    if (ok) setScore((s) => s + 1);
    record(w.id, ok, "context");
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex items-center justify-between text-[13px]">
        <span className="tabular font-semibold">
          Question {i + 1} / {order.length}
        </span>
        <span className="text-muted">Score {score}</span>
      </div>
      <Card className="p-6 sm:p-8">
        <div className="text-[12px] font-semibold uppercase tracking-widest text-muted">Read the text</div>
        <p className="mt-3 text-[17px] leading-[1.75]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
          {highlightWord(w.context, w.word)}
        </p>
        <div className="mt-6 text-[15px] font-bold">
          What does <span className="text-red">“{w.word}”</span> mean in this text?
        </div>
        <div className="mt-3 grid gap-2">
          {options.map((o, k) => {
            const state = picked ? (o.id === w.id ? "right" : o.id === picked ? "wrong" : "idle") : "idle";
            return (
              <button
                key={o.id}
                onClick={() => choose(o.id)}
                className={cx(
                  "flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-[14.5px] transition",
                  state === "right" ? "border-green bg-green-50" : state === "wrong" ? "border-red bg-red-50" : "border-line hover:border-line-2 hover:bg-paper",
                )}
              >
                <span className="font-display font-extrabold text-muted">{String.fromCharCode(65 + k)}</span>
                {o.definition}
              </button>
            );
          })}
        </div>
        {picked ? (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3">
            <div className="text-[13.5px]">
              <b>{w.word}</b> ({w.pos}) — {w.uz} · {w.ru}
              <div className="italic text-muted">“{w.example}”</div>
            </div>
            <Button
              variant="dark"
              size="sm"
              onClick={() => {
                setPicked(null);
                if (i + 1 >= order.length) onDone();
                setI((x) => x + 1);
              }}
            >
              Next <ArrowRight size={14} />
            </Button>
          </motion.div>
        ) : null}
      </Card>
    </div>
  );
}

/* ───────── Sentences with IELTS-style rating ───────── */

function Sentences({ words, initial }: { words: Word[]; initial: Sentence[] }) {
  const [wordId, setWordId] = useState(words[0]?.id ?? "");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState(initial);
  const w = words.find((x) => x.id === wordId);
  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    const r = await post({ action: "sentence", wordId, sentence: text });
    setList((l) => [{ id: r.id, wordId, sentence: text.trim(), band: r.band, feedback: r.feedback, createdAt: new Date().toISOString() }, ...l]);
    setText("");
    setBusy(false);
  };
  const avg = list.length ? list.reduce((a, s) => a + s.band, 0) / list.length : null;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Card className="p-5">
        <div className="text-[14px] font-bold">Use a word in your own sentence</div>
        <p className="mt-0.5 text-[12.5px] text-muted">You get an IELTS-style estimate with tips. Example: “The new rule has been implemented.” → about 5.5.</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {words.map((x) => (
            <button key={x.id} onClick={() => setWordId(x.id)} className={cx("rounded-lg border px-2.5 py-1 text-[13px] font-semibold", x.id === wordId ? "border-ink bg-ink text-white" : "border-line hover:border-line-2")}>
              {x.word}
            </button>
          ))}
        </div>
        {w ? (
          <div className="mt-4 rounded-xl bg-paper px-4 py-3 text-[13.5px]">
            <b>{w.word}</b> — {w.definition}
            {w.collocations.length ? <div className="mt-1 text-[12.5px] text-muted">Collocations: {w.collocations.join(" · ")}</div> : null}
          </div>
        ) : null}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          }}
          placeholder={`Write a sentence with “${w?.word ?? ""}”…`}
          className="mt-3 h-28 w-full resize-none rounded-xl border border-line-2 bg-card p-3 text-[15px] outline-none focus:border-ink"
        />
        <Button onClick={submit} disabled={busy || !text.trim()} className="mt-3 w-full">
          {busy ? "Rating…" : "Rate my sentence"}
        </Button>
      </Card>
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <div className="text-[14px] font-bold">My sentences</div>
          {avg !== null ? (
            <span className="text-[12.5px] text-muted">
              average <b className="text-ink">{avg.toFixed(1)}</b>
            </span>
          ) : null}
        </div>
        <div className="thin-scroll max-h-[520px] divide-y divide-line overflow-y-auto">
          <AnimatePresence initial={false}>
            {list.map((s) => (
              <motion.div key={s.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">{words.find((x) => x.id === s.wordId)?.word}</div>
                    <div className="mt-0.5 text-[14.5px]">{s.sentence}</div>
                  </div>
                  <BandPill band={s.band} label="est." />
                </div>
                <ul className="mt-2 space-y-0.5 text-[12.5px] text-muted">
                  {s.feedback.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </AnimatePresence>
          {!list.length ? <div className="px-5 py-10 text-center text-[13px] text-muted">Your rated sentences will appear here.</div> : null}
        </div>
      </Card>
    </div>
  );
}
