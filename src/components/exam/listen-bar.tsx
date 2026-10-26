"use client";

import { useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import type { Part, TestContent } from "@/lib/tests/types";

/* Listening analysis: the whole recording, so students can listen again while they check their answers. */

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function useListen(content: TestContent, part: Part, shared: string | null) {
  // tests with one audio per part play that part's file; otherwise the full recording
  const src = content.skill === "listening" ? (part.audioUrl ?? shared) : null;
  const ref = useRef<HTMLAudioElement | null>(null);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRateState] = useState(1);
  const [failed, setFailed] = useState(false);

  // part starts on the shared recording, when the test gives them
  const marks = part.audioUrl ? [] : content.parts.filter((p) => typeof p.audioStartSec === "number").map((p) => ({ number: p.number, sec: p.audioStartSec! }));

  const seek = (sec: number) => {
    const el = ref.current;
    if (!el) return;
    el.currentTime = Math.min(Math.max(0, sec), el.duration || sec);
    setTime(el.currentTime);
  };

  const element = src ? (
    <audio
      ref={ref}
      src={src}
      preload="metadata"
      controlsList="nodownload"
      onLoadedMetadata={(e) => {
        setDuration(e.currentTarget.duration || 0);
        setFailed(false);
        e.currentTarget.playbackRate = rate;
      }}
      onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)}
      onError={() => setFailed(true)}
      className="hidden"
    />
  ) : null;

  return {
    src,
    element,
    failed,
    time,
    duration,
    playing,
    rate,
    marks,
    seek,
    toggle: () => {
      const el = ref.current;
      if (!el) return;
      if (el.paused) void el.play().catch(() => {});
      else el.pause();
    },
    skip: (d: number) => seek((ref.current?.currentTime ?? 0) + d),
    setRate: (r: number) => {
      setRateState(r);
      if (ref.current) ref.current.playbackRate = r;
    },
  };
}

export function ListenBar({ a, title }: { a: ReturnType<typeof useListen>; title: string }) {
  const len = Math.max(1, a.duration);
  const pct = (s: number) => `${Math.min(100, Math.max(0, (s / len) * 100))}%`;
  const ready = a.duration > 0 && !a.failed;
  return (
    <div className="border-b border-line bg-card px-4 py-3" style={{ fontFamily: "var(--font-onest), Arial, sans-serif" }}>
      {a.element}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          onClick={a.toggle}
          disabled={!ready}
          aria-label={a.playing ? "Pause" : "Play"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white transition hover:bg-ink-2 active:scale-95 disabled:opacity-40"
        >
          {a.playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="translate-x-[1px]" />}
        </button>
        <button onClick={() => a.skip(-10)} disabled={!ready} aria-label="Back 10 seconds" className="hidden h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2 transition hover:bg-paper-2 disabled:opacity-40 sm:grid">
          <RotateCcw size={16} />
        </button>
        <button onClick={() => a.skip(10)} disabled={!ready} aria-label="Forward 10 seconds" className="hidden h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2 transition hover:bg-paper-2 disabled:opacity-40 sm:grid">
          <RotateCw size={16} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-[12px] text-muted">
            <span className="truncate font-semibold text-ink">{title}</span>
            <span className="tabular shrink-0">
              {fmt(a.time)} / {fmt(a.duration)}
            </span>
          </div>
          {/* timeline: click or use the arrow keys to move; part starts are marked */}
          <div
            role="slider"
            aria-label="Audio position"
            aria-valuemin={0}
            aria-valuemax={Math.round(len)}
            aria-valuenow={Math.round(a.time)}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") a.skip(5);
              if (e.key === "ArrowLeft") a.skip(-5);
              if (e.key === " ") {
                e.preventDefault();
                a.toggle();
              }
            }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              a.seek(((e.clientX - r.left) / r.width) * len);
            }}
            className="group relative mt-1.5 h-5 cursor-pointer rounded outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
          >
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-paper-2" />
            <div className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-ink" style={{ width: pct(a.time) }} />
            {ready
              ? a.marks.map((m) => (
                  <button
                    key={m.number}
                    onClick={(e) => {
                      e.stopPropagation();
                      a.seek(m.sec);
                    }}
                    title={`Part ${m.number}`}
                    aria-label={`Go to Part ${m.number}`}
                    className="absolute top-1/2 h-3.5 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted/60 hover:bg-ink"
                    style={{ left: pct(m.sec) }}
                  />
                ))
              : null}
            <span className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-red shadow-xs transition-transform group-hover:scale-110" style={{ left: pct(a.time) }} />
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
      {a.failed ? <div className="mt-1.5 text-[12px] font-semibold text-bad">The recording for this test can’t be loaded right now.</div> : null}
    </div>
  );
}
