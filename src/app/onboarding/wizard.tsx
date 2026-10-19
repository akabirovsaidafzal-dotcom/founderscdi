"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { buildPlan } from "./actions";
import type { Questionnaire } from "@/lib/plan";
import { cx } from "@/components/ui";
import { CATEGORY_LABEL } from "@/lib/tests/engine";
import { LISTENING_TYPES, READING_TYPES, SPEAKING_FOCUS, WRITING_FOCUS } from "@/lib/weakness";

const STRUGGLES: { id: string; label: string; group: string }[] = [
  { id: "TRUE_FALSE_NOT_GIVEN", label: "True / False / Not Given", group: "Reading" },
  { id: "YES_NO_NOT_GIVEN", label: "Yes / No / Not Given", group: "Reading" },
  { id: "MATCHING_HEADINGS", label: "Matching headings", group: "Reading" },
  { id: "MATCHING_INFORMATION", label: "Which paragraph contains…", group: "Reading" },
  { id: "MULTIPLE_CHOICE", label: "Multiple choice", group: "Reading" },
  { id: "SUMMARY_COMPLETION", label: "Summary completion", group: "Reading" },
  { id: "NOTE_COMPLETION", label: "Note / form completion", group: "Listening" },
  { id: "MAP_LABELING", label: "Maps & plans", group: "Listening" },
  { id: "MATCHING", label: "Matching speakers / options", group: "Listening" },
  { id: "WRITING_TASK1", label: "Task 1 (graphs, processes)", group: "Writing" },
  { id: "WRITING_TASK2", label: "Task 2 essays", group: "Writing" },
  { id: "VOCABULARY", label: "Vocabulary", group: "General" },
  { id: "TIME_MANAGEMENT", label: "Running out of time", group: "General" },
  { id: "SPELLING", label: "Spelling", group: "General" },
];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const BANDS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

export function Wizard({ name, studentId, isRedo }: { name: string; studentId: string | null; isRedo: boolean }) {
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [q, setQ] = useState<Questionnaire>({
    targetBand: 7,
    examDate: null,
    goal: "university",
    previousIelts: null,
    selfLevel: "intermediate",
    struggles: [],
    dailyMinutes: 60,
    days: [1, 2, 3, 4, 5, 6],
    focus: "balanced",
    weakTypes: { reading: [], listening: [] },
    writingFocus: [],
    speakingFocus: [],
  });
  const [hard, setHard] = useState<string[]>([]);
  const toggle = (list: string[] | undefined, id: string) => ((list ?? []).includes(id) ? (list ?? []).filter((x) => x !== id) : [...(list ?? []), id]);
  const set = <K extends keyof Questionnaire>(k: K, v: Questionnaire[K]) => setQ((p) => ({ ...p, [k]: v }));
  const steps = ["Goal", "Level", "Challenges", "Schedule"];
  const last = step === steps.length - 1;

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(237,21,21,0.14),transparent_65%)]" />
      <div className="relative mx-auto flex min-h-dvh max-w-[760px] flex-col px-4 py-8 sm:px-6">
        <header className="flex items-center justify-between">
          <Image src="/brand/logo-red.png" alt="Founders" width={96} height={64} className="h-auto w-[86px]" />
          <div className="flex items-center gap-1.5">
            {steps.map((s, i) => (
              <div key={s} className={cx("h-1.5 rounded-full transition-all duration-500", i <= step ? "w-8 bg-red" : "w-4 bg-line-2")} />
            ))}
          </div>
        </header>

        {studentId && step === 0 ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8 flex items-center gap-4 rounded-2xl border border-line bg-card p-4 shadow-soft">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-red text-white">
              <Sparkles size={20} />
            </div>
            <div className="flex-1">
              <div className="text-[13px] text-muted">Your personal Student ID</div>
              <div className="font-display tabular text-[22px] font-extrabold tracking-wide">{studentId}</div>
            </div>
            <div className="hidden max-w-[220px] text-[12.5px] text-muted sm:block">Use it to sign in, register for mocks and receive points.</div>
          </motion.div>
        ) : null}

        <div className="flex-1 py-8">
          <AnimatePresence mode="wait">
            <motion.section key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
              {step === 0 && (
                <>
                  <H title={isRedo ? "Let’s rebuild your plan" : `Hi ${name}! What are you aiming for?`} sub="Your plan, reports and reminders are built around this goal." />
                  <Label>Target overall band</Label>
                  <div className="flex flex-wrap gap-2">
                    {BANDS.filter((b) => b >= 5).map((b) => (
                      <Choice key={b} active={q.targetBand === b} onClick={() => set("targetBand", b)} className="w-16 justify-center font-display text-[17px] font-extrabold">
                        {b.toFixed(1)}
                      </Choice>
                    ))}
                  </div>
                  <Label>Why do you need IELTS?</Label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(
                      [
                        ["university", "University"],
                        ["work", "Work"],
                        ["immigration", "Immigration"],
                        ["personal", "Personal goal"],
                      ] as const
                    ).map(([v, l]) => (
                      <Choice key={v} active={q.goal === v} onClick={() => set("goal", v)}>
                        {l}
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
                      className="h-11 rounded-xl border border-line-2 bg-card px-3 text-[14px]"
                    />
                    <Choice active={!q.examDate} onClick={() => set("examDate", null)}>
                      Not booked yet
                    </Choice>
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <H title="Where are you now?" sub="We’ll refine this automatically after your first tests." />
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
                        {(
                          [
                            ["beginner", "Pre-intermediate", "I understand simple texts slowly"],
                            ["intermediate", "Intermediate", "I can read articles but miss details"],
                            ["upper", "Upper-intermediate", "Comfortable, but IELTS feels tricky"],
                            ["advanced", "Advanced", "I need polish and exam strategy"],
                          ] as const
                        ).map(([v, l, d]) => (
                          <Choice key={v} active={q.selfLevel === v} onClick={() => set("selfLevel", v)} className="h-auto flex-col items-start py-3 text-left">
                            <span className="font-semibold">{l}</span>
                            <span className="text-[12.5px] font-normal opacity-70">{d}</span>
                          </Choice>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <H title="What feels hardest?" sub="Choose the skills first — then tell us exactly which question types. Your real answers will keep updating this." />
                  <Label>Skills that feel hard</Label>
                  <div className="flex flex-wrap gap-2">
                    {["Reading", "Listening", "Writing", "Speaking"].map((g) => {
                      const on = hard.includes(g);
                      return (
                        <Choice key={g} active={on} onClick={() => setHard(toggle(hard, g))}>
                          {on ? <Check size={14} /> : null}
                          {g}
                        </Choice>
                      );
                    })}
                  </div>
                  {hard.includes("Reading") ? (
                    <FollowUp title="Reading — which question types?">
                      {READING_TYPES.map((id) => (
                        <Choice key={id} active={!!q.weakTypes?.reading?.includes(id)} onClick={() => set("weakTypes", { ...q.weakTypes, reading: toggle(q.weakTypes?.reading, id) })}>
                          {q.weakTypes?.reading?.includes(id) ? <Check size={14} /> : null}
                          {CATEGORY_LABEL[id]}
                        </Choice>
                      ))}
                    </FollowUp>
                  ) : null}
                  {hard.includes("Listening") ? (
                    <FollowUp title="Listening — which question types?">
                      {LISTENING_TYPES.map((id) => (
                        <Choice key={id} active={!!q.weakTypes?.listening?.includes(id)} onClick={() => set("weakTypes", { ...q.weakTypes, listening: toggle(q.weakTypes?.listening, id) })}>
                          {q.weakTypes?.listening?.includes(id) ? <Check size={14} /> : null}
                          {CATEGORY_LABEL[id]}
                        </Choice>
                      ))}
                    </FollowUp>
                  ) : null}
                  {hard.includes("Writing") ? (
                    <FollowUp title="Writing — what is hardest?">
                      {Object.entries(WRITING_FOCUS).map(([id, label]) => (
                        <Choice key={id} active={!!q.writingFocus?.includes(id)} onClick={() => set("writingFocus", toggle(q.writingFocus, id))}>
                          {q.writingFocus?.includes(id) ? <Check size={14} /> : null}
                          {label}
                        </Choice>
                      ))}
                    </FollowUp>
                  ) : null}
                  {hard.includes("Speaking") ? (
                    <FollowUp title="Speaking — what is hardest? (practised in the Founders Speaking bot)">
                      {Object.entries(SPEAKING_FOCUS).map(([id, label]) => (
                        <Choice key={id} active={!!q.speakingFocus?.includes(id)} onClick={() => set("speakingFocus", toggle(q.speakingFocus, id))}>
                          {q.speakingFocus?.includes(id) ? <Check size={14} /> : null}
                          {label}
                        </Choice>
                      ))}
                    </FollowUp>
                  ) : null}
                  <Label>General</Label>
                  <div className="flex flex-wrap gap-2">
                    {STRUGGLES.filter((s) => s.group === "General").map((s) => {
                      const on = q.struggles.includes(s.id);
                      return (
                        <Choice key={s.id} active={on} onClick={() => set("struggles", on ? q.struggles.filter((x) => x !== s.id) : [...q.struggles, s.id])}>
                          {on ? <Check size={14} /> : null}
                          {s.label}
                        </Choice>
                      );
                    })}
                  </div>
                </>
              )}
              {step === 3 && (
                <>
                  <H title="How much time do you have?" sub="Be realistic — a plan you can keep beats an ambitious one you abandon." />
                  <Label>Study days</Label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((d, i) => {
                      const on = q.days.includes(i);
                      return (
                        <Choice key={d} active={on} onClick={() => set("days", on ? q.days.filter((x) => x !== i) : [...q.days, i].sort())} className="w-14 justify-center">
                          {d}
                        </Choice>
                      );
                    })}
                  </div>
                  <Label>Minutes per day</Label>
                  <div className="flex flex-wrap gap-2">
                    {[30, 45, 60, 90, 120].map((m) => (
                      <Choice key={m} active={q.dailyMinutes === m} onClick={() => set("dailyMinutes", m)}>
                        {m} min
                      </Choice>
                    ))}
                  </div>
                  <Label>Main focus</Label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(["balanced", "listening", "reading", "writing"] as const).map((f) => (
                      <Choice key={f} active={q.focus === f} onClick={() => set("focus", f)} className="capitalize">
                        {f}
                      </Choice>
                    ))}
                  </div>
                </>
              )}
            </motion.section>
          </AnimatePresence>
        </div>

        <footer className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-paper/90 py-4 backdrop-blur">
          <button
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className={cx("flex h-11 items-center gap-2 rounded-xl px-4 text-[14px] font-semibold text-muted hover:bg-paper-2", step === 0 && "invisible")}
          >
            <ArrowLeft size={16} /> Back
          </button>
          <button
            disabled={pending || (step === 3 && !q.days.length)}
            onClick={() => (last ? start(() => buildPlan(q)) : setStep((s) => s + 1))}
            className="flex h-12 items-center gap-2 rounded-xl bg-red px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgb(237_21_21/0.9)] transition hover:bg-red-600 disabled:opacity-60"
          >
            {pending ? "Building your plan…" : last ? "Build my plan" : "Continue"}
            {pending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <ArrowRight size={16} />}
          </button>
        </footer>
      </div>
    </main>
  );
}

function H({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-2">
      <h1 className="font-display text-[30px] font-extrabold leading-tight sm:text-[34px]">{title}</h1>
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
function Label({ children }: { children: React.ReactNode }) {
  return <div className="mb-2.5 mt-7 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{children}</div>;
}
function Choice({ active, children, onClick, className }: { active: boolean; children: React.ReactNode; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex h-11 items-center gap-2 rounded-xl border px-4 text-[14px] font-medium transition-all duration-150 active:scale-[0.97]",
        active ? "border-ink bg-ink text-white shadow-[0_8px_20px_-12px_rgba(0,0,0,0.6)]" : "border-line bg-card text-ink hover:border-line-2",
        className,
      )}
    >
      {children}
    </button>
  );
}
