"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useState } from "react";
import { AlertTriangle, Clock, Headphones, ListChecks, Maximize, Play, RotateCcw } from "lucide-react";
import { cx } from "@/components/ui";
import type { Scope } from "@/lib/tests/engine";

/** Returns false when the browser refuses full screen (iOS Safari, embedded views) — the exam still works. */
export async function enterFullscreen(): Promise<boolean> {
  if (document.fullscreenElement) return true;
  try {
    // some embedded browsers never settle the promise — don't let that block the exam
    const req = document.documentElement.requestFullscreen({ navigationUI: "hide" }).then(() => true);
    return await Promise.race([req, new Promise<boolean>((r) => setTimeout(() => r(!!document.fullscreenElement), 1500))]);
  } catch {
    return false;
  }
}

export function ReadyScreen(p: {
  testId: string;
  title: string;
  skill: string;
  scope: Scope;
  scopeName: string;
  minutes: number;
  questions: number;
  parts: string[];
  assignmentId: string | null;
  resumeId: string | null;
  previousAttempts: number;
  isMock: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    // must run inside the click (user gesture) for the browser to allow fullscreen
    const fs = enterFullscreen();
    if (p.resumeId) {
      await fs;
      router.push(`/exam/${p.resumeId}`);
      return;
    }
    const res = await fetch("/api/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ testId: p.testId, scope: p.scope, assignmentId: p.assignmentId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      setError(data.error ?? "Could not start the test.");
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      return;
    }
    await fs;
    router.push(`/exam/${data.id}`);
  };

  const rules = [
    { icon: Clock, text: `The timer (${p.minutes} minutes) starts the moment you press START and cannot be paused.` },
    { icon: Maximize, text: "The test opens in full screen and Esc is locked. Leaving the exam screen hides the test and counts as a warning — the 3rd warning ends the test with a score of 0." },
    { icon: ListChecks, text: "When time runs out your answers are submitted automatically — even if you don’t press Submit." },
    ...(p.skill === "listening" ? [{ icon: Headphones, text: "Use headphones. The recording plays once, exactly like the real test." }] : []),
  ];

  return (
    <div className="mx-auto max-w-[760px] py-4">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
        className="overflow-hidden rounded-[24px] border border-line bg-card shadow-card"
      >
        <div className="relative overflow-hidden bg-ink px-7 py-8 text-white sm:px-10">
          <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(237,21,21,0.55),transparent_65%)]" />
          <div className="relative flex items-center gap-3">
            <Image src="/brand/mark-white.png" alt="" width={26} height={28} />
            <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-white/60">
              {p.isMock ? "Exam mock" : "IELTS " + p.skill} · {p.scopeName}
            </span>
          </div>
          <h1 className="relative mt-4 font-display text-[30px] font-extrabold leading-tight sm:text-[36px]">{p.title}</h1>
          <div className="relative mt-5 flex flex-wrap gap-6 text-[13px] text-white/70">
            <Meta label="Time" value={`${p.minutes} min`} />
            {p.questions ? <Meta label="Questions" value={String(p.questions)} /> : <Meta label="Tasks" value={String(p.parts.length)} />}
            <Meta label="Attempts so far" value={String(p.previousAttempts)} />
          </div>
        </div>

        <div className="px-7 py-7 sm:px-10">
          {p.parts.length > 1 || p.skill === "reading" ? (
            <div className="mb-6">
              <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-muted">In this test</div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {p.parts.map((t, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2 text-[13.5px]">
                    <span className="tabular grid h-6 w-6 shrink-0 place-items-center rounded-md bg-card text-[12px] font-bold">{i + 1}</span>
                    <span className="truncate">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <ul className="space-y-3">
            {rules.map((r, i) => (
              <li key={i} className="flex gap-3 text-[14px] text-ink-2">
                <r.icon size={18} className="mt-0.5 shrink-0 text-red" />
                {r.text}
              </li>
            ))}
          </ul>

          {error ? (
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-[13.5px] text-red-600">
              <AlertTriangle size={16} /> {error}
            </div>
          ) : null}

          <div className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-line-2 bg-paper/60 px-6 py-7 text-center">
            <div className="font-display text-[20px] font-extrabold">{p.resumeId ? "Your test is still running." : "Are you ready to start?"}</div>
            <p className="-mt-2 text-[13.5px] text-muted">{p.resumeId ? "The timer did not stop while you were away." : "Make sure you have time to finish without interruptions."}</p>
            <button
              onClick={start}
              disabled={busy}
              className={cx(
                "group relative flex h-14 min-w-[240px] items-center justify-center gap-3 overflow-hidden rounded-2xl bg-red px-8 font-display text-[17px] font-extrabold tracking-wide text-white shadow-[0_16px_36px_-16px_rgb(237_21_21/0.9)] transition hover:bg-red-600 active:scale-[0.98] disabled:opacity-70",
              )}
            >
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              {busy ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : p.resumeId ? <RotateCcw size={18} /> : <Play size={18} fill="currentColor" />}
              {p.resumeId ? "RESUME EXAM" : "START EXAM"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-white/50">{label}</div>
      <div className="font-display tabular mt-0.5 text-[20px] font-extrabold text-white">{value}</div>
    </div>
  );
}
