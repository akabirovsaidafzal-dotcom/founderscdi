"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Check, Minus, Plus, Sparkles } from "lucide-react";
import { buildPlan } from "./actions";
import type { Questionnaire } from "@/lib/plan";
import { cx } from "@/components/ui";
import { CATEGORY_LABEL } from "@/lib/tests/engine";
import { LISTENING_TYPES, READING_TYPES, SPEAKING_FOCUS, WRITING_FOCUS } from "@/lib/weakness";
import { BuildingBand } from "./building";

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
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const BANDS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

type Time = "morning" | "afternoon" | "evening" | "night";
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
const SCENE: Record<Time | "day", CSSProperties> = {
  day: {},
  morning: { background: "linear-gradient(180deg, var(--skip-bg) 0%, var(--paper) 55%)" },
  afternoon: { background: "linear-gradient(180deg, var(--card) 0%, var(--paper) 70%)" },
  evening: { background: "linear-gradient(180deg, var(--blush) 0%, var(--paper) 60%)" },
  night: {
    background: "linear-gradient(180deg, #16171a 0%, #1f2023 60%)",
    color: "#f7f6f4",
    // the theme is inlined (bg-card → var(--card)), so the raw tokens are swapped here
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
  },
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
    dailyMinutes: 60,
    days: [1, 2, 3, 4, 5, 6],
    focus: "balanced",
    focusSkills: [],
    studyTimes: [],
    age: 18,
    weakTypes: { reading: [], listening: [] },
    writingFocus: [],
    speakingFocus: [],
  });
  const [hard, setHard] = useState<string[]>([]);
  const [lastTime, setLastTime] = useState<Time | null>(null);
  const toggle = <T extends string>(list: T[] | undefined, id: T) => ((list ?? []).includes(id) ? (list ?? []).filter((x) => x !== id) : [...(list ?? []), id]);
  const set = <K extends keyof Questionnaire>(k: K, v: Questionnaire[K]) => setQ((p) => ({ ...p, [k]: v }));
  const steps = ["You", "Target", "Level", "Challenges", "Schedule"];
  const last = step === steps.length - 1;
  const scene: Time | "day" = step === 4 && lastTime && q.studyTimes?.includes(lastTime) ? lastTime : step === 4 && q.studyTimes?.length ? q.studyTimes[q.studyTimes.length - 1] : "day";
  const canNext = step === 0 ? (q.goals?.length ?? 0) > 0 : step === 4 ? q.days.length > 0 : true;

  const submit = () => {
    setError(null);
    setBuilding(true);
    start(async () => {
      try {
        // the build animation plays for at least a few seconds, even when the server is instant
        await Promise.all([buildPlan(q), new Promise((r) => setTimeout(r, 4600))]);
        router.replace("/student/plan?new=1");
      } catch {
        setBuilding(false);
        setError("We couldn’t build the plan. Check your connection and try again.");
      }
    });
  };

  return (
    <main className="relative min-h-svh overflow-hidden bg-paper text-ink transition-[background,color] duration-700" style={SCENE[scene]}>
      <Stars on={scene === "night"} />
      <div className="relative mx-auto flex min-h-svh max-w-[760px] flex-col px-4 py-8 sm:px-6">
        <header className="flex items-center justify-between gap-4">
          <Image src={scene === "night" ? "/brand/logo-white.png" : "/brand/logo-red.png"} alt="Founders" width={96} height={64} className="h-auto w-[86px] shrink-0" />
          <Sky scene={scene} />
          <div className="flex shrink-0 items-center gap-1.5" aria-label={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((s, i) => (
              <div key={s} className={cx("h-1.5 rounded-full transition-all duration-500", i <= step ? "w-8 bg-red" : "w-4 bg-line-2")} />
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
            <motion.section key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
              {step === 0 && (
                <>
                  <H title={isRedo ? "Let’s rebuild your plan" : `Hi ${name}! Tell us about you`} sub="Your plan, reports and reminders are built around this." />
                  <Label>How old are you?</Label>
                  <AgeStepper value={q.age ?? 18} onChange={(v) => set("age", v)} />
                  <Label hint="Choose all that apply">Why do you need IELTS?</Label>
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
                  <H title="What band are you aiming for?" sub="Everything in your plan is measured against this number." />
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
                      Not booked yet
                    </Choice>
                    {q.examDate ? <Countdown date={q.examDate} /> : null}
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <H title="Where are you now?" sub="Your first tests will refine this automatically." />
                  <Label>Have you taken IELTS before?</Label>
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
              {step === 3 && (
                <>
                  <H title="What feels hardest?" sub="Pick the skills, then the exact question types. Your real answers keep updating this." />
                  <Label hint="Choose all that apply">Skills that feel hard</Label>
                  <div className="flex flex-wrap gap-2">
                    {["Reading", "Listening", "Writing", "Speaking"].map((g) => (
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
                  {hard.includes("Speaking") ? (
                    <FollowUp title="Speaking — what is hardest? (practised in the Founders Speaking bot)">
                      {Object.entries(SPEAKING_FOCUS).map(([id, label]) => (
                        <Choice key={id} multi active={!!q.speakingFocus?.includes(id)} onClick={() => set("speakingFocus", toggle(q.speakingFocus, id))}>
                          {label}
                        </Choice>
                      ))}
                    </FollowUp>
                  ) : null}
                  <Label hint="Choose all that apply">General</Label>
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
                    {[30, 45, 60, 90, 120].map((m) => (
                      <Choice key={m} active={q.dailyMinutes === m} onClick={() => set("dailyMinutes", m)}>
                        {m} min
                      </Choice>
                    ))}
                    <WeekHours minutes={q.dailyMinutes} days={q.days.length} />
                  </div>
                  <Label hint="Choose one or more, or keep it balanced">Main focus</Label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Choice active={!q.focusSkills?.length} onClick={() => setQ((p) => ({ ...p, focusSkills: [], focus: "balanced" }))}>
                      Balanced
                    </Choice>
                    {(["listening", "reading", "writing"] as const).map((f) => (
                      <Choice
                        key={f}
                        multi
                        active={!!q.focusSkills?.includes(f)}
                        onClick={() => {
                          const focusSkills = toggle(q.focusSkills, f);
                          setQ((p) => ({ ...p, focusSkills, focus: focusSkills[0] ?? "balanced" }));
                        }}
                        className="capitalize"
                      >
                        {f}
                      </Choice>
                    ))}
                  </div>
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

/** Sun or moon travelling an arc between the logo and the progress bar. Decorative only. */
function Sky({ scene }: { scene: Time | "day" }) {
  const pos: Record<Time | "day", { x: string; y: number; o: number }> = {
    day: { x: "50%", y: 40, o: 0 },
    morning: { x: "12%", y: 26, o: 1 },
    afternoon: { x: "50%", y: 2, o: 1 },
    evening: { x: "88%", y: 26, o: 1 },
    night: { x: "50%", y: 8, o: 1 },
  };
  const p = pos[scene];
  const night = scene === "night";
  return (
    <div aria-hidden className="pointer-events-none relative h-12 min-w-0 flex-1">
      <motion.div
        className="absolute h-8 w-8 -translate-x-1/2 rounded-full"
        initial={false}
        animate={{ left: p.x, top: p.y, opacity: p.o }}
        transition={{ type: "spring", stiffness: 50, damping: 16 }}
        style={{
          background: night
            ? "radial-gradient(circle at 62% 38%, transparent 0 34%, #f7f6f4 35% 60%, transparent 61%)"
            : scene === "evening"
              ? "radial-gradient(circle, var(--red) 0 42%, rgb(237 21 21 / 0.2) 43%, transparent 70%)"
              : "radial-gradient(circle, var(--skip-line) 0 40%, rgb(250 204 21 / 0.28) 41%, transparent 70%)",
        }}
      />
    </div>
  );
}

function Stars({ on }: { on: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden">
      <AnimatePresence>
        {on
          ? STARS.map(([x, y, s], i) => (
              <motion.span
                key={i}
                className="absolute rounded-full bg-[#f7f6f4]"
                style={{ left: `${x}%`, top: y, width: s, height: s }}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.15, 0.7, 0.25] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 2.4 + (i % 4) * 0.6, repeat: Infinity, repeatType: "mirror", delay: i * 0.08 }}
              />
            ))
          : null}
      </AnimatePresence>
    </div>
  );
}
const STARS: [number, number, number][] = [
  [8, 40, 2], [17, 110, 2], [26, 64, 2], [35, 22, 2], [44, 130, 2], [53, 50, 2], [61, 96, 2], [69, 30, 2], [91, 52, 2], [95, 140, 2], [5, 170, 2], [40, 190, 2], [64, 180, 2], [84, 210, 2],
];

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
                <motion.div className="absolute inset-x-0 bottom-0 bg-red" initial={false} animate={{ height: `${fill * 100}%` }} transition={{ duration: 0.35, delay: i * 0.025 }} />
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
      {hint ? <span className="text-[12px] text-muted/80">· {hint}</span> : null}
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
        "flex h-11 items-center gap-2 rounded-xl border px-4 text-[14px] font-medium transition-all duration-150 active:scale-[0.97]",
        active ? "border-ink bg-ink text-white shadow-[0_8px_20px_-12px_rgb(31_32_35/0.6)]" : "border-line bg-card text-ink hover:border-line-2",
        className,
      )}
    >
      {multi ? (
        <span className={cx("grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border transition-colors", active ? "border-white bg-white text-ink" : "border-line-2")}>
          {active ? <Check size={11} strokeWidth={3.5} /> : null}
        </span>
      ) : null}
      {children}
    </button>
  );
}
