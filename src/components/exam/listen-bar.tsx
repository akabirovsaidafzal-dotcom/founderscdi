"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { Part, TestContent } from "@/lib/tests/types";
import type { Listen, ReviewItem } from "./questions";

/* Listening analysis: play the audio from where each answer is heard. */

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

type Cue = { qid: string; number: number; sec: number; exact: boolean };

/**
 * Where each answer is heard. Uses the time the test author entered (audioSec); otherwise estimates it
 * from where the evidence sentence sits in the transcript, or from the question's order in the part,
 * spread over the part's stretch of audio. Estimates are shown with "≈" and start a little earlier.
 */
function cuesFor(content: TestContent, part: Part, partIndex: number, duration: number) {
  const n = content.parts.length;
  const own = Boolean(part.audioUrl);
  const next = content.parts[partIndex + 1];
  const start = own ? 0 : (part.audioStartSec ?? (n > 1 ? (duration * partIndex) / n : 0));
  const end = own || !next ? duration : (next.audioStartSec ?? (duration * (partIndex + 1)) / n);
  const qs = part.groups.flatMap((g) => g.questions);
  const transcript = (part.transcript ?? "").toLowerCase();
  const cues: Cue[] = qs.map((q, i) => {
    if (typeof q.audioSec === "number") return { qid: q.id, number: q.number, sec: q.audioSec, exact: true };
    const at = q.evidence && transcript ? transcript.indexOf(q.evidence.toLowerCase().slice(0, 60)) : -1;
    const frac = at >= 0 ? at / Math.max(1, transcript.length) : (i + 0.5) / Math.max(1, qs.length);
    return { qid: q.id, number: q.number, sec: start + frac * Math.max(0, end - start), exact: false };
  });
  return { start, end: Math.max(end, start + 1), cues };
}

export function useListen(content: TestContent, part: Part, partIndex: number, shared: string | null, setActive: (q: string) => void) {
  const src = content.skill === "listening" ? (part.audioUrl ?? shared) : null;
  const ref = useRef<HTMLAudioElement | null>(null);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRateState] = useState(1);
  const [now, setNow] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const span = useMemo(() => cuesFor(content, part, partIndex, duration), [content, part, partIndex, duration]);

  // a new part: stop and jump to its start
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.pause();
    if (el.duration) el.currentTime = span.start;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partIndex]);

  const seek = useCallback((sec: number, play = true) => {
    const el = ref.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
    setTime(el.currentTime);
    if (play) void el.play().catch(() => {});
  }, []);

  const onTime = () => {
    const el = ref.current;
    if (!el) return;
    setTime(el.currentTime);
    // stop at the end of this part when the audio is shared
    if (!el.paused && el.currentTime >= span.end && span.end < el.duration - 0.5) el.pause();
    // the question being heard right now: the last cue already reached
    const cur = [...span.cues].reverse().find((c) => el.currentTime >= c.sec - (c.exact ? 1 : 4));
    if (cur && cur.qid !== now && !el.paused) {
      setNow(cur.qid);
      setActive(cur.qid);
    }
  };

  const label = (qid: string) => {
    const c = span.cues.find((x) => x.qid === qid);
    return c && duration ? `${c.exact ? "" : "≈ "}${fmt(c.sec - span.start)}` : null;
  };

  const listen: Listen = {
    play: (qid) => {
      const c = span.cues.find((x) => x.qid === qid);
      if (!c) return;
      if (now === qid && playing) return void ref.current?.pause();
      setNow(qid);
      setActive(qid);
      seek(Math.max(span.start, c.sec - (c.exact ? 2 : 8)));
    },
    label,
    now: playing ? now : null,
  };

  const element = src ? (
    <audio
      ref={ref}
      src={src}
      preload="metadata"
      controlsList="nodownload"
      onLoadedMetadata={(e) => {
        setDuration(e.currentTarget.duration || 0);
        e.currentTarget.playbackRate = rate;
      }}
      onTimeUpdate={onTime}
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)}
      onError={() => setFailed(true)}
      className="hidden"
    />
  ) : null;

  return {
    src,
    failed,
    element,
    listen,
    span,
    time,
    duration,
    playing,
    rate,
    label,
    toggle: () => {
      const el = ref.current;
      if (!el) return;
      if (el.paused) {
        if (el.currentTime < span.start || el.currentTime >= span.end) el.currentTime = span.start;
        void el.play().catch(() => {});
      } else el.pause();
    },
    back: () => seek(Math.max(span.start, (ref.current?.currentTime ?? 0) - 5), !ref.current?.paused),
    seek,
    setRate: (r: number) => {
      setRateState(r);
      if (ref.current) ref.current.playbackRate = r;
    },
  };
}

export function ListenBar({ a, review, part }: { a: ReturnType<typeof useListen>; review: Record<string, ReviewItem>; part: Part }) {
  const { start, end, cues } = a.span;
  const len = Math.max(1, end - start);
  const pct = (s: number) => `${Math.min(100, Math.max(0, ((s - start) / len) * 100))}%`;
  const estimated = cues.some((c) => !c.exact);
  return (
    <div className="border-b border-line bg-card px-4 py-3" style={{ fontFamily: "var(--font-onest), Arial, sans-serif" }}>
      {a.element}
      <div className="flex items-center gap-3">
        <button
          onClick={a.toggle}
          disabled={!a.duration}
          aria-label={a.playing ? "Pause" : "Play"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white transition hover:bg-ink-2 active:scale-95 disabled:opacity-40"
        >
          {a.playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="translate-x-[1px]" />}
        </button>
        <button onClick={a.back} disabled={!a.duration} aria-label="Back 5 seconds" className="hidden h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2 transition hover:bg-paper-2 disabled:opacity-40 sm:grid">
          <RotateCcw size={16} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-[12px] text-muted">
            <span className="truncate font-semibold text-ink">Part {part.number} audio</span>
            <span className="tabular shrink-0">
              {fmt(Math.max(0, a.time - start))} / {fmt(len)}
            </span>
          </div>
          {/* timeline: click anywhere to jump; each question is a numbered dot in its result colour */}
          <div
            role="slider"
            aria-label="Audio position"
            aria-valuemin={0}
            aria-valuemax={Math.round(len)}
            aria-valuenow={Math.round(Math.max(0, a.time - start))}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") a.seek(a.time + 5, a.playing);
              if (e.key === "ArrowLeft") a.seek(Math.max(start, a.time - 5), a.playing);
              if (e.key === " ") {
                e.preventDefault();
                a.toggle();
              }
            }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              a.seek(start + ((e.clientX - r.left) / r.width) * len);
            }}
            className="relative mx-2.5 mt-1.5 h-6 cursor-pointer rounded outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
          >
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-paper-2" />
            <div className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-ink/70" style={{ width: pct(a.time) }} />
            {a.duration
              ? cues.map((c) => {
                  const r = review[c.qid];
                  const color = !r ? "var(--mute)" : r.isCorrect ? "var(--ok)" : r.given ? "var(--bad)" : "var(--skip)";
                  return (
                    <button
                      key={c.qid}
                      onClick={(e) => {
                        e.stopPropagation();
                        a.listen.play(c.qid);
                      }}
                      title={`Question ${c.number} · ${a.label(c.qid)}`}
                      aria-label={`Listen to question ${c.number}`}
                      className="tabular absolute top-1/2 grid h-5 min-w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-card px-1 text-[9.5px] font-bold leading-none text-white shadow-xs transition-transform duration-200 hover:scale-110"
                      style={{ left: pct(c.sec), background: color }}
                    >
                      {c.number}
                    </button>
                  );
                })
              : null}
            <span className="pointer-events-none absolute top-1/2 h-3 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-red" style={{ left: pct(a.time) }} />
          </div>
        </div>
        <button
          onClick={() => a.setRate(a.rate === 1 ? 0.75 : a.rate === 0.75 ? 1.25 : 1)}
          className="tabular h-8 w-12 shrink-0 rounded-lg border border-line text-[12px] font-semibold text-ink-2 transition hover:bg-paper-2"
          aria-label="Playback speed"
        >
          {a.rate}×
        </button>
      </div>
      {a.failed ? <div className="mt-1.5 text-[12px] font-semibold text-bad">The recording for this test can’t be loaded right now, so the answers can’t be replayed.</div> : null}
      {estimated && a.duration ? <div className="mt-1.5 text-[11.5px] text-muted">Times with ≈ are estimates, so playback starts a few seconds early.</div> : null}
    </div>
  );
}
