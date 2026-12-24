"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Flag, Maximize, Settings2, StickyNote, Volume2, Wifi, WifiOff, Check } from "lucide-react";
import type { Annotation, Answers, Part, TestContent } from "@/lib/tests/types";
import { AnnotationProvider, AnnotText, Rich } from "./annotate";
import { GroupView } from "./questions";
import { playlists, positionAt } from "@/lib/tests/playback";
import { enterFullscreen } from "./ready-screen";

type Props = {
  attemptId: string;
  content: TestContent;
  audioUrl: string | null;
  fullScope: boolean;
  mode: string;
  title: string;
  candidate: { name: string; id: string };
  deadlineAt: string;
  startedAt: string;
  serverNow: number;
  initialAnswers: Answers;
  initialAnnotations: Annotation[];
  initialFlags: string[];
  requireFullscreen: boolean;
  next: { testId: string; title: string; skill: string; minutes: number; assignmentId: string } | null;
  mockTitle: string | null;
  durationMin: number;
};

type Phase = "running" | "submitting" | "unsent" | "done";
type SubmitOpts = { auto?: boolean; forfeit?: boolean };
/** How long one submit request may hang, and how often an unsent exam is tried again. */
const SUBMIT_TIMEOUT_MS = 20_000;
const RESEND_EVERY_MS = 8_000;
type NavQ = { qid: string; number: number; partIndex: number };

const SKILL_LABEL: Record<string, string> = { listening: "IELTS Listening", reading: "IELTS Reading", writing: "IELTS Writing" };

/** Length of a recording in seconds, or null if it can't be loaded within 20 seconds. */
const audioLength = (src: string) =>
  new Promise<number | null>((res) => {
    const a = new Audio();
    a.preload = "metadata";
    a.onloadedmetadata = () => res(Number.isFinite(a.duration) ? a.duration : null);
    a.onerror = () => res(null);
    setTimeout(() => res(null), 20_000);
    a.src = src;
  });

export function ExamRunner(p: Props) {
  const router = useRouter();
  // offset between the server clock and this device, so a wrong device clock can't stretch the timer
  const [skewMs] = useState(() => p.serverNow - Date.now());
  const skew = useRef(skewMs);
  const deadline = new Date(p.deadlineAt).getTime();
  const [now, setNow] = useState(() => p.serverNow);
  const [answers, setAnswers] = useState<Answers>(p.initialAnswers ?? {});
  const [annotations, setAnnotations] = useState<Annotation[]>(p.initialAnnotations ?? []);
  const [flags, setFlags] = useState<Set<string>>(new Set(p.initialFlags ?? []));
  const [partIndex, setPartIndex] = useState(0);
  const [activeQ, setActiveQ] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("running");
  const [modal, setModal] = useState<null | "leave" | "submit" | "timeup" | "settings" | "notes" | "tabwarn">(null);
  const [fsGate, setFsGate] = useState(false);
  const [away, setAway] = useState(false);
  const [strikes, setStrikes] = useState(0);
  const awayRef = useRef(false);
  const [saved, setSaved] = useState<"saved" | "saving" | "offline">("saved");
  const [size, setSize] = useState<"md" | "lg" | "xl">("md");
  const [contrast, setContrast] = useState<"std" | "dark">("std");
  const [split, setSplit] = useState(50);
  const [volume, setVolume] = useState(0.9);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [doneInfo, setDoneInfo] = useState<{ band: number | null; status: string } | null>(null);
  const submittedRef = useRef(false);
  // submitted by the student (or the clock) but not yet confirmed by the server
  const unsent = useRef<SubmitOpts | null>(null);
  const sending = useRef(false);
  const [signedOut, setSignedOut] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const skill = p.content.skill;
  const isWriting = skill === "writing";
  const parts = p.content.parts;
  const part: Part | undefined = parts[partIndex];
  // the recordings to play, best first, and the file playing now; `at` is null until the clock says where to start
  const lists = playlists(p.content, p.audioUrl, p.fullScope, part);
  const [play, setPlay] = useState<{ list: number; track: number; at: number | null }>({ list: 0, track: 0, at: null });
  const audioSrc = lists[play.list]?.[play.track] ?? null;
  const nextSrc = lists[play.list]?.[play.track + 1] ?? null;

  const nav: NavQ[] = useMemo(() => {
    const out: NavQ[] = [];
    parts.forEach((pt, pi) => pt.groups.forEach((g) => g.questions.forEach((q) => (q.numbers ?? [q.number]).forEach((n) => out.push({ qid: q.id, number: n, partIndex: pi })))));
    return out;
  }, [parts]);

  /* ───────── timer ───────── */
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + skew.current), 250);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, deadline - now);

  /* ───────── saving ───────── */
  const latest = useRef({ answers, annotations, flags });
  useEffect(() => {
    latest.current = { answers, annotations, flags };
  }, [answers, annotations, flags]);
  const dirty = useRef(false);
  const save = useCallback(
    async (extra: Record<string, unknown> = {}) => {
      if (submittedRef.current && !extra.annotationsOnly) return;
      setSaved("saving");
      try {
        const r = await fetch(`/api/attempts/${p.attemptId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          keepalive: true,
          body: JSON.stringify({ answers: latest.current.answers, annotations: latest.current.annotations, flags: [...latest.current.flags], ...extra }),
        });
        if (!r.ok) throw new Error();
        const data = await r.json();
        dirty.current = false;
        setSaved("saved");
        if (typeof data.violations === "number") setStrikes(data.violations);
        if (data.status === "forfeited" && !submittedRef.current) {
          submittedRef.current = true;
          setPhase("done");
          if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
          window.location.replace(`/student/history/${p.attemptId}?left=1`);
          return;
        }
        if (data.status && data.status !== "in_progress" && !submittedRef.current) {
          submittedRef.current = true;
          setPhase("done");
          setModal("timeup");
        }
      } catch {
        setSaved("offline");
      }
    },
    [p.attemptId],
  );
  useEffect(() => {
    if (phase !== "running") return;
    dirty.current = true;
    const t = setTimeout(() => save(), 1200);
    return () => clearTimeout(t);
  }, [answers, annotations, flags, phase, save]);
  useEffect(() => {
    const t = setInterval(() => dirty.current && save(), 15000);
    return () => clearInterval(t);
  }, [save]);

  /* ───────── submit ───────── */
  const finish = useCallback(async () => {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    router.replace(`/student/history/${p.attemptId}?just=1`);
  }, [p.attemptId, router]);

  /** One submit request. True only when the server confirmed it: the exam never says "submitted" before that. */
  const send = useCallback(
    async (opts: SubmitOpts) => {
      if (sending.current) return false;
      sending.current = true;
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), SUBMIT_TIMEOUT_MS);
      let info: { band: number | null; status: string };
      try {
        const r = await fetch(`/api/attempts/${p.attemptId}/submit`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ answers: latest.current.answers, annotations: latest.current.annotations, ...opts }),
          signal: abort.signal,
        });
        setSignedOut(r.status === 401);
        if (!r.ok) return false;
        info = await r.json();
      } catch {
        setSignedOut(false);
        return false;
      } finally {
        clearTimeout(timer);
        sending.current = false;
      }
      unsent.current = null;
      setDoneInfo(info);
      setPhase("done");
      if (opts.forfeit) {
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
        router.replace(`/student/history/${p.attemptId}?left=1`);
        return true;
      }
      setModal(opts.auto ? "timeup" : null);
      if (!opts.auto && !p.next) finish();
      return true;
    },
    [p.attemptId, p.next, finish, router],
  );

  const submit = useCallback(
    async (opts: SubmitOpts) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      unsent.current = opts;
      setPhase("submitting");
      audioRef.current?.pause();
      for (let i = 0; i < 3; i++) {
        if (i) await new Promise((res) => setTimeout(res, 1500 * i));
        if (await send(opts)) return;
      }
      setModal(null);
      setPhase("unsent");
    },
    [send],
  );

  // not confirmed yet: the answers stay locked on this page and are sent again until the server has them
  useEffect(() => {
    if (phase !== "unsent") return;
    const again = () => unsent.current && send(unsent.current);
    const t = setInterval(again, RESEND_EVERY_MS);
    window.addEventListener("online", again);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", again);
    };
  }, [phase, send]);

  useEffect(() => {
    // time is up: submit automatically, even if the student never presses Submit
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (left <= 0 && phase === "running") submit({ auto: true });
  }, [left, phase, submit]);

  /* ───────── exam-screen lock ─────────
   * Browsers never let a page stop Esc from leaving full screen, so instead:
   *  - in full screen the Esc key is locked (Chrome/Edge: Esc must then be held for ~2 s),
   *  - the moment the exam is not the focused full-screen window (Esc, Alt+Tab, Win key,
   *    another app or tab) the questions and passage are covered completely — nothing can be
   *    looked up while reading them, and the timer keeps running,
   *  - every time counts as a warning on the server; the 3rd ends the attempt with a score of 0.
   */
  const lockKeys = () => {
    const kb = (navigator as Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard;
    kb?.lock?.(["Escape"]).catch(() => {});
  };
  const leaveScreen = useCallback(() => {
    if (submittedRef.current || awayRef.current) return;
    awayRef.current = true;
    setAway(true);
    save({ violation: true });
  }, [save]);
  const returnToExam = async () => {
    // ask for full screen again; if the browser refuses (some phones and embedded browsers), continue anyway —
    // the warning has already been counted
    if (p.requireFullscreen) await enterFullscreen();
    lockKeys();
    awayRef.current = false;
    setAway(false);
    setFsGate(false);
  };

  useEffect(() => {
    const fsSupported = typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
    // a resumed or refreshed exam must return to full screen first (the timer keeps running)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p.requireFullscreen && fsSupported && !document.fullscreenElement) setFsGate(true);
    if (document.fullscreenElement) lockKeys();
    const onFs = () => {
      if (submittedRef.current) return;
      if (document.fullscreenElement) lockKeys();
      else if (p.requireFullscreen) leaveScreen();
    };
    const onVis = () => {
      if (!submittedRef.current && document.visibilityState === "hidden") leaveScreen();
    };
    const onBlur = () => {
      if (!submittedRef.current && p.requireFullscreen) leaveScreen();
    };
    const onBefore = (e: BeforeUnloadEvent) => {
      if (submittedRef.current && !unsent.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    window.addEventListener("beforeunload", onBefore);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("beforeunload", onBefore);
    };
  }, [p.requireFullscreen, leaveScreen]);

  /* ───────── listening audio ───────── */
  useEffect(() => {
    const a = audioRef.current;
    if (!a || skill !== "listening") return;
    a.volume = volume;
  }, [volume, skill]);
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !audioSrc) return;
    const list = lists[play.list];
    let stale = false;
    const start = (at: number) => {
      if (at) a.currentTime = at;
      a.play()
        .then(() => !stale && setAudioBlocked(false))
        .catch(() => !stale && setAudioBlocked(true));
    };
    const go = async () => {
      if (play.at !== null) return start(play.at);
      if (!p.fullScope) return start(part?.audioStartSec ?? 0);
      // in a full test the recording plays once from where it should be given elapsed time
      const elapsed = () => (Date.now() + skew.current - new Date(p.startedAt).getTime()) / 1000;
      if (elapsed() <= 3) return start(0);
      if (list.length === 1) return start(Number.isFinite(a.duration) && elapsed() < a.duration ? elapsed() : 0);
      // start at once when still in the first part; measure later parts only when they are needed
      const lengths = [a.duration];
      let pos = positionAt(lengths, elapsed());
      while (!pos && lengths.length < list.length) {
        const next = await audioLength(list[lengths.length]);
        if (stale) return;
        if (next === null) return setAudioError(true);
        lengths.push(next);
        pos = positionAt(lengths, elapsed());
      }
      if (!pos) return; // every part has already been played
      if (pos.track === play.track) start(pos.at);
      else setPlay({ list: play.list, ...pos });
    };
    const fail = () => {
      if (stale) return;
      if (play.list + 1 < lists.length) setPlay({ list: play.list + 1, track: 0, at: null });
      else setAudioError(true);
    };
    const ended = () => {
      if (!submittedRef.current && play.track + 1 < list.length) setPlay({ list: play.list, track: play.track + 1, at: 0 });
    };
    a.addEventListener("error", fail);
    a.addEventListener("ended", ended);
    a.addEventListener("loadedmetadata", go, { once: true });
    // the file may already have loaded or failed before hydration attached the listeners
    if (a.error) fail();
    else if (a.readyState >= 1) {
      a.removeEventListener("loadedmetadata", go);
      void go();
    }
    return () => {
      stale = true;
      a.removeEventListener("error", fail);
      a.removeEventListener("ended", ended);
      a.removeEventListener("loadedmetadata", go);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioSrc, play]);

  /* ───────── navigation ───────── */
  const goTo = (qid: string) => {
    const n = nav.find((x) => x.qid === qid);
    if (!n) return;
    setActiveQ(qid);
    if (n.partIndex !== partIndex) setPartIndex(n.partIndex);
    requestAnimationFrame(() =>
      setTimeout(() => {
        const el = document.getElementById(`q-${qid}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        (el?.querySelector("input,select,textarea") as HTMLElement | null)?.focus({ preventScroll: true });
      }, 30),
    );
  };
  const step = (d: number) => {
    if (isWriting) return setPartIndex((i) => Math.min(parts.length - 1, Math.max(0, i + d)));
    const uniq = nav.filter((x, i) => nav.findIndex((y) => y.qid === x.qid) === i);
    const cur = uniq.findIndex((x) => x.qid === activeQ);
    const target = uniq[Math.min(uniq.length - 1, Math.max(0, cur + d))];
    if (target) goTo(target.qid);
  };

  const answered = (qid: string) => {
    const v = answers[qid];
    return Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim());
  };
  const setAnswer = (qid: string, v: string | string[]) => setAnswers((a) => ({ ...a, [qid]: v }));
  const toggleFlag = () => activeQ && setFlags((f) => (f.has(activeQ) ? new Set([...f].filter((x) => x !== activeQ)) : new Set([...f, activeQ])));
  const unanswered = nav.filter((n, i) => nav.findIndex((y) => y.qid === n.qid) === i).filter((n) => !answered(n.qid)).length;

  const lastFive = left <= 5 * 60000;
  const secs = Math.max(0, Math.ceil(left / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const timeText = secs >= 3600 ? `${Math.floor(secs / 3600)}:${pad(Math.floor((secs % 3600) / 60))}:${pad(secs % 60)}` : `${pad(Math.floor(secs / 60))}:${pad(secs % 60)}`;
  const range = part ? partRange(part) : "";

  return (
    <AnnotationProvider value={annotations} onChange={setAnnotations} enabled={phase === "running"}>
      <div className="exam-root fixed inset-0 flex flex-col" data-size={size} data-contrast={contrast}>
        {/* top bar */}
        <header className="exam-panel flex h-14 shrink-0 items-center gap-3 border-b border-[#e2dfdb] bg-white px-3 sm:px-5">
          <Image src="/brand/mark-red.png" alt="Founders" width={22} height={24} />
          <div className="hidden leading-tight sm:block">
            <div className="text-[13px] font-bold tracking-wide">{p.mockTitle ? p.mockTitle.toUpperCase() : SKILL_LABEL[skill].toUpperCase()}</div>
            <div className="text-[11.5px] text-[#3a3b40]">
              Test taker: {p.candidate.name} · {p.candidate.id}
            </div>
          </div>
          <div className="flex-1" />
          <div
            className={`flex h-9 items-center gap-2 rounded-md px-3 text-[15px] font-bold tabular-nums ${lastFive ? "bg-[#f6dcd6] text-[#c70f0f]" : "text-[#1f2023]"}`}
            role="timer"
            aria-live="off"
          >
            {timeText}
          </div>
          <div className="flex-1" />
          <span className="hidden items-center gap-1 text-[11.5px] text-[#3a3b40] md:flex" title={saved === "offline" ? "Connection lost — answers are kept and will be saved when you are back online" : "Answers saved"}>
            {saved === "offline" ? <WifiOff size={14} className="text-[#c70f0f]" /> : <Wifi size={14} />}
            {saved === "saving" ? "Saving…" : saved === "offline" ? "Offline" : "Saved"}
          </span>
          {skill === "listening" ? (
            <label className="hidden items-center gap-1.5 sm:flex" title="Volume">
              <Volume2 size={17} />
              <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="w-20 accent-[#1f2023]" />
            </label>
          ) : null}
          <IconBtn title="Notes" onClick={() => setModal("notes")} badge={annotations.filter((a) => a.kind === "note").length || undefined}>
            <StickyNote size={18} />
          </IconBtn>
          <IconBtn title="Settings" onClick={() => setModal("settings")}>
            <Settings2 size={18} />
          </IconBtn>
        </header>

        {audioSrc && !p.fullScope ? (
          <div className="exam-panel shrink-0 border-b border-[#e2dfdb] bg-[#eeecea] px-4 py-1.5">
            <audio ref={audioRef} src={audioSrc} preload="auto" controls controlsList="nodownload noplaybackrate" className="h-9 w-full" />
          </div>
        ) : null}

        {/* body */}
        <div className="relative min-h-0 flex-1">
          {skill === "reading" && part ? (
            <SplitPanes split={split} setSplit={setSplit}>
              <div className="exam-panel thin-scroll h-full overflow-y-auto bg-white px-5 py-5 sm:px-8">
                <PartBox title={`Part ${part.number}`}>Read the text and answer {range}.</PartBox>
                <h2 className="mb-1 text-[20px] font-bold">{part.passage?.title}</h2>
                {part.passage?.subtitle ? <div className="mb-3 italic text-[#3a3b40]">{part.passage.subtitle}</div> : null}
                {(part.passage?.content ?? "")
                  .split(/\n\s*\n|\n/)
                  .filter((x) => x.trim())
                  .map((para, i) => (
                    <AnnotText key={i} as="p" target={`${part.id}:p:${i}`} text={para.trim()} className="exam-text mb-4 text-justify" />
                  ))}
              </div>
              <div className="exam-panel thin-scroll h-full overflow-y-auto bg-white px-5 py-5 sm:px-8">
                {part.groups.map((g) => (
                  <GroupView key={g.id} group={g} answers={answers} setAnswer={setAnswer} activeQ={activeQ} onFocusQ={setActiveQ} flags={flags} />
                ))}
              </div>
            </SplitPanes>
          ) : null}

          {skill === "listening" && part ? (
            <div className="exam-panel thin-scroll h-full overflow-y-auto bg-white">
              <div className="mx-auto max-w-[920px] px-5 py-5 sm:px-8">
                <PartBox title={`Part ${part.number}`}>Listen and answer {range}.</PartBox>
                {audioError || !audioSrc ? (
                  <div className="mb-5 flex items-center gap-2 rounded-md border border-[#ed1515] bg-[#f6dcd6] px-4 py-3 text-[14px] text-[#c70f0f]">
                    <AlertTriangle size={18} /> The recording couldn’t load. Tell your teacher; you can submit and retake later.
                  </div>
                ) : null}
                {audioBlocked && !audioError ? (
                  <button
                    onClick={() => {
                      audioRef.current?.play().then(() => setAudioBlocked(false)).catch(() => {});
                    }}
                    className="mb-5 flex w-full items-center justify-center gap-2 rounded-md bg-[#1f2023] py-3 text-[15px] font-bold text-white"
                  >
                    <Volume2 size={18} /> Click to start the recording
                  </button>
                ) : null}
                {part.groups.map((g) => (
                  <GroupView key={g.id} group={g} answers={answers} setAnswer={setAnswer} activeQ={activeQ} onFocusQ={setActiveQ} flags={flags} />
                ))}
              </div>
            </div>
          ) : null}

          {isWriting && part?.task ? (
            <SplitPanes split={split} setSplit={setSplit}>
              <div className="exam-panel thin-scroll h-full overflow-y-auto bg-white px-5 py-5 sm:px-8">
                <PartBox title={`Part ${part.task.number}`}>
                  You should spend about {part.task.suggestedMinutes} minutes on this task. Write at least {part.task.minWords} words.
                </PartBox>
                <AnnotText as="div" target={`${part.id}:prompt`} text={part.task.prompt} className="exam-text mb-4 whitespace-pre-line font-semibold" />
                {part.task.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={part.task.imageUrl} alt="Task 1 visual" className="mb-4 max-h-[460px] w-auto max-w-full rounded border border-[#e2dfdb]" />
                ) : null}
                <Rich text={part.task.instruction} className="exam-text text-[#3a3b40]" />
              </div>
              <div className="exam-panel flex h-full flex-col bg-white px-5 py-5 sm:px-8">
                <textarea
                  value={(answers[`task${part.task.number}`] as string) ?? ""}
                  onChange={(e) => setAnswer(`task${part.task!.number}`, e.target.value)}
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                  className="exam-text min-h-0 flex-1 resize-none rounded border border-[#6b6a70] p-3 outline-none focus:border-[#3a3b40]"
                  aria-label={`Task ${part.task.number} answer`}
                />
                <div className="mt-2 text-right text-[13px] text-[#3a3b40]">
                  Word count: <b>{wc((answers[`task${part.task.number}`] as string) ?? "")}</b>
                </div>
              </div>
            </SplitPanes>
          ) : null}
        </div>

        {/* bottom navigation */}
        <footer className="exam-panel flex h-[58px] shrink-0 items-center gap-2 border-t border-[#e2dfdb] bg-white px-2 sm:px-4">
          <div className="thin-scroll flex min-w-0 flex-1 items-center gap-4 overflow-x-auto">
            {parts.map((pt, pi) => {
              const qs = nav.filter((n) => n.partIndex === pi);
              const done = isWriting ? (wc((answers[`task${pt.task?.number}`] as string) ?? "") > 0 ? 1 : 0) : qs.filter((n) => answered(n.qid)).length;
              const total = isWriting ? 1 : qs.length;
              const current = pi === partIndex;
              return (
                <div key={pt.id} className="flex shrink-0 items-center gap-1.5">
                  <button
                    onClick={() => setPartIndex(pi)}
                    className={`whitespace-nowrap rounded px-2 py-1 text-[13.5px] font-bold ${current ? "text-[#1f2023]" : "text-[#3a3b40] hover:bg-black/5"}`}
                  >
                    {isWriting ? `Part ${pt.task?.number ?? pi + 1}` : `Part ${pt.number}`}
                    {!current || isWriting ? <span className="ml-1 font-normal text-[#3a3b40]">{done} of {total}</span> : null}
                  </button>
                  {current && !isWriting
                    ? qs.map((n) => (
                        <button
                          key={`${n.qid}-${n.number}`}
                          onClick={() => goTo(n.qid)}
                          className={`relative h-7 min-w-7 rounded-[3px] border px-1 text-[12.5px] font-semibold ${
                            activeQ === n.qid ? "border-[#3a3b40] ring-2 ring-[#3a3b40]/30" : "border-[#6b6a70]"
                          } ${answered(n.qid) ? "bg-[#1f2023] text-white" : "bg-white text-[#1f2023]"}`}
                          aria-label={`Question ${n.number}${answered(n.qid) ? ", answered" : ""}${flags.has(n.qid) ? ", marked for review" : ""}`}
                        >
                          {n.number}
                          {flags.has(n.qid) ? <span className="absolute -top-1.5 right-0 h-2.5 w-2.5 rounded-full border border-white bg-[#c70f0f]" /> : null}
                        </button>
                      ))
                    : null}
                </div>
              );
            })}
          </div>
          {!isWriting ? (
            <button onClick={toggleFlag} disabled={!activeQ} className={`hidden h-9 items-center gap-1.5 rounded px-3 text-[13px] font-semibold sm:flex ${activeQ && flags.has(activeQ) ? "bg-[#eeecea] text-[#c70f0f]" : "text-[#3a3b40] hover:bg-black/5"} disabled:opacity-40`}>
              <Flag size={15} /> Review
            </button>
          ) : null}
          <button onClick={() => step(-1)} className="grid h-9 w-9 place-items-center rounded bg-[#e2dfdb] hover:bg-[#e2dfdb]" aria-label="Previous">
            <ChevronLeft size={18} />
          </button>
          <button onClick={() => step(1)} className="grid h-9 w-9 place-items-center rounded bg-[#1f2023] text-white hover:bg-black" aria-label="Next">
            <ChevronRight size={18} />
          </button>
          <button
            onClick={() => setModal("submit")}
            disabled={phase !== "running"}
            className="ml-1 flex h-9 items-center gap-1.5 rounded bg-[#ed1515] px-4 text-[13.5px] font-bold text-white hover:bg-[#c70f0f] disabled:opacity-60"
          >
            <Check size={16} /> Submit
          </button>
        </footer>

        {/* overlays */}
        {fsGate && phase === "running" && !modal && !away ? (
          <Overlay solid>
            <Maximize size={28} className="mx-auto mb-3 text-[#ed1515]" />
            <h2 className="text-[20px] font-bold">This test runs in full screen</h2>
            <p className="mt-2 text-[14.5px] text-[#3a3b40]">Your timer is running. Return to full screen to continue.</p>
            <button
              onClick={async () => {
                await enterFullscreen(); // if the browser refuses, continue without the lock
                setFsGate(false);
              }}
              className="mt-5 h-11 w-full rounded-md bg-[#1f2023] text-[15px] font-bold text-white"
            >
              Enter full screen
            </button>
          </Overlay>
        ) : null}

        {away && phase === "running" ? (
          <div className="fixed inset-0 z-[90] grid place-items-center bg-[#1f2023] p-4 text-white" role="alertdialog" aria-modal="true">
            <div className="w-full max-w-[460px] text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#ed1515]">
                <AlertTriangle size={26} />
              </div>
              <h2 className="mt-5 text-[24px] font-bold">You left the exam screen</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-white/65">
                The test is hidden until you return. <b className="text-white">The timer has not stopped.</b>
              </p>
              <div className="mx-auto mt-6 flex max-w-[260px] justify-center gap-2">
                {Array.from({ length: 3 }, (_, i) => (
                  <span key={i} className={`h-2 flex-1 rounded-full ${i < strikes ? "bg-[#ed1515]" : "bg-white/15"}`} />
                ))}
              </div>
              <p className="mt-2 text-[13px] font-semibold text-[#ed1515]">
                {strikes >= 2 ? "Final warning: leaving once more ends the exam with a score of 0." : `Warning ${Math.max(1, strikes)} of 3 · at 3 the exam ends with a score of 0`}
              </p>
              <button onClick={returnToExam} className="mt-7 h-12 w-full rounded-lg bg-white text-[15px] font-bold text-[#1f2023] transition hover:bg-white/90">
                Return to the exam
              </button>
              <button onClick={() => submit({ forfeit: true })} className="mt-2 h-11 w-full rounded-lg text-[13.5px] font-semibold text-white/50 transition hover:text-white">
                Leave the exam and score 0
              </button>
            </div>
          </div>
        ) : null}

        {modal === "leave" && phase === "running" ? (
          <Overlay tone="danger">
            <AlertTriangle size={30} className="mx-auto mb-3 text-[#ed1515]" />
            <h2 className="text-[20px] font-bold">You left full-screen mode</h2>
            <p className="mt-2 text-[14.5px] leading-relaxed text-[#3a3b40]">
              Leaving the exam is not allowed. <b>If you leave now, this attempt will be submitted with a score of 0.</b> The timer has not stopped.
            </p>
            <div className="mt-5 grid gap-2">
              <button
                onClick={async () => {
                  await enterFullscreen();
                  setModal(null);
                }}
                className="h-11 rounded-md bg-[#1f2023] text-[15px] font-bold text-white"
              >
                Return to the exam
              </button>
              <button onClick={() => submit({ forfeit: true })} className="h-11 rounded-md border border-[#ed1515] text-[14.5px] font-bold text-[#c70f0f] hover:bg-[#f6dcd6]">
                Leave the exam and score 0
              </button>
            </div>
          </Overlay>
        ) : null}

        {modal === "tabwarn" && phase === "running" ? (
          <Overlay>
            <AlertTriangle size={28} className="mx-auto mb-3 text-[#c70f0f]" />
            <h2 className="text-[19px] font-bold">Stay on the exam screen</h2>
            <p className="mt-2 text-[14.5px] text-[#3a3b40]">Leaving the test was recorded. The timer kept running.</p>
            <button onClick={() => setModal(null)} className="mt-5 h-11 w-full rounded-md bg-[#1f2023] text-[15px] font-bold text-white">
              Continue the test
            </button>
          </Overlay>
        ) : null}

        {modal === "submit" && phase === "running" ? (
          <Overlay>
            <h2 className="text-[20px] font-bold">Submit your answers?</h2>
            <p className="mt-2 text-[14.5px] text-[#3a3b40]">
              {isWriting
                ? `Task 1: ${wc((answers.task1 as string) ?? "")} words · Task 2: ${wc((answers.task2 as string) ?? "")} words.`
                : unanswered
                  ? `You have ${unanswered} unanswered question${unanswered === 1 ? "" : "s"}. There is no penalty for guessing.`
                  : "You have answered every question."}{" "}
              You still have {timeText.replace(" left", "")} left.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={() => setModal(null)} className="h-11 rounded-md bg-[#e2dfdb] text-[14.5px] font-bold">
                Keep working
              </button>
              <button onClick={() => submit({})} className="h-11 rounded-md bg-[#ed1515] text-[14.5px] font-bold text-white">
                Submit now
              </button>
            </div>
          </Overlay>
        ) : null}

        {phase === "submitting" ? (
          <Overlay>
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-[3px] border-[#e2dfdb] border-t-[#ed1515]" />
            <h2 className="text-[18px] font-bold">Submitting your answers…</h2>
          </Overlay>
        ) : null}

        {phase === "unsent" ? (
          <Overlay solid>
            <div role="alert">
              <WifiOff size={28} className="mx-auto mb-3 text-[#c70f0f]" />
              <h2 className="text-[20px] font-bold">Your answers are not submitted yet</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[#3a3b40]">
                {signedOut ? "You have been signed out. Sign in again in another tab, then come back here." : "We can’t reach the server. Check your internet connection."} <b>Keep this page open:</b> your answers are here and we keep trying to send them.
              </p>
              {left <= 0 ? <p className="mt-2 text-[14.5px] text-[#c70f0f]">Time is up. Answers that arrive too late may not be counted.</p> : null}
            </div>
            <button onClick={() => unsent.current && send(unsent.current)} className="mt-5 h-11 w-full rounded-md bg-[#1f2023] text-[15px] font-bold text-white">
              Try again now
            </button>
          </Overlay>
        ) : null}

        {phase === "done" && (modal === "timeup" || p.next) ? (
          <Overlay>
            {modal === "timeup" ? (
              <>
                <h2 className="text-[20px] font-bold">Time is up</h2>
                <p className="mt-2 text-[14.5px] text-[#3a3b40]">Your answers were submitted automatically.</p>
              </>
            ) : (
              <>
                <Check size={30} className="mx-auto mb-2 text-[#3a3b40]" />
                <h2 className="text-[20px] font-bold">Section complete</h2>
              </>
            )}
            {p.next ? (
              <>
                <p className="mt-3 text-[14.5px] text-[#3a3b40]">
                  Next section: <b>{p.next.title}</b> ({p.next.minutes} minutes). The timer starts when you press START.
                </p>
                <NextSection next={p.next} />
              </>
            ) : (
              <button onClick={finish} className="mt-5 h-11 w-full rounded-md bg-[#1f2023] text-[15px] font-bold text-white">
                See my results {doneInfo?.band !== null && doneInfo?.band !== undefined ? `(Band ${doneInfo.band.toFixed(1)})` : ""}
              </button>
            )}
          </Overlay>
        ) : null}

        {modal === "settings" ? (
          <Overlay onClose={() => setModal(null)}>
            <h2 className="mb-4 text-left text-[18px] font-bold">Screen settings</h2>
            <div className="mb-4 text-left">
              <div className="mb-2 text-[13px] font-bold text-[#3a3b40]">Text size</div>
              <div className="grid grid-cols-3 gap-2">
                {(["md", "lg", "xl"] as const).map((s) => (
                  <button key={s} onClick={() => setSize(s)} className={`h-10 rounded-md border text-[14px] font-semibold ${size === s ? "border-[#1f2023] bg-[#1f2023] text-white" : "border-[#e2dfdb]"}`}>
                    {s === "md" ? "Standard" : s === "lg" ? "Large" : "Extra large"}
                  </button>
                ))}
              </div>
            </div>
            <div className="text-left">
              <div className="mb-2 text-[13px] font-bold text-[#3a3b40]">Colours</div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setContrast("std")} className={`h-10 rounded-md border text-[14px] font-semibold ${contrast === "std" ? "border-[#1f2023] ring-2 ring-[#1f2023]" : "border-[#e2dfdb]"}`}>
                  Black on white
                </button>
                <button onClick={() => setContrast("dark")} className={`h-10 rounded-md border bg-black text-[14px] font-semibold text-[#eeecea] ${contrast === "dark" ? "ring-2 ring-[#3a3b40]" : ""}`}>
                  Yellow on black
                </button>
              </div>
            </div>
            <button onClick={() => setModal(null)} className="mt-5 h-10 w-full rounded-md bg-[#1f2023] text-[14px] font-bold text-white">
              Done
            </button>
          </Overlay>
        ) : null}

        {modal === "notes" ? (
          <Overlay onClose={() => setModal(null)}>
            <h2 className="mb-1 text-left text-[18px] font-bold">Your notes</h2>
            <p className="mb-3 text-left text-[13px] text-[#3a3b40]">Select any text in the passage or questions and choose “Note”.</p>
            <div className="thin-scroll max-h-[50vh] space-y-2 overflow-y-auto text-left">
              {annotations.filter((a) => a.kind === "note").length ? (
                annotations
                  .filter((a) => a.kind === "note")
                  .map((a) => (
                    <div key={a.id} className="rounded-md border border-[#e2dfdb] p-2.5 text-[13.5px]">
                      <div className="text-[11.5px] font-bold uppercase text-[#6b6a70]">{a.target.startsWith("q:") ? "Question" : "Passage"}</div>
                      {a.note || <span className="italic text-[#6b6a70]">(empty note)</span>}
                    </div>
                  ))
              ) : (
                <div className="py-6 text-center text-[13.5px] text-[#6b6a70]">No notes yet.</div>
              )}
            </div>
            <button onClick={() => setModal(null)} className="mt-4 h-10 w-full rounded-md bg-[#1f2023] text-[14px] font-bold text-white">
              Close
            </button>
          </Overlay>
        ) : null}

        {audioSrc && p.fullScope ? <audio ref={audioRef} src={audioSrc} preload="auto" className="hidden" /> : null}
        {/* fetch the next part early so there is no gap between parts */}
        {nextSrc && p.fullScope ? <audio key={nextSrc} src={nextSrc} preload="auto" className="hidden" /> : null}
      </div>
    </AnnotationProvider>
  );
}

function NextSection({ next }: { next: NonNullable<Props["next"]> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      {err ? <p className="mt-3 text-[13.5px] text-[#c70f0f]">{err}</p> : null}
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await enterFullscreen();
          const r = await fetch("/api/attempts", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ testId: next.testId, scope: { kind: "full" }, assignmentId: next.assignmentId }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) {
            setErr(d.error ?? "Could not start the next section.");
            setBusy(false);
            return;
          }
          window.location.replace(`/exam/${d.id}`);
        }}
        className="mt-5 h-12 w-full rounded-md bg-[#ed1515] text-[16px] font-extrabold tracking-wide text-white disabled:opacity-60"
      >
        {busy ? "Starting…" : "START EXAM"}
      </button>
      <button onClick={() => router.replace("/student/mocks")} className="mt-2 h-10 w-full rounded-md text-[13.5px] font-semibold text-[#3a3b40] hover:bg-black/5">
        Take a break — continue later
      </button>
    </>
  );
}

function SplitPanes({ split, setSplit, children }: { split: number; setSplit: (n: number) => void; children: [React.ReactNode, React.ReactNode] }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      setSplit(Math.min(75, Math.max(25, ((ev.clientX - r.left) / r.width) * 100)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <div ref={ref} className="flex h-full flex-col md:flex-row">
      <div className="min-h-0 flex-1 md:flex-none" style={{ flexBasis: `${split}%` }}>
        {children[0]}
      </div>
      <div onPointerDown={drag} className="group relative hidden w-2 shrink-0 cursor-col-resize bg-[#e2dfdb] md:block" role="separator" aria-orientation="vertical">
        <div className="absolute left-1/2 top-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded bg-[#6b6a70] group-hover:bg-[#3a3b40]" />
      </div>
      <div className="min-h-0 flex-1 border-t border-[#e2dfdb] md:border-t-0">{children[1]}</div>
    </div>
  );
}

function PartBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5 rounded-sm border border-[#e2dfdb] bg-[#eeecea] px-4 py-3">
      <div className="text-[16px] font-bold">{title}</div>
      <div className="text-[14.5px] text-[#3a3b40]">{children}</div>
    </div>
  );
}

function IconBtn({ title, onClick, children, badge }: { title: string; onClick: () => void; children: React.ReactNode; badge?: number }) {
  return (
    <button title={title} aria-label={title} onClick={onClick} className="relative grid h-9 w-9 place-items-center rounded-md text-[#3a3b40] hover:bg-black/5">
      {children}
      {badge ? <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#c70f0f] px-1 text-[10px] font-bold text-white">{badge}</span> : null}
    </button>
  );
}

function Overlay({ children, tone, solid, onClose }: { children: React.ReactNode; tone?: "danger"; solid?: boolean; onClose?: () => void }) {
  return (
    <div className={`fixed inset-0 z-[70] grid place-items-center p-4 ${solid ? "bg-[#1f2023]" : "bg-black/45"}`} onMouseDown={(e) => onClose && e.target === e.currentTarget && onClose()}>
      <div className={`w-full max-w-[440px] rounded-lg bg-white p-6 text-center text-[#1f2023] shadow-2xl ${tone === "danger" ? "border-t-4 border-[#ed1515]" : ""}`}>{children}</div>
    </div>
  );
}

function partRange(p: Part) {
  const n = p.groups.flatMap((g) => g.questions.flatMap((q) => q.numbers ?? [q.number]));
  if (!n.length) return "";
  const a = Math.min(...n);
  const b = Math.max(...n);
  return a === b ? `question ${a}` : `questions ${a}–${b}`;
}

const wc = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
