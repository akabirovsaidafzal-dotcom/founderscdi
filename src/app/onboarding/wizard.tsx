"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, useTransition, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Check, Minus, Plus, ShieldCheck, Sparkles } from "lucide-react";
import { buildPlan } from "./actions";
import type { Questionnaire } from "@/lib/plan";
import { cx } from "@/components/ui";
import { CATEGORY_LABEL } from "@/lib/tests/engine";
import { LISTENING_TYPES, READING_TYPES, WRITING_FOCUS } from "@/lib/weakness";
import type { Area, Track } from "@/lib/planner";
import { PlacementCheck, type PlacementResult } from "./placement";
import { BuildingBand } from "./building";
import { SkyPanel, nowScene, type Time } from "./sky";

const GENERAL = [
  ["VOCABULARY", "Vocabulary"],
  ["TIME_MANAGEMENT", "Running out of time"],
  ["SPELLING", "Spelling"],
] as const;
const GOALS = [
  ["university", "University"],
  ["scholarship", "Scholarship"],
  ["work", "Work"],
  ["immigration", "Immigration"],
  ["school", "School exam"],
  ["personal", "Personal goal"],
] as const;
const LEVELS = [
  ["beginner", "Pre-intermediate", "I understand simple texts slowly"],
  ["intermediate", "Intermediate", "I read articles but miss details"],
  ["upper", "Upper-intermediate", "Comfortable, but IELTS feels tricky"],
  ["advanced", "Advanced", "I need polish and exam strategy"],
] as const;
const TRACKS: [Track, string, string][] = [
  ["ielts", "IELTS band", "A target band for the IELTS exam"],
  ["general", "General English", "Everyday English, step by step"],
  ["school", "School exam", "English for a school or university exam"],
];
const WEAKEST: [Area, string][] = [
  ["reading", "Reading"],
  ["listening", "Listening"],
  ["writing", "Writing"],
  ["vocabulary", "Vocabulary"],
  ["typing", "Typing"],
];
const WEEKS = [4, 8, 12, 16, 24];
const DAILY = [10, 20, 40, 60];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const BANDS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

const TIMES: { id: Time; label: string; hours: string }[] = [
  { id: "morning", label: "Morning", hours: "6–11" },
  { id: "afternoon", label: "Afternoon", hours: "12–17" },
  { id: "evening", label: "Evening", hours: "18–21" },
  { id: "night", label: "Night", hours: "22+" },
];

/*
 * Each time of day re-tints the page with the brand palette only.
 * Night swaps the colour tokens on <main>, so every child follows without extra classes.
 */
const PAGE_TINT: Record<Time, string> = {
  morning: "linear-gradient(180deg, #fef9c3 0%, #f7f6f4 45%)",
  afternoon: "linear-gradient(180deg, #ffffff 0%, #f7f6f4 60%)",
  evening: "linear-gradient(180deg, #f6dcd6 0%, #f7f6f4 50%)",
  night: "linear-gradient(180deg, #16171a 0%, #1f2023 60%)",
};
// at night the raw colour tokens are swapped on <main> (the theme is inlined: bg-card → var(--card))
const NIGHT: CSSProperties = {
  color: "#f7f6f4",
  ["--paper" as string]: "#1f2023",
  ["--paper-2" as string]: "#3a3b40",
  ["--paper-deep" as string]: "#3a3b40",
  ["--card" as string]: "#2c2d31",
  ["--ink" as string]: "#f7f6f4",
  ["--ink-2" as string]: "rgb(247 246 244 / 0.82)",
  ["--ink-soft" as string]: "rgb(247 246 244 / 0.82)",
  ["--muted" as string]: "rgb(247 246 244 / 0.6)",
  ["--mute" as string]: "rgb(247 246 244 / 0.6)",
  ["--line" as string]: "rgb(247 246 244 / 0.12)",
  ["--line-2" as string]: "rgb(247 246 244 / 0.22)",
  ["--red-50" as string]: "rgb(237 21 21 / 0.18)",
};

export function Wizard({ name, studentId, isRedo }: { name: string; studentId: string | null; isRedo: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState<Questionnaire>({
    targetBand: 7,
    examDate: null,
    goal: "university",
    goals: ["university"],
    previousIelts: null,
    selfLevel: "intermediate",
    struggles: [],
    dailyMinutes: 20,
    days: [1, 2, 3, 4, 5, 6],
    focus: "balanced",
    focusSkills: [],
    studyTimes: [],
    age: 18,
    weakTypes: { reading: [], listening: [] },
    writingFocus: [],
    track: "ielts",
    weeks: 12,
    weakest: null,
    weakAreas: [],
  });
  const [placing, setPlacing] = useState(false);
  const [hard, setHard] = useState<string[]>([]);
  const [lastTime, setLastTime] = useState<Time | null>(null);
  const toggle = <T extends string>(list: T[] | undefined, id: T) => ((list ?? []).includes(id) ? (list ?? []).filter((x) => x !== id) : [...(list ?? []), id]);
  const set = <K extends keyof Questionnaire>(k: K, v: Questionnaire[K]) => setQ((p) => ({ ...p, [k]: v }));
  const onPlaced = useCallback((r: PlacementResult) => {
    setQ((p) => ({ ...p, placement: r, selfLevel: r.reading >= 7 ? "advanced" : r.reading >= 6 ? "upper" : r.reading >= 5 ? "intermediate" : "beginner" }));
    setPlacing(false);
  }, []);
  const steps = ["You", "Target", "Level", "Focus", "Schedule"];
  const last = step === steps.length - 1;
  const [clock] = useState<Time>(() => nowScene());
  const picked: Time = lastTime && q.studyTimes?.includes(lastTime) ? lastTime : (q.studyTimes?.[q.studyTimes.length - 1] ?? clock);
  const scene: Time | null = step === 4 ? picked : null;
  // site-wide night mode: the whole wizard uses its night look (the schedule step's sky still follows the picked time)
  const [darkSite, setDarkSite] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setDarkSite(document.documentElement.dataset.theme === "dark"), []);
  const night = scene === "night" || darkSite;
  const tint: Time | null = darkSite && scene !== "night" ? "night" : scene;
  const canNext = step === 0 ? (q.goals?.length ?? 0) > 0 : step === 4 ? q.days.length > 0 : true;

  const submit = (override?: Questionnaire) => {
    setError(null);
    setBuilding(true);
    start(async () => {
      try {
        // the build animation plays for at least a few seconds, even when the server is instant
        await Promise.all([buildPlan(override ?? q), new Promise((r) => setTimeout(r, 4600))]);
        router.replace("/student/plan?new=1");
      } catch {
        setBuilding(false);
        setError("We couldn’t build the plan. Check your connection and try again.");
      }
    });
  };

  return (
    <main
      className="tok-fade relative min-h-svh overflow-hidden bg-paper text-ink"
      style={night ? NIGHT : undefined}
      data-night={night ? "" : undefined}
    >
      {(Object.keys(PAGE_TINT) as Time[]).map((k) => (
        <div key={k} aria-hidden className="pointer-events-none absolute inset-0 transition-opacity duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)]" style={{ background: PAGE_TINT[k], opacity: tint === k ? 1 : 0 }} />
      ))}
      <div className="relative mx-auto flex min-h-svh max-w-[760px] flex-col px-4 py-8 sm:px-6">
        <header className="flex items-center justify-between gap-4">
          <Image src={night ? "/brand/logo-white.png" : "/brand/logo-red.png"} alt="Founders" width={96} height={64} className="h-auto w-[86px] shrink-0" />
          <button type="button" onClick={() => submit()} disabled={pending} className="ml-auto min-h-11 whitespace-nowrap rounded-xl px-2 text-[13px] font-semibold text-muted hover:text-ink">
            Skip for now
          </button>
          <div className="flex shrink-0 items-center gap-1.5" aria-label={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((s, i) => (
              <div key={s} className={cx("h-1.5 rounded-full transition-[width,background-color] duration-500 ease-[cubic-bezier(.22,1,.36,1)]", i <= step ? "w-8 bg-red" : "w-4 bg-line-2")} />
            ))}
          </div>
        </header>

        {studentId && step === 0 ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8 flex items-center gap-4 rounded-2xl border border-line bg-card p-4 shadow-soft">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red text-white">
              <Sparkles size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-muted">Your Student ID</div>
              <div className="font-display tabular text-[22px] font-extrabold tracking-wide">{studentId}</div>
            </div>
            <div className="hidden max-w-[220px] text-[12.5px] leading-snug text-muted sm:block">For signing in, mock registration and points.</div>
          </motion.div>
        ) : null}

        <div className="flex-1 py-8">
          <AnimatePresence mode="wait">
            <motion.section
              key={step}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.14, ease: "easeIn" } }}
            >
              {step === 0 && (
                <>
                  <H title={isRedo ? "Let’s rebuild your plan" : `Hi ${name}! Tell us about you`} sub="Five short steps. Skip any time and we'll use sensible defaults." />
                  <Label>What are you working towards?</Label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {TRACKS.map(([v, l, d]) => (
                      <Choice key={v} active={q.track === v} onClick={() => set("track", v)} className="h-auto py-3 text-left">
                        <span>
                          <span className="block font-semibold">{l}</span>
                          <span className="block text-[12.5px] font-normal opacity-70">{d}</span>
                        </span>
                      </Choice>
                    ))}
                  </div>
                  <Label>How old are you?</Label>
                  <AgeStepper value={q.age ?? 18} onChange={(v) => set("age", v)} />
                  <Label hint="Choose all that apply">Why do you need English?</Label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {GOALS.map(([v, l]) => {
                      const on = !!q.goals?.includes(v);
                      return (
                        <Choice
                          key={v}
                          multi
                          active={on}
                          onClick={() => {
                            const goals = toggle(q.goals, v);
                            setQ((p) => ({ ...p, goals, goal: (goals.find((g) => g !== "scholarship" && g !== "school") ?? "personal") as Questionnaire["goal"] }));
                          }}
                        >
                          {l}
                        </Choice>
                      );
                    })}
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <H title={q.track === "ielts" ? "What band are you aiming for?" : "What level are you aiming for?"} sub={q.track === "ielts" ? "Everything in your plan is measured against this number." : "Shown on the IELTS band scale, so your progress is measured the same way."} />
                  <BandMeter value={q.targetBand} />
                  <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-9">
                    {BANDS.filter((b) => b >= 5).map((b) => (
                      <Choice key={b} active={q.targetBand === b} onClick={() => set("targetBand", b)} className="justify-center px-0 font-display text-[17px] font-extrabold">
                        {b.toFixed(1)}
                      </Choice>
                    ))}
                  </div>
                  <Label>When is your exam?</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={q.examDate ?? ""}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => set("examDate", e.target.value || null)}
                      className="h-11 rounded-xl border border-line-2 bg-card px-3 text-[16px] sm:text-[14px]"
                    />
                    <Choice active={!q.examDate} onClick={() => set("examDate", null)}>
                      No date yet
                    </Choice>
                    {q.examDate ? <Countdown date={q.examDate} /> : null}
                  </div>
                  {!q.examDate ? (
                    <>
                      <Label>How many weeks do you have?</Label>
                      <div className="flex flex-wrap gap-2">
                        {WEEKS.map((w) => (
                          <Choice key={w} active={q.weeks === w} onClick={() => set("weeks", w)}>
                            {w} weeks
                          </Choice>
                        ))}
                      </div>
                    </>
                  ) : null}
                </>
              )}
              {step === 2 && (
                <>
                  <H title="Where are you now?" sub="A 4-minute check across Reading, Listening, Writing and Vocabulary. Your first tests refine it automatically." />
                  {placing ? (
                    <PlacementCheck onDone={onPlaced} onSkip={() => setPlacing(false)} />
                  ) : (
                    <>
                  {q.placement ? (
                    <div className="mt-5 rounded-2xl border border-line bg-card p-4">
                      <div className="text-[13px] font-semibold">Your placement check</div>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {(["reading", "listening", "writing", "vocabulary"] as const).map((k) => (
                          <div key={k} className="rounded-xl bg-paper-2 px-3 py-2">
                            <div className="text-[12px] capitalize text-muted">{k}</div>
                            <div className="tabular font-display text-[20px] font-extrabold">{q.placement?.[k]?.toFixed(1) ?? "—"}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <button type="button" onClick={() => setPlacing(true)} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-[15px] font-semibold text-white sm:w-auto">
                    {q.placement ? "Take the check again" : "Start the 4-minute check"} <ArrowRight size={16} />
                  </button>
                  <Label>Or tell us yourself: have you taken IELTS before?</Label>
                  <div className="flex gap-2">
                    <Choice active={!!q.previousIelts} onClick={() => set("previousIelts", q.previousIelts ?? { listening: 6, reading: 6, writing: 5.5 })}>
                      Yes
                    </Choice>
                    <Choice active={!q.previousIelts} onClick={() => set("previousIelts", null)}>
                      No
                    </Choice>
                  </div>
                  {q.previousIelts ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      {(["listening", "reading", "writing"] as const).map((s) => (
                        <label key={s} className="rounded-2xl border border-line bg-card p-3">
                          <span className="text-[12.5px] font-semibold capitalize text-muted">{s}</span>
                          <select
                            value={q.previousIelts![s]}
                            onChange={(e) => set("previousIelts", { ...q.previousIelts!, [s]: Number(e.target.value) })}
                            className="mt-1 w-full bg-transparent font-display text-[22px] font-extrabold outline-none"
                          >
                            {BANDS.map((b) => (
                              <option key={b} value={b}>
                                {b.toFixed(1)}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <>
                      <Label>How would you describe your English?</Label>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {LEVELS.map(([v, l, d], i) => (
                          <Choice key={v} active={q.selfLevel === v} onClick={() => set("selfLevel", v)} className="h-auto items-center justify-between gap-3 py-3 text-left">
                            <span className="min-w-0">
                              <span className="block font-semibold">{l}</span>
                              <span className="block text-[12.5px] font-normal opacity-70">{d}</span>
                            </span>
                            <Signal level={i + 1} />
                          </Choice>
                        ))}
                      </div>
                    </>
                  )}
                    </>
                  )}
                </>
              )}
              {step === 3 && (
                <>
                  <H title="What feels hardest?" sub="Your plan gives this area extra time. Your real results keep updating it." />
                  {/* several areas can be weak: the first one picked counts most (`weakest`), the rest get extra time too */}
                  <Label hint={q.weakAreas?.length ? `${q.weakAreas.length} selected` : "Choose all that apply"}>Your weakest areas</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    {WEAKEST.map(([v, l]) => (
                      <Choice
                        key={v}
                        multi
                        active={!!q.weakAreas?.includes(v)}
                        onClick={() => {
                          const weakAreas = toggle(q.weakAreas, v);
                          setQ((p) => ({ ...p, weakAreas, weakest: weakAreas[0] ?? null }));
                          // picking a skill here also ticks it below (adds, never replaces what was already ticked)
                          if (!q.weakAreas?.includes(v) && ["reading", "listening", "writing"].includes(v) && !hard.includes(l)) setHard([...hard, l]);
                        }}
                      >
                        {l}
                      </Choice>
                    ))}
                    {q.weakAreas?.length ? (
                      <button type="button" onClick={() => setQ((p) => ({ ...p, weakAreas: [], weakest: null }))} className="min-h-11 rounded-xl px-3 text-[13px] font-semibold text-muted hover:text-ink">
                        Clear
                      </button>
                    ) : null}
                  </div>
                  <Label hint="Optional, choose all that apply">Skills that also feel hard</Label>
                  <div className="flex flex-wrap gap-2">
                    {["Reading", "Listening", "Writing"].map((g) => (
                      <Choice key={g} multi active={hard.includes(g)} onClick={() => setHard(toggle(hard, g))}>
                        {g}
                      </Choice>
                    ))}
                  </div>
                  {hard.includes("Reading") ? (
                    <FollowUp title="Reading — which question types?">
                      {READING_TYPES.map((id) => (
                        <Choice key={id} multi active={!!q.weakTypes?.reading?.includes(id)} onClick={() => set("weakTypes", { ...q.weakTypes, reading: toggle(q.weakTypes?.reading, id) })}>
                          {CATEGORY_LABEL[id]}
                        </Choice>
                      ))}
                    </FollowUp>
                  ) : null}
                  {hard.includes("Listening") ? (
                    <FollowUp title="Listening — which question types?">
                      {LISTENING_TYPES.map((id) => (
                        <Choice key={id} multi active={!!q.weakTypes?.listening?.includes(id)} onClick={() => set("weakTypes", { ...q.weakTypes, listening: toggle(q.weakTypes?.listening, id) })}>
                          {CATEGORY_LABEL[id]}
                        </Choice>
                      ))}
                    </FollowUp>
                  ) : null}
                  {hard.includes("Writing") ? (
                    <FollowUp title="Writing — what is hardest?">
                      {Object.entries(WRITING_FOCUS).map(([id, label]) => (
                        <Choice key={id} multi active={!!q.writingFocus?.includes(id)} onClick={() => set("writingFocus", toggle(q.writingFocus, id))}>
                          {label}
                        </Choice>
                      ))}
                    </FollowUp>
                  ) : null}
                  <Label hint={q.struggles.length ? `${q.struggles.length} selected` : "Choose all that apply"}>General</Label>
                  <div className="flex flex-wrap gap-2">
                    {GENERAL.map(([id, label]) => (
                      <Choice key={id} multi active={q.struggles.includes(id)} onClick={() => set("struggles", toggle(q.struggles, id))}>
                        {label}
                      </Choice>
                    ))}
                  </div>
                </>
              )}
              {step === 4 && (
                <>
                  <H title="When can you study?" sub="A plan you can keep beats an ambitious one you abandon." />
                  <div className="mt-5">
                    <SkyPanel scene={picked} />
                  </div>
                  <Label hint="Choose all that apply">What time of day are you free?</Label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {TIMES.map((t) => (
                      <Choice
                        key={t.id}
                        multi
                        active={!!q.studyTimes?.includes(t.id)}
                        onClick={() => {
                          set("studyTimes", toggle(q.studyTimes, t.id));
                          setLastTime(t.id);
                        }}
                        className="h-auto py-3"
                      >
                        <span className="text-left">
                          <span className="block font-semibold">{t.label}</span>
                          <span className="tabular block text-[12px] font-normal opacity-65">{t.hours}</span>
                        </span>
                      </Choice>
                    ))}
                  </div>
                  <Label>Study days</Label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((d, i) => (
                      <Choice key={d} active={q.days.includes(i)} onClick={() => set("days", q.days.includes(i) ? q.days.filter((x) => x !== i) : [...q.days, i].sort())} className="w-14 justify-center">
                        {d}
                      </Choice>
                    ))}
                  </div>
                  <Label>Minutes per day</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    {DAILY.map((m) => (
                      <Choice key={m} active={q.dailyMinutes === m} onClick={() => set("dailyMinutes", m)}>
                        {m} min
                      </Choice>
                    ))}
                    <WeekHours minutes={q.dailyMinutes} days={q.days.length} />
                  </div>
                  <p className="mt-6 flex items-start gap-2 rounded-xl bg-paper-2 px-3 py-2.5 text-[12.5px] text-muted">
                    <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                    What we keep: your choices on these screens, your four level estimates and your plan, with your Founders account, only to build and update the plan. Nothing else is collected and nothing is shared.
                  </p>
                </>
              )}
            </motion.section>
          </AnimatePresence>
          {error ? <p className="mt-6 rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-[14px] text-bad">{error}</p> : null}
        </div>

        <footer className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-paper/90 py-4 backdrop-blur-sm transition-colors duration-700">
          <button
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className={cx("flex h-11 items-center gap-2 rounded-xl px-4 text-[14px] font-semibold text-muted hover:bg-paper-2", step === 0 && "invisible")}
          >
            <ArrowLeft size={16} /> Back
          </button>
          <button
            disabled={pending || !canNext}
            onClick={() => (last ? submit() : setStep((s) => s + 1))}
            hidden={placing}
            className="flex h-12 items-center gap-2 rounded-xl bg-red px-6 text-[15px] font-semibold text-[#fff] shadow-xs transition hover:bg-red-600 disabled:opacity-60"
          >
            {last ? "Build my plan" : "Continue"}
            <ArrowRight size={16} />
          </button>
        </footer>
      </div>

      <AnimatePresence>{building ? <BuildingBand target={q.targetBand} days={q.days.length} minutes={q.dailyMinutes} /> : null}</AnimatePresence>
    </main>
  );
}

function AgeStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const clamp = (v: number) => Math.min(90, Math.max(8, v));
  return (
    <div className="inline-flex items-center gap-1 rounded-2xl border border-line bg-card p-1.5 shadow-xs">
      <button type="button" aria-label="Younger" onClick={() => onChange(clamp(value - 1))} className="grid h-11 w-11 place-items-center rounded-xl text-ink-2 transition hover:bg-paper-2 active:scale-95">
        <Minus size={18} />
      </button>
      <div className="relative h-11 w-20 overflow-hidden text-center">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={value}
            initial={{ y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -18, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="tabular absolute inset-0 grid place-items-center font-display text-[26px] font-extrabold"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <button type="button" aria-label="Older" onClick={() => onChange(clamp(value + 1))} className="grid h-11 w-11 place-items-center rounded-xl text-ink-2 transition hover:bg-paper-2 active:scale-95">
        <Plus size={18} />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label="Age"
        value={value}
        min={8}
        max={90}
        onChange={(e) => e.target.value && onChange(clamp(Number(e.target.value)))}
        className="sr-only"
      />
    </div>
  );
}

/** Nine segments, one per band; the ones up to the target fill in. */
function BandMeter({ value }: { value: number }) {
  return (
    <div className="mt-6 flex items-end gap-5 rounded-2xl border border-line bg-card p-5 shadow-xs">
      <div className="w-[92px] shrink-0">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={value}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -14, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="tabular font-display text-[52px] font-extrabold leading-none tracking-[-0.03em] text-red"
          >
            {value.toFixed(1)}
          </motion.div>
        </AnimatePresence>
        <div className="mt-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">Target</div>
      </div>
      <div className="flex h-[72px] flex-1 items-end gap-1.5">
        {Array.from({ length: 9 }, (_, i) => {
          const band = i + 1;
          const fill = value >= band ? 1 : value >= band - 0.5 ? 0.5 : 0;
          return (
            <div key={band} className="flex flex-1 flex-col items-center gap-1">
              <div className="relative w-full overflow-hidden rounded-md bg-paper-2" style={{ height: 14 + i * 6.5 }}>
                <motion.div className="absolute inset-0 origin-bottom bg-red" initial={false} animate={{ scaleY: fill }} transition={{ duration: 0.35, delay: i * 0.025 }} />
              </div>
              <span className="tabular text-[10.5px] font-semibold text-muted">{band}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Countdown({ date }: { date: string }) {
  const [now] = useState(() => Date.now());
  const days = Math.max(0, Math.round((new Date(date).getTime() - now) / 86_400_000));
  const label = days >= 14 ? `${Math.round(days / 7)} weeks to go` : `${days} day${days === 1 ? "" : "s"} to go`;
  return (
    <motion.span initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="inline-flex h-8 items-center rounded-full bg-red-50 px-3 text-[13px] font-semibold text-red-600">
      {label}
    </motion.span>
  );
}

function WeekHours({ minutes, days }: { minutes: number; days: number }) {
  const h = (minutes * days) / 60;
  return (
    <span className="ml-1 inline-flex h-8 items-center rounded-full bg-paper-2 px-3 text-[13px] font-semibold text-ink-2">
      <span className="tabular">≈ {Number.isInteger(h) ? h : h.toFixed(1)} h</span>&nbsp;a week
    </span>
  );
}

function Signal({ level }: { level: number }) {
  return (
    <span className="flex h-5 shrink-0 items-end gap-[3px]" aria-hidden>
      {[1, 2, 3, 4].map((b) => (
        <span key={b} className={cx("w-[4px] rounded-sm", b <= level ? "bg-current" : "bg-current opacity-20")} style={{ height: 5 + b * 3.5 }} />
      ))}
    </span>
  );
}

function H({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-2">
      <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[34px]">{title}</h1>
      <p className="mt-2 text-[14.5px] text-muted">{sub}</p>
    </div>
  );
}
function FollowUp({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-2xl border border-line bg-card p-4">
      <div className="mb-3 text-[13px] font-semibold">{title}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </motion.div>
  );
}
function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-2.5 mt-7 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{children}</span>
      {hint ? <span className="text-[12px] text-muted">· {hint}</span> : null}
    </div>
  );
}
/** `multi` shows a check box so several-choice questions look different from single choice. */
function Choice({ active, children, onClick, className, multi }: { active: boolean; children: React.ReactNode; onClick: () => void; className?: string; multi?: boolean }) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={active}
      onClick={onClick}
      className={cx(
        "flex h-11 items-center gap-2 rounded-xl border px-4 text-[14px] font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-[cubic-bezier(.22,1,.36,1)] active:scale-[0.97]",
        active ? "border-ink bg-ink text-white shadow-[0_8px_20px_-12px_rgb(31_32_35/0.6)]" : "border-line bg-card text-ink hover:border-line-2",
        className,
      )}
    >
      {multi ? (
        <span className={cx("grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border transition-colors", active ? "border-white bg-white text-[#1f2023]" : "border-line-2")}>
          {active ? <Check size={11} strokeWidth={3.5} className="pop-in" /> : null}
        </span>
      ) : null}
      {children}
    </button>
  );
}
