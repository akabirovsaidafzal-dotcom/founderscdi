"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, MousePointer2, PenLine, RotateCcw, X } from "lucide-react";

type Key = "TRUE" | "FALSE" | "NOT GIVEN";
const KEYS: Key[] = ["TRUE", "FALSE", "NOT GIVEN"];
const QS: { q: string; key: Key; why: string }[] = [
  { q: "Tea was discovered in China.", key: "TRUE", why: "The first sentence says exactly this." },
  { q: "The emperor was asleep when the leaves fell.", key: "FALSE", why: "He was boiling water, so he was awake." },
  { q: "The emperor drank tea every day afterwards.", key: "NOT GIVEN", why: "The text never says what he did later." },
];
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Red points fly from one element to another (Web Animations, transform and opacity only). */
function fly(host: HTMLElement, from: Element, to: Element) {
  if (calm()) return;
  const h = host.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const x0 = a.left - h.left + a.width / 2, y0 = a.top - h.top + a.height / 2;
  const x1 = b.left - h.left + b.width / 2, y1 = b.top - h.top + b.height / 2;
  for (let i = 0; i < 9; i++) {
    const dot = document.createElement("i");
    dot.className = "h-dot";
    host.appendChild(dot);
    const sx = (i - 4) * 14, up = -70 - (i % 3) * 34;
    dot.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(.3)`, opacity: 0 },
        { transform: `translate(${x0 + sx}px, ${y0 - 22}px) scale(1.2)`, opacity: 1, offset: 0.2 },
        { transform: `translate(${(x0 + x1) / 2 + sx}px, ${Math.min(y0, y1) + up}px) scale(1)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${x1}px, ${y1}px) scale(.4)`, opacity: 0.9 },
      ],
      { duration: 720, delay: i * 28, easing: "cubic-bezier(.45,0,.4,1)", fill: "both" },
    ).onfinish = () => dot.remove();
  }
}

/** Paper scraps when the ticket is torn off. */
function scraps(host: HTMLElement, at: Element) {
  if (calm()) return;
  const h = host.getBoundingClientRect(), a = at.getBoundingClientRect();
  for (let i = 0; i < 26; i++) {
    const bit = document.createElement("i");
    bit.className = "h-scrap";
    bit.style.background = ["#fff", "#ff2a2a", "#fff", "#1b1b1e"][i % 4];
    host.appendChild(bit);
    const x = a.left - h.left, y = a.top - h.top + (a.height * i) / 26;
    const dx = (Math.random() - 0.45) * 460, dy = -60 - Math.random() * 190;
    bit.animate(
      [
        { transform: `translate(${x}px, ${y}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x + dx * 0.7}px, ${y + dy}px) rotate(${dx}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${x + dx}px, ${y + 230}px) rotate(${dx * 3}deg)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.5,1)", fill: "both" },
    ).onfinish = () => bit.remove();
  }
}

/**
 * The ticket and the question window. A pointer answers the first question by itself so visitors see that it works;
 * the moment they touch the window it is theirs. A demo: nothing is saved, no points are given.
 */
export function HeroPlay({ goal }: { goal: string }) {
  const [given, setGiven] = useState<Key[]>([]);
  const [showing, setShowing] = useState(0);
  const [mine, setMine] = useState(false);
  const [ghost, setGhost] = useState<"off" | "move" | "press">("off");
  const host = useRef<HTMLDivElement>(null);
  const stub = useRef<HTMLDivElement>(null);
  const right = given.map((g, i) => g === QS[i].key);
  const score = right.filter(Boolean).length;
  const over = showing >= QS.length;
  const won = over && score === QS.length;
  const cur = QS[showing];
  const answer = given[showing];
  const ok = answer !== undefined && answer === cur?.key;

  const reply = (i: number, k: Key) => {
    setGiven((g) => (g.length === i ? [...g, k] : g));
    if (k !== QS[i].key || !host.current) return;
    const from = host.current.querySelector(`[data-key="${k}"]`);
    const to = host.current.querySelectorAll("[data-slot]")[i];
    if (from && to) fly(host.current, from, to);
  };
  const next = () => {
    const last = showing === QS.length - 1;
    setShowing(showing + 1);
    if (last && score === QS.length && host.current && stub.current) scraps(host.current, stub.current);
  };

  useEffect(() => {
    if (mine || calm()) return;
    const t = [
      window.setTimeout(() => setGhost("move"), 2600),
      window.setTimeout(() => setGhost("press"), 3700),
      window.setTimeout(() => reply(0, "TRUE"), 3850),
      window.setTimeout(() => setGhost("off"), 4700),
      window.setTimeout(() => setShowing((s) => (s === 0 ? 1 : s)), 6900),
    ];
    return () => t.forEach(clearTimeout);
  }, [mine]);
  const take = () => {
    if (mine) return;
    setMine(true);
    setGhost("off");
  };

  return (
    <div ref={host} className="h-play relative grid grid-cols-[minmax(0,1fr)] items-center gap-7 md:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] xl:gap-10">
      {/* the free-seat ticket */}
      <div className="h-ticket-in relative z-10" data-ticket>
        <div className="h-ticket l-paper" data-won={won || undefined}>
          <div className="h-main flex min-w-0 flex-1 flex-col p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 text-[12.5px] font-bold">
              <span className="flex items-center gap-2"><img src="/brand/mark-red.png" alt="" width={16} height={17} /> Founders CDI</span>
              <span className="text-ink-2">Admit one</span>
            </div>
            <div className="mt-4 text-balance font-display text-[clamp(26px,7.4vw,36px)] font-extrabold leading-none tracking-[-0.035em] md:text-[clamp(25px,2.5vw,38px)]">Official IELTS exam seat</div>
            <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-2 text-[12.5px]">
              <div><dt className="text-ink-2">Price</dt><dd className="tabular font-bold">{goal} IELTSPoints</dd></div>
              <div><dt className="text-ink-2">Paid by</dt><dd className="font-bold">Founders</dd></div>
            </dl>
            <div className="mt-auto flex items-center gap-2.5 pt-6">
              {QS.map((_, i) => (
                <span key={i} className="h-slot" data-slot data-on={right[i] || undefined}>{right[i] ? <Check size={21} strokeWidth={3.5} aria-hidden /> : i + 1}</span>
              ))}
              <span className="ml-1 text-[12.5px] leading-snug text-ink-2">{score ? `${score} of 3 stamped` : "Answer 3 questions to stamp it"}</span>
            </div>
          </div>
          <div ref={stub} className="h-stub" aria-hidden><span>Free seat</span></div>
        </div>
        {/* pop-up: a word card tucked behind the ticket's corner */}
        <div className="absolute -bottom-9 left-5 z-20 hidden sm:block" data-depth="30" aria-hidden>
          <div className="h-pop" style={{ ["--d" as string]: "1.15s", ["--rot" as string]: "-5deg" }}>
            <div className="h-card"><b className="font-display text-[19px] font-extrabold tracking-[-0.03em]">sustainable</b><span className="ml-2 text-[13px] text-ink-2">barqaror · устойчивый</span></div>
          </div>
        </div>
      </div>

      {/* pop-up: the working question window */}
      <div className="relative z-20" data-depth="-22" onPointerDown={take} onFocus={take}>
        <div className="h-pop" style={{ ["--d" as string]: ".6s", ["--rot" as string]: "2deg" }}>
          <div className="h-window l-paper">
            <div className="h-bar"><span>{mine || !given.length ? "Try it: Reading" : "Your turn: Reading"}</span><span className="tabular">{Math.min(showing + 1, 3)} / 3</span></div>
            {over ? (
              <div className="p-4 sm:p-5">
                <p className="font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em]">{score} of 3 correct</p>
                <p className="mt-2 text-[14.5px] leading-relaxed text-ink-2">{won ? "Ticket stamped. Now try a full Reading test with the real timer." : "This question type is worth practising. Start with one free test."}</p>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <Link href="/login?tab=register" className="h-next">Start practising <ArrowRight size={15} aria-hidden /></Link>
                  <button type="button" onClick={() => { setGiven([]); setShowing(0); }} className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-semibold text-ink-2 hover:text-ink"><RotateCcw size={14} aria-hidden /> Again</button>
                </div>
              </div>
            ) : (
              <div className="p-4 sm:p-5">
                <p className="text-[13.5px] leading-relaxed text-ink-2">Tea was discovered in China in 2737 BC. Emperor Shen Nong was boiling water when leaves blew into his pot.</p>
                <p className="mt-3 text-[16px] font-bold leading-snug">{cur.q}</p>
                <div className="relative mt-3 flex flex-wrap gap-2">
                  {KEYS.map((k) => (
                    <button key={k} type="button" data-key={k} aria-disabled={answer !== undefined} onClick={() => answer === undefined && reply(showing, k)} className="h-key" data-state={answer === undefined ? undefined : k === cur.key ? "ok" : k === answer ? "bad" : "off"}>{k}</button>
                  ))}
                  <MousePointer2 className="h-ghost" data-ghost={ghost} size={30} fill="#1f2023" stroke="#fff" strokeWidth={1.6} aria-hidden />
                </div>
                <div className="mt-3 flex min-h-11 items-center justify-between gap-3 text-[13px]" aria-live={mine ? "polite" : "off"}>
                  {answer === undefined ? (
                    <span className="text-ink-2">Pick an answer</span>
                  ) : (
                    <>
                      <span className="flex items-start gap-1.5">
                        {ok ? <Check size={15} strokeWidth={3} className="mt-0.5 shrink-0 text-ok" aria-label="Correct." /> : <X size={15} strokeWidth={3} className="mt-0.5 shrink-0 text-bad" aria-label="Wrong." />}
                        {cur.why}
                      </span>
                      <button type="button" className="h-next" onClick={next}>{showing === 2 ? "Result" : "Next"}</button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        {/* pop-up: a checked essay */}
        <div className="absolute -bottom-12 right-2 hidden md:block" data-depth="-20" aria-hidden>
          <div className="h-pop" style={{ ["--d" as string]: "1.4s", ["--rot" as string]: "-3deg" }}>
            <div className="h-card h-card-dark flex items-center gap-2.5"><PenLine size={17} className="text-[#ff5a5a]" /><span className="text-[13.5px]">Example essay</span><b className="font-display text-[19px] font-extrabold">Band 7.0</b></div>
          </div>
        </div>
      </div>
    </div>
  );
}
