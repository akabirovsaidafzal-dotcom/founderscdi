"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check, Headphones, Volume2, X } from "lucide-react";
import { cx } from "@/components/ui";

/*
 * Placement check: 12 questions, 3 per area (Reading, Listening, Writing, Vocabulary).
 * Adaptive per area: start at B2; a right answer moves up a level, a wrong one moves down.
 * The band estimate is the mean of the levels answered, a band lower for each miss. Transparent,
 * no AI. Listening uses the browser's own voice (speechSynthesis), with the text as a fallback.
 * Only the four band estimates are kept: no answers, recordings or personal data are stored.
 */

export type PlacementArea = "reading" | "listening" | "writing" | "vocabulary";
export type PlacementResult = Record<PlacementArea, number>;
type Item = { prompt: string; text?: string; options: string[]; answer: number };

const LEVEL_BAND = [5, 6, 7]; // B1, B2, C1
const LEVEL_NAME = ["B1", "B2", "C1"];
const PER_AREA = 3;
const ORDER: PlacementArea[] = ["vocabulary", "reading", "listening", "writing"];
const AREA_TITLE: Record<PlacementArea, string> = { reading: "Reading", listening: "Listening", writing: "Writing", vocabulary: "Vocabulary" };

/** Two items per level so a student who moves back to a level gets a new question. */
const BANK: Record<PlacementArea, Item[][]> = {
  vocabulary: [
    [
      { prompt: "Choose the word that fits.", text: "I can't ___ the noise from the street. It's too loud.", options: ["stand", "stay", "stop", "store"], answer: 0 },
      { prompt: "Choose the word that fits.", text: "She was ___ about her exam results, so she couldn't sleep.", options: ["anxious", "angry", "ancient", "annual"], answer: 0 },
    ],
    [
      { prompt: "Choose the word that fits.", text: "The new policy had a significant ___ on small businesses.", options: ["impact", "import", "impulse", "income"], answer: 0 },
      { prompt: "Choose the word that fits.", text: "Many cities are trying to ___ air pollution by limiting traffic.", options: ["reduce", "remove", "refuse", "relax"], answer: 0 },
    ],
    [
      { prompt: "Choose the word that fits.", text: "The evidence was ___: no reasonable person could doubt it.", options: ["compelling", "complacent", "compliant", "complementary"], answer: 0 },
      { prompt: "Choose the word that fits.", text: "His argument was undermined by several ___ in the data.", options: ["discrepancies", "dispositions", "distinctions", "disclosures"], answer: 0 },
    ],
  ],
  reading: [
    [
      { prompt: "Read and answer.", text: "The library opens at 9 a.m. on weekdays and at 11 a.m. on Saturdays. It is closed on Sundays.\n\nWhen can you visit on Saturday morning?", options: ["From 9 a.m.", "From 11 a.m.", "It is closed", "Only in the afternoon"], answer: 1 },
      { prompt: "Read and answer.", text: "Tom wanted to buy a bike, but it cost more than he had saved. He decided to work at a café during the summer.\n\nWhy did Tom take a summer job?", options: ["He liked cafés", "He needed more money", "His bike was broken", "His friends worked there"], answer: 1 },
    ],
    [
      { prompt: "True, False or Not Given?", text: "Urban gardens are becoming popular in many cities. Supporters say they improve air quality and bring neighbours together, although critics point out that the land could be used for housing.\n\nStatement: Critics believe urban gardens make air quality worse.", options: ["True", "False", "Not Given"], answer: 2 },
      { prompt: "True, False or Not Given?", text: "The museum was founded in 1920 by a group of local teachers. Today it receives more than 200,000 visitors a year, most of them school groups.\n\nStatement: Most visitors today come with their school.", options: ["True", "False", "Not Given"], answer: 0 },
    ],
    [
      { prompt: "Choose the best summary.", text: "While automation has eliminated many routine jobs, it has simultaneously generated demand for roles that require judgement and creativity. The net effect on employment therefore depends less on technology itself than on how quickly workers can retrain.", options: ["Automation always destroys jobs", "Retraining speed decides automation's effect on jobs", "Creative jobs are disappearing", "Technology has no effect on employment"], answer: 1 },
      { prompt: "What does the writer imply?", text: "Few would dispute that the bridge is an engineering marvel; whether it was worth the cost, given the city's crumbling schools, is another matter entirely.", options: ["The bridge was badly built", "The money might have been better spent", "Schools caused the bridge's cost", "Everyone disliked the bridge"], answer: 1 },
    ],
  ],
  listening: [
    [
      { prompt: "Listen, then answer: what time does the train leave?", text: "The next train to Samarkand leaves at a quarter past ten from platform three.", options: ["10:00", "10:15", "10:30", "3:00"], answer: 1 },
      { prompt: "Listen, then answer: what does the speaker want?", text: "Excuse me, could I have a large coffee with milk, but no sugar, please?", options: ["Tea with sugar", "Coffee with milk, no sugar", "Black coffee", "Coffee with sugar"], answer: 1 },
    ],
    [
      { prompt: "Listen, then answer: why was the meeting moved?", text: "We've had to move Thursday's meeting to Friday morning, because the manager will be at a conference on Thursday.", options: ["The room was booked", "The manager is away on Thursday", "Friday is a holiday", "Too few people could come"], answer: 1 },
      { prompt: "Listen, then answer: how much is the course in total?", text: "The course costs two hundred dollars, plus a fifty-dollar registration fee that you pay only once.", options: ["$200", "$250", "$150", "$50"], answer: 1 },
    ],
    [
      { prompt: "Listen, then answer: what is the speaker's main point?", text: "Although the survey suggests most residents support the new park, the sample was drawn almost entirely from the wealthier northern district, so we should be cautious about generalising.", options: ["Residents oppose the park", "The survey may not represent everyone", "The northern district is wealthy", "The park should be built immediately"], answer: 1 },
      { prompt: "Listen, then answer: what does the researcher conclude?", text: "Contrary to our initial hypothesis, students who studied in shorter, spaced sessions outperformed those who studied for the same total time in a single block.", options: ["Long sessions work best", "Spaced, shorter sessions work better", "Total time does not matter", "The hypothesis was confirmed"], answer: 1 },
    ],
  ],
  writing: [
    [
      { prompt: "Which sentence is correct?", options: ["She don't like coffee.", "She doesn't like coffee.", "She not like coffee.", "She doesn't likes coffee."], answer: 1 },
      { prompt: "Which sentence is correct?", options: ["I have been to London last year.", "I went to London last year.", "I go to London last year.", "I was go to London last year."], answer: 1 },
    ],
    [
      { prompt: "Which sentence links the ideas best?", options: ["Prices rose. Sales fell. However, profits were stable.", "Although prices rose, profits remained stable because costs fell.", "Prices rose, and so profits, and costs fell.", "Prices rose because profits remained stable."], answer: 1 },
      { prompt: "Which is the best opening for an IELTS essay?", options: ["In this essay I will write about cars.", "Cars are good and bad.", "The rapid growth in car ownership has raised concerns about pollution and congestion.", "Today, everybody knows everything about cars."], answer: 2 },
    ],
    [
      { prompt: "Which sentence is the most precise and formal?", options: ["Lots of people think the government should do more stuff.", "It is widely argued that governments should invest more in public transport.", "Everyone says governments must do things.", "Government is having to doing more for transport."], answer: 1 },
      { prompt: "Which sentence uses a concession correctly?", options: ["Despite of the cost, the plan was approved.", "Despite the high cost, the plan was approved.", "Despite the cost was high, the plan was approved.", "Although of the high cost, the plan was approved."], answer: 1 },
    ],
  ],
};

type Answer = { area: PlacementArea; level: number; correct: boolean };

/** Stable option order per question (seeded by its text), so the right answer is never in a predictable place. */
function shuffled(item: Item) {
  let h = 2166136261;
  for (const c of item.prompt + (item.text ?? "") + item.options.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const order = item.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Band estimate per area: the mean of the levels asked, minus one band for each miss, to the nearest half band. */
export function estimateBands(answers: Answer[]): PlacementResult {
  const out = {} as PlacementResult;
  for (const a of ORDER) {
    const list = answers.filter((x) => x.area === a);
    if (!list.length) continue;
    const mean = list.reduce((s, x) => s + LEVEL_BAND[x.level] - (x.correct ? 0 : 1), 0) / list.length;
    out[a] = Math.max(4, Math.min(8, Math.round(mean * 2) / 2));
  }
  return out;
}

export function PlacementCheck({ onDone, onSkip }: { onDone: (r: PlacementResult) => void; onSkip: () => void }) {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const idx = answers.length;
  const area = ORDER[Math.floor(idx / PER_AREA)];
  const level = useMemo(() => {
    if (!area) return 1;
    let l = 1;
    for (const a of answers.filter((x) => x.area === area)) l = Math.max(0, Math.min(2, l + (a.correct ? 1 : -1)));
    return l;
  }, [answers, area]);
  const seenAtLevel = answers.filter((x) => x.area === area && x.level === level).length;
  const item = area ? BANK[area][level][seenAtLevel % 2] : null;
  const total = ORDER.length * PER_AREA;

  useEffect(() => {
    if (idx === total) onDone(estimateBands(answers));
  }, [idx, total, answers, onDone]);

  if (!item || !area) return null;
  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    setTimeout(() => {
      setAnswers((a) => [...a, { area, level, correct: i === item.answer }]);
      setPicked(null);
    }, 650);
  };

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">
          {AREA_TITLE[area]} · question {idx + 1} of {total}
        </div>
        <button type="button" onClick={onSkip} className="min-h-11 rounded-xl px-3 text-[13px] font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
          Skip the check
        </button>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={idx}>
        <motion.div className="h-full rounded-full bg-red" initial={false} animate={{ width: `${(idx / total) * 100}%` }} transition={{ type: "spring", stiffness: 160, damping: 24 }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={idx} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ type: "spring", stiffness: 260, damping: 26 }} className="mt-5 rounded-2xl border border-line bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold">{item.prompt}</h2>
            <span className="shrink-0 rounded-full bg-paper-2 px-2.5 py-0.5 text-[11.5px] font-semibold text-muted">{LEVEL_NAME[level]}</span>
          </div>
          {area === "listening" && item.text ? <Listen text={item.text} /> : item.text ? <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed">{item.text}</p> : null}
          <div className="mt-4 grid gap-2" role="radiogroup" aria-label={item.prompt}>
            {shuffled(item).map((i) => {
              const o = item.options[i];
              const state = picked === null ? null : i === item.answer ? "right" : i === picked ? "wrong" : null;
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={picked === i}
                  onClick={() => choose(i)}
                  className={cx(
                    "flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-[14.5px] transition-[background-color,border-color] duration-200",
                    state === "right" ? "border-ok-line bg-ok-bg" : state === "wrong" ? "border-bad-line bg-bad-bg" : "border-line bg-card hover:border-line-2",
                  )}
                >
                  {o}
                  {state === "right" ? <Check size={16} className="shrink-0 text-ok" /> : state === "wrong" ? <X size={16} className="shrink-0 text-bad" /> : null}
                </button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
      <p className="mt-3 text-[12.5px] text-muted">About 4 minutes. We keep only your four level estimates, not your answers.</p>
    </div>
  );
}

/** Reads the line aloud with the browser's voice; the text can be shown if audio is not available. */
function Listen({ text }: { text: string }) {
  const [show, setShow] = useState(false);
  const [can, setCan] = useState(true);
  const play = () => {
    // no voice in this browser: show the text instead
    if (!("speechSynthesis" in window)) {
      setCan(false);
      return setShow(true);
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" onClick={play} className="flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-[14px] font-semibold text-white">
        {can ? <Volume2 size={16} /> : <Headphones size={16} />} {can ? "Play" : "Audio unavailable"}
      </button>
      <button type="button" onClick={() => setShow((s) => !s)} className="min-h-11 rounded-xl px-3 text-[13px] font-semibold text-muted hover:text-ink">
        {show ? "Hide text" : "Show text"}
      </button>
      {show ? <p className="basis-full rounded-xl bg-paper-2 px-3 py-2 text-[14px] leading-relaxed">{text}</p> : null}
    </div>
  );
}
