"use client";
import { useEffect, useRef, useState } from "react";
import { BookOpen, FileText, Headphones, Mic, Play, Volume2 } from "lucide-react";

const TABS = ["Listening", "Reading", "Writing", "Speaking"] as const;
type Tab = (typeof TABS)[number];
/** One set (Lucide), one size and stroke; shown in front of the section that is open. */
const ICONS = { Listening: Headphones, Reading: BookOpen, Writing: FileText, Speaking: Mic };
const TURN = 4500;

/** What each screen shows, for screen readers (the drawn screen itself is hidden from them). */
const ALT: Record<Tab, string> = {
  Listening: "Example Listening screen: an audio player above notes with gaps to fill in.",
  Reading: "Example Reading screen: the passage on the left, True / False / Not given questions on the right.",
  Writing: "Example Writing screen: the task, a text editor and a word count.",
  Speaking: "Speaking practice: a microphone and a sound wave. The official IELTS Speaking test is with an examiner, not on a computer.",
};

/**
 * The section list and the laptop. The screen changes by itself until a section is chosen (click or arrow keys);
 * it waits while the pointer or focus is on it, while it is out of view, and never turns with reduced motion.
 */
export function HeroLaptop({ children }: { children: React.ReactNode }) {
  const [tab, setTab] = useState<Tab>("Listening");
  const [auto, setAuto] = useState(true);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!auto || !el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let seen = true;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(el);
    // the first turn waits until the lid is open and the screen is on
    let ready = false;
    const first = setTimeout(() => (ready = true), 3000);
    const id = setInterval(() => {
      if (!ready || still.matches || !seen || document.hidden || el.matches(":hover") || el.querySelector(":focus-visible")) return;
      setTab((t) => TABS[(TABS.indexOf(t) + 1) % TABS.length]);
    }, TURN);
    return () => {
      clearInterval(id);
      clearTimeout(first);
      io.disconnect();
    };
  }, [auto]);

  // the whole laptop leans a little towards the cursor (mouse only)
  const lean = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--ry", `${(((e.clientX - b.left) / b.width - 0.5) * 9).toFixed(2)}deg`);
  };

  const choose = (t: Tab) => {
    setAuto(false);
    setTab(t);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const i = TABS.indexOf(tab), n = TABS.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    choose(TABS[to]);
    document.getElementById(`m-tab-${TABS[to]}`)?.focus();
  };

  return (
    <div ref={root}>
      {/* the button and the section list: one row on desktop, so the whole laptop fits on the first screen */}
      <div className="m-row">
      {children}
      <div role="tablist" aria-label="IELTS sections" className="m-tabs" onKeyDown={onKey}>
        {TABS.map((t) => {
          const Icon = ICONS[t];
          return (
          <button key={t} type="button" role="tab" id={`m-tab-${t}`} aria-selected={t === tab} aria-controls={`m-panel-${t}`} tabIndex={t === tab ? 0 : -1} onClick={() => choose(t)} className="m-tab">
            <span className="m-ico" aria-hidden><Icon size={16} strokeWidth={2.25} /></span>
            {t}
          </button>
          );
        })}
      </div>
      </div>
      <div className="m-stage" onPointerMove={lean} onPointerLeave={(e) => e.currentTarget.style.setProperty("--ry", "0deg")}>
        <div className="m-lap">
          <div className="m-body3">
          <div className="m-lid">
            <span className="m-lid-back" aria-hidden />
            <div className="m-lid-front">
            <span className="m-cam" aria-hidden />
            <div className="m-screen l-paper">
              {TABS.map((t) => (
                <div key={t} role="tabpanel" id={`m-panel-${t}`} aria-labelledby={`m-tab-${t}`} data-on={t === tab || undefined} className="m-panel">
                  <p className="sr-only">{ALT[t]}</p>
                  <div className="m-ui" aria-hidden>{SCREENS[t]}</div>
                </div>
              ))}
            </div>
            </div>
          </div>
          <Deck />
          </div>
        </div>
      </div>
    </div>
  );
}

/** [label, width] for each key, back row first. */
const KEYS: [string, number][][] = [
  [["esc", 1.5], ...Array.from({ length: 12 }, (_, i): [string, number] => [`F${i + 1}`, 1]), ["", 1]],
  [..."`1234567890-=".split("").map((k): [string, number] => [k, 1]), ["delete", 1.5]],
  [["tab", 1.5], ..."QWERTYUIOP[]\\".split("").map((k): [string, number] => [k, 1])],
  [["caps", 1.75], ..."ASDFGHJKL;'".split("").map((k): [string, number] => [k, 1]), ["return", 1.75]],
  [["shift", 2.25], ..."ZXCVBNM,./".split("").map((k): [string, number] => [k, 1]), ["shift", 2.25]],
  [["fn", 1], ["ctrl", 1], ["alt", 1], ["cmd", 1.25], ["", 5.25], ["cmd", 1.25], ["alt", 1], ["◂", 1], ["▴", 1], ["▸", 1]],
];

/** The lower half: hinge, speakers, keyboard, trackpad and the front edge with its thumb notch. */
function Deck() {
  return (
    <div className="m-deck" aria-hidden>
      <span className="m-hinge" />
      <span className="m-speaker" />
      <div className="m-keys">
        {KEYS.map((row, i) => (
          <div key={i}>{row.map(([k, w], j) => <span key={j} style={{ flexGrow: w }}>{k}</span>)}</div>
        ))}
      </div>
      <span className="m-speaker" />
      <span className="m-pad" />
      <span className="m-front" />
    </div>
  );
}

function Exam({ name, part, time, nav, children }: { name: string; part: string; time: string; nav: string[]; children: React.ReactNode }) {
  return (
    <>
      <div className="m-bar">
        <b>{name}</b>
        <span>{part}</span>
        <span className="m-time">{time}</span>
      </div>
      <div className="m-body">{children}</div>
      <div className="m-nav">
        {nav.map((n, i) => <span key={n} data-now={i === 0 || undefined}>{n}</span>)}
      </div>
    </>
  );
}

const Gap = ({ n, children }: { n: number; children?: React.ReactNode }) => <span className="m-gap">{children ?? <i>{n}</i>}</span>;

/** All exam text here is our own, written for this picture. */
const NOTES = [
  <>First lesson: <Gap n={1}>Tuesday</Gap></>,
  <>Price for a month: £ <Gap n={2}>35<em className="m-caret" /></Gap></>,
  <>Meet the teacher at the <Gap n={3} /></>,
  <>Every student must bring a <Gap n={4} /></>,
];
const CLAIMS: [string, number][] = [
  ["The first roof garden was built by the city.", 1],
  ["Bees find more kinds of flowers in cities.", 0],
  ["City honey costs more than farm honey.", -1],
];
const ESSAY =
  "Many people now work from home for part of the week. In my view, this change brings more benefits than problems. Firstly, workers save the time they once spent travelling, so they can rest or be with their families.";
const WORDS = ESSAY.split(/\s+/).length;
const WAVE = [22, 38, 30, 56, 72, 44, 64, 90, 58, 76, 100, 70, 48, 82, 62, 94, 54, 74, 40, 60, 34, 46, 26, 18];

const SCREENS: Record<Tab, React.ReactNode> = {
  Listening: (
    <Exam name="Listening" part="Part 1" time="29:12 left" nav={["1", "2", "3", "4"]}>
      <div className="m-audio">
        <span className="m-play"><Play fill="currentColor" /></span>
        <span className="m-track"><span /></span>
        <span className="m-num">01:24 / 05:40</span>
        <Volume2 className="m-vol" />
      </div>
      <p className="m-rule"><b>Questions 1–4</b> Complete the notes. Write one word and/or a number.</p>
      <h3>Swimming club</h3>
      <ul className="m-notes">{NOTES.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </Exam>
  ),
  Reading: (
    <Exam name="Reading" part="Passage 1" time="58:40 left" nav={["1", "2", "3"]}>
      <div className="m-split">
        <div>
          <h3>Bees in the city</h3>
          <p>In recent years, bees have found a new home on the roofs of tall buildings. The first roof garden was planted by a small group of neighbours.</p>
          <p><u>Parks and balconies offer a wider choice of flowers</u> than large farms, where often only one crop is grown.</p>
          <p className="m-wide">Because something is in bloom from spring to autumn, city bees can feed for more months of the year. Some schools now keep hives, and children help to look after them.</p>
        </div>
        <div>
          <p className="m-rule"><b>Questions 1–3</b> <span className="m-wide-in">Do the statements agree with the passage?</span></p>
          {CLAIMS.map(([q, a], i) => (
            <div key={q} className="m-q">
              <p><b>{i + 1}</b> {q}</p>
              <span className="m-opts">{["True", "False", "Not given"].map((o, k) => <span key={o} data-on={k === a || undefined}>{o}</span>)}</span>
            </div>
          ))}
        </div>
      </div>
    </Exam>
  ),
  Writing: (
    <Exam name="Writing" part="Task 2" time="38:05 left" nav={["Task 2", "Task 1"]}>
      <div className="m-split m-write">
        <div>
          <p className="m-rule"><b>Writing Task 2</b> <span className="m-wide-in">Write at least 250 words.</span></p>
          <p>More people work from home than in the past.</p>
          <p><b>Do the advantages of this outweigh the disadvantages?</b></p>
          <p className="m-wide">Give reasons for your answer and include any relevant examples.</p>
        </div>
        <div className="m-editor">
          <p>{ESSAY}<em className="m-caret" /></p>
          <span className="m-count">Words: <b>{WORDS}</b></span>
        </div>
      </div>
    </Exam>
  ),
  Speaking: (
    <div className="m-speak">
      <span className="m-mic"><Mic /></span>
      <span className="m-wave">{WAVE.map((h, i) => <i key={i} style={{ height: `${h}%`, ["--i" as string]: i }} />)}</span>
      <b>Speaking practice</b>
      <p>The official Speaking test is with an examiner, not on a computer.</p>
    </div>
  ),
};
