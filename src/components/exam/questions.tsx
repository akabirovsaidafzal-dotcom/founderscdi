"use client";

import { Fragment } from "react";
import { Check, Search, X, Minus, Play } from "lucide-react";
import type { Answers, Question, QuestionGroup } from "@/lib/tests/types";
import { AnnotText, Rich, inline, type Layer } from "./annotate";

export type ReviewItem = {
  isCorrect: boolean;
  correct: string;
  given: string;
  note?: string;
  explanation?: string;
  keywords?: string[];
  hasEvidence?: boolean;
  /** per-number results for MCQ multiple */
  multi?: { number: number; isCorrect: boolean; given: string; correct: string }[];
};

export type GroupProps = {
  group: QuestionGroup;
  answers: Answers;
  setAnswer: (qid: string, v: string | string[]) => void;
  review?: Record<string, ReviewItem>;
  activeQ?: string | null;
  onFocusQ?: (qid: string) => void;
  onEvidence?: (qid: string) => void;
  flags?: Set<string>;
  /** Listening analysis: play the audio from where this answer is heard. */
  listen?: Listen;
};
export type Listen = { play: (qid: string) => void; label: (qid: string) => string | null; now: string | null };

const nums = (q: Question) => q.numbers ?? [q.number];

export function groupRange(g: QuestionGroup) {
  const all = g.questions.flatMap(nums);
  const a = Math.min(...all);
  const b = Math.max(...all);
  return a === b ? `Question ${a}` : `Questions ${a}–${b}`;
}

/** Keyword underline layers for a stem (review mode only). */
function kwLayers(text: string, kws?: string[]): Layer[] {
  if (!kws?.length) return [];
  const out: Layer[] = [];
  const lower = text.toLowerCase();
  for (const k of kws) {
    const i = lower.indexOf(k.toLowerCase());
    if (i >= 0) out.push({ start: i, end: i + k.length, className: "kw", title: "Key word" });
  }
  return out;
}

export function GroupView(p: GroupProps) {
  const { group: g } = p;
  return (
    <section className="mb-10" aria-label={groupRange(g)}>
      <h3 className="mb-1 text-[17px] font-bold">{groupRange(g)}</h3>
      {g.instruction ? <Rich text={g.instruction} className="exam-text mb-3 text-[15px] leading-relaxed" /> : null}
      {g.title ? <div className="mb-3 text-center text-[16px] font-bold">{g.title}</div> : null}
      {g.imageUrl && g.render !== "MAP_LABELING" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={g.imageUrl} alt="" className="mx-auto mb-4 max-h-[420px] w-auto max-w-full rounded border border-[#e2dfdb]" />
      ) : null}
      <Body {...p} />
    </section>
  );
}

function Body(p: GroupProps) {
  switch (p.group.render) {
    case "TFNG":
    case "YNNG":
      return <ChoiceList {...p} choices={p.group.render === "TFNG" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"]} />;
    case "MCQ_SINGLE":
      return <Mcq {...p} />;
    case "MCQ_MULTIPLE":
      return <McqMulti {...p} />;
    case "MATCHING":
      return <Matching {...p} />;
    case "MAP_LABELING":
      return <MapGrid {...p} />;
    case "TABLE_COMPLETION":
      return <TableCompletion {...p} />;
    case "FLOW_CHART":
      return <FlowChart {...p} />;
    default:
      return <Completion {...p} />;
  }
}

/* ───────── shared bits ───────── */

function QBox({ q, p, children }: { q: Question; p: GroupProps; children: React.ReactNode }) {
  const r = p.review?.[q.id];
  const active = p.activeQ === q.id;
  return (
    <div
      id={`q-${q.id}`}
      data-qid={q.id}
      onFocusCapture={() => p.onFocusQ?.(q.id)}
      onClick={() => p.onFocusQ?.(q.id)}
      className={`relative mb-5 scroll-mt-24 rounded-md transition-colors ${active && !p.review ? "q-active bg-[#eeecea] outline outline-1 outline-[#e2dfdb]" : ""} ${p.answers[q.id] ? "q-answered" : ""} ${p.review ? "pl-1" : ""}`}
    >
      {children}
      {r ? <ReviewLine r={r} q={q} onEvidence={p.onEvidence} listen={p.listen} /> : null}
      {p.flags?.has(q.id) && !p.review ? <span className="absolute -left-3 top-1 h-3 w-1.5 rounded bg-[#c70f0f]" title="Marked for review" /> : null}
    </div>
  );
}

function ReviewLine({ r, q, onEvidence, listen }: { r: ReviewItem; q: Question; onEvidence?: (id: string) => void; listen?: Listen }) {
  const cue = listen?.label(q.id) ?? null;
  const playing = listen?.now === q.id;
  const blank = !r.isCorrect && !r.given;
  const tone = r.isCorrect ? "var(--ok)" : blank ? "var(--skip-line)" : "var(--bad)";
  return (
    <div
      className="mt-3 overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgb(31_32_35/.04)]"
      style={{ fontFamily: "var(--font-onest), Arial, sans-serif", borderColor: r.isCorrect ? "var(--ok-line)" : blank ? "var(--skip-line)" : "var(--bad-line)" }}
    >
      <div className="flex">
        <div className="w-1 shrink-0" style={{ background: tone }} />
        <div className="min-w-0 flex-1 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-bold" style={{ background: tone, color: blank ? "#1f2023" : "#fff" }}>
              {r.isCorrect ? <Check size={12} strokeWidth={3} /> : blank ? <Minus size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}
              {r.isCorrect ? "Correct" : r.given ? "Incorrect" : "Not answered"}
            </span>
            {cue ? (
              <button
                onClick={() => listen!.play(q.id)}
                aria-label={`Listen from ${cue}`}
                className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold transition active:scale-95 ${playing ? "border-[#1f2023] bg-[#1f2023] text-white" : "border-[#e2dfdb] bg-[#eeecea] text-[#3a3b40] hover:bg-[#e2dfdb]"}`}
              >
                {playing ? <span className="eq-bars" aria-hidden><i /><i /><i /></span> : <Play size={11} fill="currentColor" />}
                {playing ? "Playing" : "Listen"} <span className="tabular font-medium opacity-70">{cue}</span>
              </button>
            ) : null}
            {r.hasEvidence && onEvidence ? (
              <button onClick={() => onEvidence(q.id)} className={`${cue ? "" : "ml-auto "}inline-flex items-center gap-1.5 rounded-full border border-[#e2dfdb] bg-[#eeecea] px-3 py-1 text-[12px] font-semibold text-[#3a3b40] transition hover:bg-[#e2dfdb] active:scale-95`}>
                <Search size={12} /> Show in text
              </button>
            ) : null}
          </div>
          {!r.isCorrect ? (
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <div className={`rounded-lg px-3 py-2 ${blank ? "bg-skip-bg" : "bg-bad-bg"}`}>
                <div className={`text-[10.5px] font-bold uppercase tracking-[0.12em] ${blank ? "text-skip" : "text-bad"}`}>Your answer</div>
                <div className="mt-0.5 text-[15px] font-semibold text-bad">{r.given ? <span className="line-through decoration-[1.5px]">{r.given}</span> : <span className="font-normal italic text-skip">left blank</span>}</div>
              </div>
              <div className="rounded-lg bg-ok-bg px-3 py-2">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ok">Correct answer</div>
                <div className="mt-0.5 text-[15px] font-extrabold text-ok">{r.correct}</div>
              </div>
            </div>
          ) : null}
          {r.note ? <div className="mt-2 text-[12.5px] font-semibold text-[#c70f0f]">⚠ {r.note}</div> : null}
          {r.explanation ? <Explain text={r.explanation} /> : null}
        </div>
      </div>
    </div>
  );
}

/** Explanations: **bold**, “quotes” in italics, and “Type: rule” headings emphasised. */
function Explain({ text }: { text: string }) {
  const m = text.match(/^([A-Z][^:]{2,40}):\s+([\s\S]*)$/);
  const body = m ? m[2] : text;
  const parts = body.split(/(\*\*[^*]+\*\*|“[^”]+”|"[^"]+")/g);
  return (
    <p className="mt-2.5 text-[13.5px] leading-[1.65] text-[#3a3b40]">
      {m ? <strong className="mr-1 text-[#1f2023]">{m[1]}:</strong> : null}
      {parts.map((p, i) =>
        p.startsWith("**") ? (
          <strong key={i} className="text-[#1f2023]">{p.slice(2, -2)}</strong>
        ) : /^[“"]/.test(p) ? (
          <em key={i} className="font-medium text-[#1f2023]">{p}</em>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </p>
  );
}

function Num({ n, flagged }: { n: number | string; flagged?: boolean }) {
  return <span className={`qnum ${flagged ? "!border-[#c70f0f]" : ""}`}>{n}</span>;
}

function Radio({ checked, disabled, onChange, label, letter, state }: { checked: boolean; disabled?: boolean; onChange: () => void; label: React.ReactNode; letter?: string; state?: "right" | "wrong" | null }) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-2.5 rounded px-2 py-1.5 text-[15px] ${disabled ? "cursor-default" : "hover:bg-black/[0.035]"} ${
        state === "right" ? "bg-ok-bg ring-1 ring-ok-line" : state === "wrong" ? "bg-bad-bg ring-1 ring-bad-line" : ""
      }`}
    >
      <input type="radio" className="mt-[5px] h-4 w-4 accent-[#1f2023]" checked={checked} disabled={disabled} onChange={onChange} />
      {letter ? <span className="w-5 shrink-0 font-bold">{letter}</span> : null}
      <span className="exam-text !text-[15px] !leading-snug">{label}</span>
    </label>
  );
}

/* ───────── TFNG / YNNG ───────── */

function ChoiceList(p: GroupProps & { choices: string[] }) {
  return (
    <>
      {p.group.questions.map((q) => {
        const v = p.answers[q.id] as string | undefined;
        const r = p.review?.[q.id];
        return (
          <QBox key={q.id} q={q} p={p}>
            <div className="q-stem mb-2 flex items-start gap-1 exam-text">
              <Num n={q.number} flagged={p.flags?.has(q.id)} />
              <AnnotText target={`q:${q.id}`} text={q.text} layers={kwLayers(q.text, r?.keywords)} />
            </div>
            <div className="ml-8">
              {p.choices.map((c) => (
                <Radio
                  key={c}
                  checked={v === c}
                  disabled={!!p.review}
                  onChange={() => p.setAnswer(q.id, c)}
                  label={c}
                  state={r ? (r.correct === c ? "right" : v === c ? "wrong" : null) : null}
                />
              ))}
            </div>
          </QBox>
        );
      })}
    </>
  );
}

/* ───────── Multiple choice ───────── */

function Mcq(p: GroupProps) {
  return (
    <>
      {p.group.questions.map((q) => {
        const v = p.answers[q.id] as string | undefined;
        const r = p.review?.[q.id];
        const opts = q.options ?? p.group.options ?? [];
        return (
          <QBox key={q.id} q={q} p={p}>
            <div className="q-stem mb-2 flex items-start gap-1 exam-text">
              <Num n={q.number} flagged={p.flags?.has(q.id)} />
              <AnnotText target={`q:${q.id}`} text={q.text} layers={kwLayers(q.text, r?.keywords)} />
            </div>
            <div className="ml-8">
              {opts.map((o) => (
                <Radio
                  key={o.id}
                  letter={o.id}
                  checked={v === o.id}
                  disabled={!!p.review}
                  onChange={() => p.setAnswer(q.id, o.id)}
                  label={o.text}
                  state={r ? (String(r.correct).split(/[ ,/]+/).includes(o.id) ? "right" : v === o.id ? "wrong" : null) : null}
                />
              ))}
            </div>
          </QBox>
        );
      })}
    </>
  );
}

function McqMulti(p: GroupProps) {
  const choose = p.group.choose ?? 2;
  return (
    <>
      {p.group.questions.map((q) => {
        const v = (Array.isArray(p.answers[q.id]) ? p.answers[q.id] : []) as string[];
        const want = Array.isArray(q.answer) ? q.answer : [];
        const opts = q.options ?? p.group.options ?? [];
        const k = nums(q).length > 1 ? nums(q).length : choose;
        return (
          <QBox key={q.id} q={q} p={p}>
            <div className="q-stem mb-2 flex items-start gap-1 exam-text">
              <Num n={nums(q).length > 1 ? `${nums(q)[0]}–${nums(q)[nums(q).length - 1]}` : q.number} flagged={p.flags?.has(q.id)} />
              <AnnotText target={`q:${q.id}`} text={q.text} />
            </div>
            <div className="ml-8">
              {opts.map((o) => {
                const on = v.includes(o.id);
                const state = p.review ? (want.includes(o.id) ? "right" : on ? "wrong" : null) : null;
                return (
                  <label
                    key={o.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded px-2 py-1.5 text-[15px] ${state === "right" ? "bg-ok-bg ring-1 ring-ok-line" : state === "wrong" ? "bg-bad-bg ring-1 ring-bad-line" : "hover:bg-black/[0.035]"}`}
                  >
                    <input
                      type="checkbox"
                      className="mt-[5px] h-4 w-4 accent-[#1f2023]"
                      checked={on}
                      disabled={!!p.review || (!on && v.length >= k)}
                      onChange={() => p.setAnswer(q.id, on ? v.filter((x) => x !== o.id) : [...v, o.id])}
                    />
                    <span className="w-5 shrink-0 font-bold">{o.id}</span>
                    <span className="exam-text !text-[15px] !leading-snug">{o.text}</span>
                  </label>
                );
              })}
              {!p.review ? <div className="mt-1 text-[12.5px] text-[#6b6a70]">Choose {k === 2 ? "TWO" : k === 3 ? "THREE" : k} answers ({v.length}/{k} selected)</div> : null}
            </div>
          </QBox>
        );
      })}
    </>
  );
}

/* ───────── Matching ───────── */

function OptionsBox({ g }: { g: QuestionGroup }) {
  if (!g.options?.length) return null;
  return (
    <div className="mb-4 inline-block min-w-[60%] max-w-full rounded border border-[#6b6a70] bg-white px-4 py-3">
      {g.optionsLabel ? <div className="mb-1.5 text-[15px] font-bold">{g.optionsLabel}</div> : null}
      <table className="exam-text text-[15px]">
        <tbody>
          {g.options.map((o) => (
            <tr key={o.id}>
              <td className="py-0.5 pr-3 align-top font-bold">{o.id}</td>
              <td className="py-0.5">{o.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SelectAnswer({ q, p, compact }: { q: Question; p: GroupProps; compact?: boolean }) {
  const v = (p.answers[q.id] as string | undefined) ?? "";
  const r = p.review?.[q.id];
  const opts = p.group.options ?? [];
  return (
    <select
      value={v}
      disabled={!!p.review}
      onChange={(e) => p.setAnswer(q.id, e.target.value)}
      onFocus={() => p.onFocusQ?.(q.id)}
      aria-label={`Answer for question ${q.number}`}
      className={`h-[30px] rounded-[3px] border bg-white px-2 text-[14px] ${compact ? "min-w-[64px]" : "min-w-[90px]"} ${
        r ? (r.isCorrect ? "border-ok bg-ok-bg" : r.given ? "border-bad bg-bad-bg" : "border-skip-line bg-skip-bg") : "border-[#6b6a70]"
      }`}
    >
      <option value="">{q.number}</option>
      {opts.map((o) => (
        <option key={o.id} value={o.id}>
          {o.id}
        </option>
      ))}
    </select>
  );
}

function Matching(p: GroupProps) {
  const g = p.group;
  return (
    <>
      {g.questionsLabel ? <div className="mb-2 text-[15px] font-bold">{g.questionsLabel}</div> : null}
      <OptionsBox g={g} />
      {g.questions.map((q) => {
        const r = p.review?.[q.id];
        return (
          <QBox key={q.id} q={q} p={p}>
            <div className="q-stem flex flex-wrap items-center gap-2 exam-text">
              <Num n={q.number} flagged={p.flags?.has(q.id)} />
              <AnnotText target={`q:${q.id}`} text={q.text} layers={kwLayers(q.text, r?.keywords)} className="min-w-0 flex-1" />
              <SelectAnswer q={q} p={p} />
            </div>
          </QBox>
        );
      })}
    </>
  );
}

function MapGrid(p: GroupProps) {
  const g = p.group;
  const letters = (g.options ?? []).map((o) => o.id);
  return (
    <>
      {g.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={g.imageUrl} alt="Map / plan" className="mb-4 max-h-[460px] w-auto max-w-full rounded border border-[#e2dfdb]" />
      ) : null}
      <div className="overflow-x-auto">
        <table className="border-collapse text-[14.5px]">
          <thead>
            <tr>
              <th />
              {letters.map((l) => (
                <th key={l} className="w-9 border border-[#6b6a70] bg-[#eeecea] py-1 text-center font-bold">
                  {l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.questions.map((q) => {
              const v = p.answers[q.id];
              const r = p.review?.[q.id];
              return (
                <tr key={q.id} id={`q-${q.id}`} data-qid={q.id} className={`scroll-mt-24 ${p.activeQ === q.id && !p.review ? "q-active bg-[#eeecea]" : ""} ${v ? "q-answered" : ""}`} onClick={() => p.onFocusQ?.(q.id)}>
                  <td className="border border-[#6b6a70] px-2 py-1.5 pr-4">
                    <span className="qnum">{q.number}</span>
                    <span className="font-semibold">{q.text}</span>
                    {r && !r.isCorrect ? <span className="ml-2 text-[12.5px] font-bold text-ok">→ {r.correct}</span> : null}
                  </td>
                  {letters.map((l) => {
                    const right = r && r.correct === l;
                    const wrong = r && v === l && !r.isCorrect;
                    return (
                      <td key={l} className={`border border-[#6b6a70] text-center ${right ? "bg-[#eeecea]" : wrong ? "bg-[#f6dcd6]" : ""}`}>
                        <input type="radio" aria-label={`Q${q.number} ${l}`} className="h-4 w-4 accent-[#1f2023]" disabled={!!p.review} checked={v === l} onChange={() => p.setAnswer(q.id, l)} />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ───────── Completion (notes, forms, summaries, sentences, short answers) ───────── */

function BlankInput({ q, p }: { q: Question; p: GroupProps }) {
  const v = (p.answers[q.id] as string | undefined) ?? "";
  const r = p.review?.[q.id];
  if (p.group.options?.length && (p.group.render === "FLOW_CHART" || p.group.render === "COMPLETION")) return <SelectAnswer q={q} p={p} compact />;
  return (
    <input
      className={`blank-input ${r ? (r.isCorrect ? "!border-ok !bg-ok-bg" : r.given ? "!border-bad !bg-bad-bg" : "!border-skip-line !bg-skip-bg") : ""}`}
      value={v}
      placeholder={String(q.number)}
      disabled={!!p.review}
      spellCheck={false}
      autoComplete="off"
      autoCapitalize="off"
      onFocus={() => p.onFocusQ?.(q.id)}
      onChange={(e) => p.setAnswer(q.id, e.target.value)}
      aria-label={`Question ${q.number}`}
    />
  );
}

function StemWithBlank({ text, children }: { text: string; children: React.ReactNode }) {
  const lines = text.split("\n");
  const blankLine = lines.findIndex((l) => l.includes("[BLANK]"));
  return (
    <>
      {lines.map((ln, i) => {
        const has = i === blankLine;
        const [a, b] = has ? ln.split("[BLANK]") : [ln, ""];
        return (
          <div key={i} className={ln.trim() ? "exam-text" : "h-2"}>
            {inline(a)}
            {has ? children : null}
            {has ? inline(b) : null}
          </div>
        );
      })}
    </>
  );
}

function Completion(p: GroupProps) {
  const g = p.group;
  return (
    <>
      <OptionsBox g={g} />
      <div className={g.category === "SUMMARY_COMPLETION" && g.questions.length > 2 ? "rounded border border-[#e2dfdb] bg-white px-4 py-3" : ""}>
        {g.questions.map((q) => (
          <QBox key={q.id} q={q} p={p}>
            <StemWithBlank text={q.text}>
              <BlankInput q={q} p={p} />
            </StemWithBlank>
          </QBox>
        ))}
      </div>
    </>
  );
}

/** Split cells on [BLANK] and attach the next question of the group to each gap, in reading order. */
function withBlanks(cells: string[][], qs: Question[]) {
  let k = 0;
  return cells.map((row) => row.map((cell) => cell.split("[BLANK]").map((text, i, arr) => ({ text, q: i < arr.length - 1 ? (qs[k++] ?? null) : null }))));
}

function Gaps({ pieces, p }: { pieces: { text: string; q: Question | null }[]; p: GroupProps }) {
  return (
    <>
      {pieces.map((piece, i) => (
        <Fragment key={i}>
          {inline(piece.text)}
          {piece.q ? (
            <span id={`q-${piece.q.id}`} data-qid={piece.q.id} className="scroll-mt-24">
              <BlankInput q={piece.q} p={p} />
            </span>
          ) : null}
        </Fragment>
      ))}
    </>
  );
}

function ReviewList({ p }: { p: GroupProps }) {
  if (!p.review) return null;
  return (
    <div className="mt-3 space-y-2">
      {p.group.questions.map((q) => (
        <div key={q.id}>
          <span className="text-[13px] font-bold">Q{q.number}</span>
          <ReviewLine r={p.review![q.id]} q={q} onEvidence={p.onEvidence} listen={p.listen} />
        </div>
      ))}
    </div>
  );
}

function TableCompletion(p: GroupProps) {
  const g = p.group;
  const rows = withBlanks(g.table!.rows, g.questions);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[14.5px]">
        <thead>
          <tr>
            {g.table!.headers.map((h, i) => (
              <th key={i} className="border border-[#6b6a70] bg-[#eeecea] px-2 py-1.5 text-left font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((pieces, ci) => (
                <td key={ci} className="border border-[#6b6a70] px-2 py-1.5 align-top">
                  <Gaps pieces={pieces} p={p} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ReviewList p={p} />
    </div>
  );
}

function FlowChart(p: GroupProps) {
  const g = p.group;
  const steps = withBlanks(
    g.flowchart!.steps.map((s) => [s.text]),
    g.questions,
  ).map((r) => r[0]);
  return (
    <>
      <OptionsBox g={g} />
      <div className="mx-auto max-w-[560px]">
        {g.flowchart!.title ? <div className="mb-2 text-center text-[15px] font-bold">{g.flowchart!.title}</div> : null}
        {steps.map((pieces, i) => (
          <Fragment key={i}>
            <div className="rounded border border-[#6b6a70] bg-white px-3 py-2 text-center text-[15px]">
              <Gaps pieces={pieces} p={p} />
            </div>
            {i < steps.length - 1 ? <div className="py-1 text-center text-[18px] leading-none text-[#3a3b40]">↓</div> : null}
          </Fragment>
        ))}
      </div>
      <ReviewList p={p} />
    </>
  );
}

