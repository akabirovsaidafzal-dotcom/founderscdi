import { BarChart3, BookA, CalendarCheck, Check, Flag, Headphones, MonitorCheck, PenLine, Volume2 } from "lucide-react";
import { cx } from "@/components/ui";

type Tile = { key: string; icon: typeof BarChart3; title: string; body: string; span: string; demo: React.ReactNode };

/**
 * Features as a bento grid. Each tile carries a tiny live demo in HTML/CSS (no images): the demos are
 * drawn in their finished state and only loop while the tile is on screen ([data-play], set by
 * runtime/bento.ts); with reduced motion they stay still. Hover: cursor spotlight + red border beam.
 */
export function Bento({ items }: { items: { title: string; body: string }[] }) {
  const [cdi, analysis, plan, writing, vocab, listening] = items;
  const tiles: Tile[] = [
    { key: "cdi", icon: MonitorCheck, ...cdi, span: "lg:col-span-4", demo: <CdiDemo /> },
    { key: "analysis", icon: BarChart3, ...analysis, span: "lg:col-span-2", demo: <AnalysisDemo /> },
    { key: "plan", icon: CalendarCheck, ...plan, span: "lg:col-span-2", demo: <PlanDemo /> },
    { key: "writing", icon: PenLine, ...writing, span: "lg:col-span-4", demo: <WritingDemo /> },
    { key: "vocab", icon: BookA, ...vocab, span: "lg:col-span-2", demo: <VocabDemo /> },
    { key: "listening", icon: Headphones, ...listening, span: "lg:col-span-4", demo: <ListeningDemo /> },
  ];
  return (
    <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-6" data-bento>
      {tiles.map((t) => (
        <li key={t.key} data-tile className={cx("l-tile flex flex-col rounded-3xl border border-line bg-card p-6 shadow-xs", t.span)}>
          <span className="l-tile-spot" aria-hidden />
          <span className="l-beam" aria-hidden />
          <div className="mb-5 min-h-[150px] flex-1" aria-hidden>
            {t.demo}
          </div>
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-void text-white">
              <t.icon size={18} aria-hidden />
            </span>
            <h3 className="font-display text-[18px] font-extrabold">{t.title}</h3>
          </div>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{t.body}</p>
        </li>
      ))}
    </ul>
  );
}

/* ── demos (decorative, aria-hidden: the tile's title and text say the same thing) ── */

function CdiDemo() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-paper text-[11.5px]">
      <div className="flex items-center gap-2 border-b border-line bg-card px-3 py-2 font-bold">
        <span>READING · PASSAGE 2</span>
        <span className="d-flag ml-auto grid h-6 w-6 place-items-center rounded-md border border-line">
          <Flag size={12} className="d-flag-on text-red-deep" fill="currentColor" />
        </span>
        <span className="tabular rounded bg-paper-2 px-1.5 py-0.5">
          <span className="d-timer">31:20</span>
        </span>
      </div>
      <div className="space-y-2 p-3 leading-relaxed text-ink-2">
        <p>
          The first public libraries <span className="d-hl relative inline-block"><span className="d-hl-bg" />appeared in the 19th century</span>, funded by local councils.
        </p>
        <p className="opacity-70">Most readers borrowed novels rather than reference books, a habit librarians tried to change.</p>
        <div className="flex gap-1.5 pt-1">
          {Array.from({ length: 13 }, (_, i) => (
            <span key={i} className={cx("grid h-6 w-6 place-items-center rounded border text-[10px] font-bold", i < 5 ? "border-ink bg-ink text-white" : i === 5 ? "d-q-active border-ink bg-card" : "border-line bg-card")}>
              {i + 14}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function AnalysisDemo() {
  const chips = ["ok", "ok", "skip", "ok", "bad", "ok", "ok", "bad", "ok", "skip", "ok", "ok"] as const;
  const tone = { ok: "bg-ok text-white", skip: "bg-skip-line text-ink", bad: "bg-red-deep text-white" };
  return (
    <div>
      <div className="grid grid-cols-6 gap-1.5">
        {chips.map((c, i) => (
          <span key={i} className={cx("d-chip tabular grid h-7 place-items-center rounded-md text-[11px] font-bold", tone[c])} style={{ ["--i" as string]: i }}>
            {i + 1}
          </span>
        ))}
      </div>
      <p className="mt-3 rounded-xl border border-line bg-paper p-3 text-[11.5px] leading-relaxed text-ink-2">
        Q5 · key: <b className="text-ink">NOT GIVEN</b>
        <br />
        “Researchers <span className="d-proof">have not yet measured</span> the effect on older readers.”
      </p>
    </div>
  );
}

function PlanDemo() {
  const tasks = ["Matching headings", "Map labelling", "Task 1: process"];
  return (
    <div className="space-y-2 text-[12px]">
      <div className="flex flex-wrap gap-1.5">
        {tasks.map((t) => (
          <span key={t} className="rounded-full border border-red-deep/40 px-2 py-0.5 font-semibold text-red-deep">
            {t}
          </span>
        ))}
      </div>
      <ul className="space-y-1.5 pt-1">
        {tasks.map((t, i) => (
          <li key={t} className="d-task flex items-center gap-2 rounded-lg border border-line bg-paper px-2.5 py-1.5" style={{ ["--i" as string]: i }}>
            <span className="d-check grid h-4 w-4 place-items-center rounded bg-ok text-white">
              <Check size={11} strokeWidth={3} />
            </span>
            <span className="font-medium text-ink">{t}</span>
            <span className="ml-auto text-[10.5px] text-ink-2">Day {i + 1}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WritingDemo() {
  const crit: [string, number][] = [
    ["Task response", 6.5],
    ["Coherence & cohesion", 7],
    ["Lexical resource", 6.5],
    ["Grammar", 6],
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-[1.1fr_1fr]">
      <div className="space-y-2.5">
        {crit.map(([c, b], i) => (
          <div key={c}>
            <div className="flex justify-between text-[11.5px] font-semibold text-ink-2">
              <span>{c}</span>
              <span className="tabular text-ink">{b.toFixed(1)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper-2">
              <div className="d-bar h-full w-full origin-left rounded-full bg-ink" style={{ transform: `scaleX(${b / 9})`, ["--i" as string]: i, ["--to" as string]: b / 9 }} />
            </div>
          </div>
        ))}
      </div>
      <p className="rounded-xl border border-line bg-paper p-3 text-[11.5px] leading-[1.8] text-ink-2">
        Nowadays, <span className="d-ul">more people is moving</span> to cities. This trend has <span className="d-ul d-ul-2">many advantage</span> and some drawbacks.
      </p>
    </div>
  );
}

function VocabDemo() {
  return (
    <div className="l-flip h-full min-h-[150px]">
      <div className="l-flip-inner d-flip h-full min-h-[150px]">
        <div className="l-flip-face grid h-full min-h-[150px] place-items-center rounded-2xl bg-void p-4 text-center text-white">
          <div>
            <div className="font-display text-[24px] font-extrabold">essential</div>
            <div className="mt-1 flex items-center justify-center gap-1.5 text-[12.5px] text-white/75">
              <Volume2 size={13} /> /ɪˈsenʃ(ə)l/
            </div>
          </div>
        </div>
        <div className="l-flip-face l-flip-back grid place-items-center rounded-2xl border border-line bg-paper p-4 text-center">
          <div className="space-y-1.5 text-[13px]">
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-2">UZ</span> <b>zarur, muhim</b>
            </div>
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-2">RU</span> <b>необходимый</b>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ListeningDemo() {
  const bars = [6, 10, 16, 9, 22, 14, 28, 18, 12, 24, 30, 20, 11, 8, 15, 26, 19, 13, 9, 17, 23, 12, 7, 14, 21, 27, 16, 10, 6, 12, 18, 9];
  return (
    <div className="space-y-3">
      <div className="relative flex h-14 items-center gap-[3px] overflow-hidden rounded-xl bg-void px-3">
        {bars.map((h, i) => (
          <span key={i} className={cx("w-full rounded-full", i < 14 ? "bg-red" : "bg-white/30")} style={{ height: h + 6 }} />
        ))}
        <span className="pointer-events-none absolute inset-y-2 left-3 right-3 overflow-hidden">
          <span className="d-playhead absolute inset-0 border-r-2 border-white" style={{ transform: "translateX(-56%)" }} />
        </span>
      </div>
      <p className="rounded-xl border border-line bg-paper p-3 text-[11.5px] leading-relaxed text-ink-2">
        <span className="tabular font-bold text-ink">Q7 · 01:42</span> — “The tour starts at <span className="d-proof">a quarter past nine</span>, from the main gate.”
      </p>
    </div>
  );
}
