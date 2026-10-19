"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Anchor, ArrowRight, BookOpen, Check, ExternalLink, Flag, Headphones, Mountain, PenLine, RotateCcw, Sparkles, Star } from "lucide-react";
import type { Checkpoint, IeltsResult, IslandKey, Journey } from "@/lib/journey";
import { recordIeltsResult } from "@/app/student/world/actions";
import { Avatar, DEFAULT_AVATAR } from "./avatar";
import { cx } from "@/components/ui";

/*
 * Founders Learning World — one SVG map, four islands.
 * Landscape is drawn once; checkpoints, paths, the avatar, the boat and the summit are separate
 * interactive elements driven by the real journey data. Motion is CSS transforms only and
 * respects prefers-reduced-motion (see globals.css).
 */

type P = [number, number];
const PATHS: Record<IslandKey, P[]> = {
  listening: [[135, 250], [178, 214], [165, 165], [215, 128], [272, 118], [332, 138], [362, 188], [318, 238]],
  reading: [[128, 470], [174, 430], [230, 408], [290, 424], [342, 456], [378, 492], [318, 522], [238, 520]],
  writing: [[545, 362], [596, 332], [636, 372], [694, 352], [722, 302], [684, 254], [728, 204], [752, 156]],
};
const SUMMIT: P = [778, 96];
const BOAT: P = [596, 540];

const META: Record<IslandKey | "speaking", { name: string; land: string; icon: typeof BookOpen; color: string }> = {
  reading: { name: "Reading Island", land: "Warm savanna · reading camp", icon: BookOpen, color: "#C98A1B" },
  listening: { name: "Listening Island", land: "Misty forest · lakeside stations", icon: Headphones, color: "#1F8A6E" },
  writing: { name: "Writing Island", land: "Snowy mountains · writing cabins", icon: PenLine, color: "#2F6FB5" },
  speaking: { name: "Speaking Island", land: "Lighthouse coast · Telegram bot", icon: Anchor, color: "#3E9B57" },
};

const STATUS: Record<Checkpoint["status"], { label: string; fill: string; ring: string }> = {
  mastered: { label: "Mastered", fill: "#F2B33D", ring: "#B97E0C" },
  needs: { label: "Needs practice", fill: "#FFF1E6", ring: "#E07A1F" },
  completed: { label: "Completed", fill: "#12805C", ring: "#0B5E42" },
  next: { label: "Up next", fill: "#ED1515", ring: "#B30F0F" },
  todo: { label: "Coming up", fill: "#FFFFFF", ring: "#B9B4AC" },
  skipped: { label: "Skipped", fill: "#EEEAE4", ring: "#B9B4AC" },
};

type Panel = { type: "island"; key: IslandKey } | { type: "checkpoint"; key: IslandKey; cp: Checkpoint } | { type: "speaking" } | { type: "summit" } | null;

export function WorldMap({ journey, studentId, compact = false }: { journey: Journey; studentId: string; compact?: boolean }) {
  const avatar = journey.avatar ?? DEFAULT_AVATAR;
  const current = journey.current;
  const isl = journey.islands[current];
  const [panel, setPanel] = useState<Panel>(compact ? null : { type: "island", key: current });
  const [walkIdx, setWalkIdx] = useState(isl.position);
  const [pose, setPose] = useState<"idle" | "walk" | "cheer">("idle");
  const [toast, setToast] = useState<string | null>(null);
  const [sailing, setSailing] = useState(false);
  const [summit, setSummit] = useState<IeltsResult | null>(null);

  // Move the avatar only when real progress changed since this browser last showed the map.
  useEffect(() => {
    if (compact) return;
    const key = `fcdi_world_${studentId}`;
    let prev: { island?: string; id?: string | null } = {};
    try {
      prev = JSON.parse(localStorage.getItem(key) ?? "{}");
    } catch {}
    const now = { island: current, id: isl.lastDoneId };
    try {
      localStorage.setItem(key, JSON.stringify(now));
    } catch {}
    if (!prev.island || (prev.island === now.island && prev.id === now.id) || isl.position < 0) return;
    const from = prev.island === current ? isl.checkpoints.findIndex((c) => c.id === prev.id) : -1;
    if (from === isl.position) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWalkIdx(Math.max(-1, from === -1 ? isl.position - 1 : from));
    setPose("walk");
    const t1 = setTimeout(() => setWalkIdx(isl.position), 250);
    const t2 = setTimeout(() => {
      setPose("cheer");
      setToast(`Checkpoint reached: ${isl.checkpoints[isl.position].title}`);
    }, 1400);
    const t3 = setTimeout(() => {
      setPose("idle");
      setToast(null);
    }, 4200);
    return () => [t1, t2, t3].forEach(clearTimeout);
  }, [compact, current, isl.checkpoints, isl.lastDoneId, isl.position, studentId]);

  const walkerAt: P = summit ? SUMMIT : walkIdx >= 0 ? PATHS[current][walkIdx] : startOf(current);
  const latest = summit ?? journey.results[journey.results.length - 1] ?? null;

  const map = (
    <svg viewBox="0 0 1000 600" className={cx("block h-auto w-full", compact && "pointer-events-none")} role={compact ? "img" : "application"} aria-label="Founders Learning World map">
      <Landscape />
      {/* skill paths + checkpoints */}
      {(Object.keys(PATHS) as IslandKey[]).map((k) => (
        <IslandLayer key={k} k={k} island={journey.islands[k]} interactive={!compact} onCp={(cp) => setPanel({ type: "checkpoint", key: k, cp })} selected={panel?.type === "checkpoint" ? panel.cp.id : null} />
      ))}
      {/* summit */}
      <g
        role={compact ? undefined : "button"}
        tabIndex={compact ? undefined : 0}
        aria-label="IELTS summit — record your result"
        className="world-cp"
        onClick={() => setPanel({ type: "summit" })}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setPanel({ type: "summit" })}
      >
        <circle cx={SUMMIT[0]} cy={SUMMIT[1] + 6} r={20} fill={journey.summitReady ? "#FFF3D6" : "#FFFFFF"} stroke={journey.summitReady ? "#F2B33D" : "#C9D6E2"} strokeWidth={3} className="ring" />
        <Mountain x={SUMMIT[0] - 10} y={SUMMIT[1] - 4} width={20} height={20} color="#2F6FB5" />
        {latest ? (
          <g>
            <path d={`M${SUMMIT[0] + 18} ${SUMMIT[1] - 2} L${SUMMIT[0] + 18} ${SUMMIT[1] - 46}`} stroke="#6B4226" strokeWidth={3} />
            <path d={`M${SUMMIT[0] + 18} ${SUMMIT[1] - 46} L${SUMMIT[0] + 58} ${SUMMIT[1] - 46} L${SUMMIT[0] + 50} ${SUMMIT[1] - 35} L${SUMMIT[0] + 58} ${SUMMIT[1] - 24} L${SUMMIT[0] + 18} ${SUMMIT[1] - 24}Z`} fill="#ED1515" />
            <text x={SUMMIT[0] + 35} y={SUMMIT[1] - 30} textAnchor="middle" fontSize={14} fontWeight={800} fill="#fff" fontFamily="var(--font-onest), Arial">
              {latest.overall.toFixed(1)}
            </text>
          </g>
        ) : null}
        <text x={SUMMIT[0]} y={SUMMIT[1] + 44} textAnchor="middle" fontSize={12} fontWeight={700} fill="#1F2023" fontFamily="var(--font-onest), Arial">
          IELTS Summit
        </text>
      </g>
      {/* boat to Speaking Island */}
      <g
        role={compact ? undefined : "button"}
        tabIndex={compact ? undefined : 0}
        aria-label="Boat to Speaking Island (Telegram)"
        className={cx("world-boat", sailing && "sailing")}
        onClick={() => {
          setSailing(true);
          setPanel({ type: "speaking" });
          setTimeout(() => setSailing(false), 1400);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") setPanel({ type: "speaking" });
        }}
      >
        <Boat x={BOAT[0]} y={BOAT[1]} />
      </g>
      {/* the student's character */}
      <g className="world-walker" style={{ transform: `translate(${walkerAt[0] - 21}px, ${walkerAt[1] - 58}px)` }}>
        <Avatar config={avatar} size={42} pose={compact ? "still" : pose} />
      </g>
    </svg>
  );

  if (compact) return map;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="relative min-w-0">
        <div className="thin-scroll overflow-x-auto rounded-[22px] border border-line bg-[#A9DCEB] shadow-soft">
          <div className="min-w-[680px]">{map}</div>
        </div>
        <AnimatePresence>
          {toast ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-1/2 top-3 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white shadow-lg" role="status">
              <Sparkles size={14} className="text-[#F2B33D]" /> {toast}
            </motion.div>
          ) : null}
        </AnimatePresence>
        {/* island switcher (always usable on small screens) */}
        <div className="mt-3 flex flex-wrap gap-2">
          {(["reading", "listening", "writing", "speaking"] as const).map((k) => {
            const m = META[k];
            const active = (panel?.type === "island" || panel?.type === "checkpoint") && panel.key === k ? true : panel?.type === "speaking" && k === "speaking";
            const i = k === "speaking" ? null : journey.islands[k];
            return (
              <button
                key={k}
                type="button"
                onClick={() => setPanel(k === "speaking" ? { type: "speaking" } : { type: "island", key: k })}
                className={cx("flex items-center gap-2 rounded-xl border px-3 py-2 text-[13px] font-semibold transition", active ? "border-ink bg-ink text-white" : "border-line bg-card hover:border-line-2")}
              >
                <m.icon size={15} style={{ color: active ? undefined : m.color }} />
                {m.name.replace(" Island", "")}
                {i ? <span className={cx("tabular text-[11.5px]", active ? "text-white/70" : "text-muted")}>{i.done}/{i.total}</span> : null}
                {k === current ? <span className="h-1.5 w-1.5 rounded-full bg-red" title="You are here" /> : null}
              </button>
            );
          })}
          <button type="button" onClick={() => setPanel({ type: "summit" })} className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2 text-[13px] font-semibold transition hover:border-line-2">
            <Flag size={15} className="text-red" /> Summit
          </button>
        </div>
      </div>

      <aside className="min-w-0 rounded-[22px] border border-line bg-card p-5 shadow-soft xl:sticky xl:top-20 xl:max-h-[calc(100dvh-110px)] xl:overflow-y-auto">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={panelKey(panel)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            {panel?.type === "island" ? <IslandPanel k={panel.key} journey={journey} onCp={(cp) => setPanel({ type: "checkpoint", key: panel.key, cp })} /> : null}
            {panel?.type === "checkpoint" ? <CheckpointPanel k={panel.key} cp={panel.cp} onBack={() => setPanel({ type: "island", key: panel.key })} /> : null}
            {panel?.type === "speaking" ? <SpeakingPanel journey={journey} /> : null}
            {panel?.type === "summit" ? (
              <SummitPanel
                journey={journey}
                latest={latest}
                onRecorded={(r) => {
                  setPose("walk");
                  setSummit(r);
                  setTimeout(() => setPose("cheer"), 1150);
                  setTimeout(() => setPose("idle"), 3400);
                }}
                celebrating={!!summit}
              />
            ) : null}
            {!panel ? <IslandPanel k={current} journey={journey} onCp={(cp) => setPanel({ type: "checkpoint", key: current, cp })} /> : null}
          </motion.div>
        </AnimatePresence>
      </aside>
    </div>
  );
}

const panelKey = (p: Panel) => (!p ? "none" : p.type === "checkpoint" ? `cp-${p.cp.id}` : p.type === "island" ? `is-${p.key}` : p.type);
const startOf = (k: IslandKey): P => {
  const [x, y] = PATHS[k][0];
  return [x - 34, y + 14];
};

/* ───────────────────────── landscape (static) ───────────────────────── */

function Landscape() {
  return (
    <g>
      <defs>
        <linearGradient id="w-sea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#BDE7F3" />
          <stop offset="1" stopColor="#8CCFE4" />
        </linearGradient>
        <linearGradient id="w-snow" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#F4F9FD" />
          <stop offset="1" stopColor="#CFE0EE" />
        </linearGradient>
      </defs>
      <rect width={1000} height={600} fill="url(#w-sea)" />
      <g className="world-water" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={2} fill="none" strokeLinecap="round">
        {[[60, 40], [470, 60], [900, 90], [520, 560], [40, 330], [930, 330], [600, 470], [470, 300]].map(([x, y]) => (
          <path key={`${x}${y}`} d={`M${x} ${y} q8 -6 16 0 t16 0`} />
        ))}
      </g>

      {/* bridges between islands */}
      <g>
        <path d="M244 292 L256 352" stroke="#8B5A2B" strokeWidth={14} strokeLinecap="round" />
        {[300, 312, 324, 336].map((y) => <path key={y} d={`M240 ${y} L262 ${y + 2}`} stroke="#C79A63" strokeWidth={3} />)}
        <path d="M420 430 Q470 400 510 372" stroke="#9AA6B2" strokeWidth={13} fill="none" strokeLinecap="round" />
        <path d="M420 430 Q470 400 510 372" stroke="#C3CCD5" strokeWidth={6} fill="none" strokeDasharray="6 5" strokeLinecap="round" />
      </g>

      {/* Listening — misty forest with lake */}
      <path d="M88 172 Q98 70 230 60 Q372 50 412 142 Q440 232 352 282 Q250 322 150 292 Q70 262 88 172Z" fill="#4E9F67" />
      <path d="M108 176 Q118 88 232 80 Q352 72 388 148 Q410 222 338 262 Q250 298 160 274 Q96 250 108 176Z" fill="#69B57A" />
      <ellipse cx={300} cy={196} rx={42} ry={22} fill="#7FC6E0" />
      <ellipse cx={300} cy={196} rx={30} ry={13} fill="#A6DBEC" />
      <g fill="#2E7D4C">
        {[[120, 200], [150, 140], [200, 96], [340, 96], [384, 156], [250, 262], [120, 250], [380, 230]].map(([x, y]) => (
          <g key={`${x}${y}`}>
            <path d={`M${x} ${y - 26} L${x - 14} ${y} L${x + 14} ${y}Z`} />
            <path d={`M${x} ${y - 36} L${x - 10} ${y - 16} L${x + 10} ${y - 16}Z`} fill="#3C9160" />
          </g>
        ))}
      </g>
      <g fill="#FFFFFF" opacity={0.32}>
        <ellipse cx={180} cy={110} rx={70} ry={14} />
        <ellipse cx={330} cy={250} rx={60} ry={12} />
      </g>

      {/* Reading — warm savanna */}
      <path d="M78 442 Q90 360 222 350 Q362 340 422 402 Q472 472 382 532 Q262 582 150 546 Q58 512 78 442Z" fill="#D9A945" />
      <path d="M98 444 Q112 374 224 368 Q348 360 400 410 Q440 468 366 514 Q262 556 160 528 Q84 500 98 444Z" fill="#EBC56A" />
      <path d="M110 520 Q170 492 240 506 Q300 520 360 500" stroke="#D3A34A" strokeWidth={8} fill="none" opacity={0.6} />
      <g>
        {[[150, 392], [404, 444], [270, 540], [112, 492]].map(([x, y]) => (
          <g key={`${x}${y}`}>
            <path d={`M${x} ${y} L${x} ${y - 22}`} stroke="#7A4E25" strokeWidth={4} />
            <ellipse cx={x} cy={y - 26} rx={22} ry={7} fill="#7D9B3A" />
            <ellipse cx={x + 6} cy={y - 30} rx={14} ry={5} fill="#93B24A" />
          </g>
        ))}
      </g>
      {/* reading camp: a tent and an open book */}
      <path d="M196 476 L216 444 L236 476Z" fill="#ED1515" />
      <path d="M216 444 L216 476" stroke="#B30F0F" strokeWidth={2} />
      <path d="M300 380 q12 -6 24 0 q12 -6 24 0 l0 12 q-12 -6 -24 0 q-12 -6 -24 0Z" fill="#FFF8E6" stroke="#B9852A" strokeWidth={1.5} />

      {/* Writing — snowy mountains */}
      <path d="M498 262 Q508 120 640 90 Q782 60 872 142 Q932 222 882 332 Q822 422 680 422 Q540 412 498 332Z" fill="#B9CFE0" />
      <path d="M518 268 Q530 136 644 110 Q770 86 852 154 Q904 226 862 322 Q808 400 680 402 Q556 394 518 324Z" fill="url(#w-snow)" />
      <g>
        <path d="M700 260 L778 92 L860 260Z" fill="#8FA9C2" />
        <path d="M778 92 L752 150 L770 142 L784 156 L800 140 L808 150Z" fill="#FFFFFF" />
        <path d="M600 300 L656 190 L712 300Z" fill="#A3BCD3" />
        <path d="M656 190 L640 222 L654 216 L668 228 L672 220Z" fill="#FFFFFF" />
        <path d="M790 330 L836 236 L880 330Z" fill="#9DB6CD" />
      </g>
      <g fill="#5E86A8">
        {[[560, 300], [620, 396], [830, 360], [572, 230]].map(([x, y]) => (
          <path key={`${x}${y}`} d={`M${x} ${y - 20} L${x - 10} ${y} L${x + 10} ${y}Z`} />
        ))}
      </g>
      {/* writing cabin */}
      <rect x={612} y={322} width={30} height={20} fill="#8B5A2B" />
      <path d="M606 324 L627 306 L648 324Z" fill="#F4F9FD" stroke="#9DB6CD" />

      {/* Speaking — lighthouse coast */}
      <path d="M798 500 Q808 438 880 438 Q962 444 966 504 Q962 566 880 566 Q804 562 798 500Z" fill="#4FA35E" />
      <path d="M814 502 Q822 454 880 454 Q946 458 950 504 Q946 552 880 552 Q818 548 814 502Z" fill="#7BC47F" />
      <g>
        <path d="M914 470 L922 410 L934 410 L942 470Z" fill="#FFFFFF" />
        <path d="M916 452 L940 452 L941 460 L915 460Z M919 428 L937 428 L938 436 L918 436Z" fill="#ED1515" />
        <rect x={918} y={398} width={20} height={12} rx={2} fill="#F2B33D" />
        <path d="M914 398 L928 388 L942 398Z" fill="#ED1515" />
      </g>
      <g>
        <rect x={850} y={500} width={22} height={16} fill="#F4F1EA" />
        <path d="M846 502 L861 488 L876 502Z" fill="#C2362B" />
        <rect x={878} y={512} width={18} height={14} fill="#F4F1EA" />
        <path d="M875 514 L887 503 L899 514Z" fill="#2457C5" />
      </g>

      {/* island names */}
      {([[250, 40, "listening"], [128, 352, "reading"], [690, 446, "writing"], [880, 590, "speaking"]] as const).map(([x, y, k]) => (
        <g key={k}>
          <rect x={x - 70} y={y - 15} width={140} height={24} rx={12} fill="#FFFFFF" opacity={0.92} />
          <text x={x} y={y + 2} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={META[k].color} fontFamily="var(--font-onest), Arial">
            {META[k].name}
          </text>
        </g>
      ))}
    </g>
  );
}

function Boat({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y + 20} rx={44} ry={6} fill="#5BB3D0" opacity={0.6} />
      <path d={`M${x - 38} ${y} L${x + 38} ${y} L${x + 28} ${y + 18} L${x - 28} ${y + 18}Z`} fill="#8B5A2B" />
      <path d={`M${x - 38} ${y} L${x + 38} ${y}`} stroke="#6B4226" strokeWidth={3} />
      <path d={`M${x} ${y} L${x} ${y - 44}`} stroke="#6B4226" strokeWidth={3} />
      <path d={`M${x + 2} ${y - 42} L${x + 30} ${y - 8} L${x + 2} ${y - 8}Z`} fill="#FFFFFF" stroke="#D7D3CC" />
      <path d={`M${x - 2} ${y - 36} L${x - 22} ${y - 8} L${x - 2} ${y - 8}Z`} fill="#ED1515" />
      <rect x={x - 36} y={y - 64} width={72} height={18} rx={9} fill="#1F2023" />
      <text x={x} y={y - 51} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff" fontFamily="var(--font-onest), Arial">
        To Speaking ⛵
      </text>
    </g>
  );
}

/* ───────────────────────── interactive layer per island ───────────────────────── */

function IslandLayer({ k, island, interactive, onCp, selected }: { k: IslandKey; island: Journey["islands"][IslandKey]; interactive: boolean; onCp: (cp: Checkpoint) => void; selected: string | null }) {
  const pts = PATHS[k].slice(0, Math.max(island.checkpoints.length, 2));
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");
  const doneUpTo = island.position;
  const doneD = doneUpTo > 0 ? pts.slice(0, doneUpTo + 1).map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ") : null;
  return (
    <g>
      {island.checkpoints.length ? (
        <>
          <path d={d} stroke="#FFFFFF" strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
          <path d={d} stroke="#9E8F7B" strokeWidth={3} strokeDasharray="2 9" fill="none" strokeLinecap="round" />
          {doneD ? <path d={doneD} stroke={META[k].color} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </>
      ) : null}
      {island.checkpoints.map((cp, i) => {
        const [x, y] = PATHS[k][i];
        const st = STATUS[cp.status];
        const sel = selected === cp.id;
        return (
          <g
            key={cp.id}
            role={interactive ? "button" : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={`${cp.title} — ${st.label}`}
            className="world-cp"
            onClick={() => onCp(cp)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onCp(cp)}
          >
            {cp.status === "next" ? <circle cx={x} cy={y} r={20} fill="#ED1515" opacity={0.18} /> : null}
            <circle cx={x} cy={y + 2.5} r={14} fill="#000" opacity={0.12} />
            <circle cx={x} cy={y} r={14} fill={st.fill} stroke={sel ? "#1F2023" : st.ring} strokeWidth={sel ? 3.5 : 2.5} className="ring" />
            {cp.status === "mastered" ? (
              <Star x={x - 7} y={y - 7} width={14} height={14} color="#fff" fill="#fff" />
            ) : cp.status === "completed" ? (
              <Check x={x - 7} y={y - 7} width={14} height={14} color="#fff" strokeWidth={3} />
            ) : cp.status === "needs" ? (
              <RotateCcw x={x - 6} y={y - 6} width={12} height={12} color="#E07A1F" strokeWidth={3} />
            ) : (
              <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={800} fill={cp.status === "next" ? "#fff" : "#6B6A70"} fontFamily="var(--font-onest), Arial">
                {i + 1}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/* ───────────────────────── side panels ───────────────────────── */

function IslandPanel({ k, journey, onCp }: { k: IslandKey; journey: Journey; onCp: (cp: Checkpoint) => void }) {
  const m = META[k];
  const isl = journey.islands[k];
  const pct = isl.total ? Math.round((isl.done / isl.total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl text-white" style={{ background: m.color }}>
          <m.icon size={20} />
        </span>
        <div>
          <div className="font-display text-[19px] font-extrabold">{m.name}</div>
          <div className="text-[12.5px] text-muted">{m.land}</div>
        </div>
      </div>
      {journey.hasPlan ? (
        <>
          <div className="mt-4 flex items-baseline justify-between text-[13px]">
            <span className="text-muted">Plan tasks completed</span>
            <span className="tabular font-bold">
              {isl.done}/{isl.total} · {isl.mastered} mastered
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-2">
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: m.color }} />
          </div>
          {isl.checkpoints.length ? (
            <ol className="mt-4 space-y-1.5">
              {isl.checkpoints.map((cp, i) => (
                <li key={cp.id}>
                  <button type="button" onClick={() => onCp(cp)} className={cx("flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-paper-2", cp.status === "next" && "bg-red-50")}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold" style={{ background: STATUS[cp.status].fill, borderColor: STATUS[cp.status].ring, color: ["completed", "next", "mastered"].includes(cp.status) ? "#fff" : "#6B6A70" }}>
                      {cp.status === "mastered" ? <Star size={12} fill="#fff" /> : cp.status === "completed" ? <Check size={13} /> : cp.status === "needs" ? <RotateCcw size={12} color="#E07A1F" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold">{cp.title}</span>
                      <span className="block text-[11.5px] text-muted">
                        {STATUS[cp.status].label}
                        {cp.result ? ` · ${cp.result}` : ` · ${cp.minutes} min`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 rounded-xl bg-paper px-3 py-2.5 text-[13px] text-muted">Your plan has no {k} tasks right now. Practise freely from the Tests page.</p>
          )}
        </>
      ) : (
        <div className="mt-4 rounded-xl bg-paper p-3 text-[13px] text-muted">
          Build your study plan to place checkpoints on the map.{" "}
          <Link href="/onboarding?redo=1" className="font-semibold text-red">
            Build my plan →
          </Link>
        </div>
      )}
    </div>
  );
}

function CheckpointPanel({ k, cp, onBack }: { k: IslandKey; cp: Checkpoint; onBack: () => void }) {
  const st = STATUS[cp.status];
  const done = ["mastered", "needs", "completed"].includes(cp.status);
  return (
    <div>
      <button type="button" onClick={onBack} className="mb-3 text-[12.5px] font-semibold text-muted hover:text-ink">
        ← {META[k].name}
      </button>
      <span className="inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-bold" style={{ background: st.fill, color: ["completed", "next", "mastered"].includes(cp.status) ? "#fff" : st.ring, border: `1.5px solid ${st.ring}` }}>
        {st.label}
      </span>
      <h3 className="mt-2 font-display text-[19px] font-extrabold leading-snug">{cp.title}</h3>
      <dl className="mt-3 space-y-2.5 text-[13.5px]">
        <div>
          <dt className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Why this task</dt>
          <dd className="mt-0.5">{cp.reason}</dd>
        </div>
        {cp.criterion ? (
          <div>
            <dt className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">To master it</dt>
            <dd className="mt-0.5">{cp.criterion}</dd>
          </div>
        ) : null}
        <div className="flex gap-6">
          <div>
            <dt className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Time</dt>
            <dd className="mt-0.5">{cp.minutes} min</dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{done ? "Your result" : "Planned for"}</dt>
            <dd className="mt-0.5">{done ? cp.result ?? "Completed" : new Date(`${cp.due}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</dd>
          </div>
        </div>
      </dl>
      {cp.status === "needs" ? <p className="mt-3 rounded-xl bg-[#FFF1E6] px-3 py-2 text-[12.5px] text-[#9A4F0C]">Not mastered yet — repeat it with the explanations, then move on.</p> : null}
      {cp.status === "mastered" ? <p className="mt-3 rounded-xl bg-[#FFF8E6] px-3 py-2 text-[12.5px] text-[#8A5C06]">Mastered — great work. The next checkpoint builds on this.</p> : null}
      <Link href={cp.href} className="mt-4 flex h-11 items-center justify-center gap-2 rounded-xl bg-red text-[14px] font-bold text-white transition hover:bg-red-600">
        {done ? "Practise again" : "Start this task"} <ArrowRight size={16} />
      </Link>
    </div>
  );
}

function SpeakingPanel({ journey }: { journey: Journey }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#3E9B57] text-white">
          <Anchor size={20} />
        </span>
        <div>
          <div className="font-display text-[19px] font-extrabold">Speaking Island</div>
          <div className="text-[12.5px] text-muted">Lighthouse coast · reached by boat</div>
        </div>
      </div>
      <p className="mt-4 text-[14px] leading-relaxed">
        Speaking practice happens in the <b>Founders Speaking bot on Telegram</b>, not on this website — so its progress isn’t shown on the map.
      </p>
      <div className="mt-3 text-[11.5px] font-semibold uppercase tracking-wider text-muted">Your speaking focus</div>
      <ul className="mt-1.5 space-y-1">
        {journey.speaking.focus.map((f) => (
          <li key={f.id} className="flex items-center gap-2 text-[13.5px]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#3E9B57]" /> {f.label}
          </li>
        ))}
      </ul>
      {journey.speaking.url ? (
        <a href={journey.speaking.url} target="_blank" rel="noopener noreferrer" className="mt-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#229ED9] text-[14px] font-bold text-white transition hover:brightness-110">
          Continue in Telegram <ExternalLink size={15} />
        </a>
      ) : (
        <p className="mt-5 rounded-xl bg-paper px-3 py-2.5 text-[13px] text-muted">The Speaking bot link hasn’t been set up yet. Ask Founders reception — an admin adds it in Settings.</p>
      )}
      <p className="mt-2 text-center text-[11.5px] text-muted">Your place on the map is kept while you’re away.</p>
    </div>
  );
}

const BANDS = Array.from({ length: 19 }, (_, i) => i * 0.5);

function SummitPanel({ journey, latest, onRecorded, celebrating }: { journey: Journey; latest: IeltsResult | null; onRecorded: (r: IeltsResult) => void; celebrating: boolean }) {
  const [form, setForm] = useState(!latest);
  const [v, setV] = useState<Record<string, string>>({ overall: "", listening: "", reading: "", writing: "", speaking: "", testDate: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confetti = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ left: 8 + ((i * 53) % 84), dx: ((i * 37) % 60) - 30, delay: (i % 6) * 0.07, color: ["#ED1515", "#F2B33D", "#2457C5", "#12805C"][i % 4] })), []);

  if (celebrating && latest)
    return (
      <div className="relative overflow-hidden text-center">
        <div className="confetti pointer-events-none absolute inset-0">
          {confetti.map((c, i) => (
            <i key={i} style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, ["--dx" as string]: `${c.dx}px` } as React.CSSProperties} />
          ))}
        </div>
        <div className="mx-auto w-fit">
          <Avatar config={journey.avatar ?? DEFAULT_AVATAR} size={120} pose="cheer" flag={latest.overall.toFixed(1)} />
        </div>
        <div className="mt-2 font-display text-[22px] font-extrabold">You reached the summit!</div>
        <p className="mt-1 text-[14px] text-muted">
          Overall <b className="text-ink">{latest.overall.toFixed(1)}</b>
          {journey.target ? ` · your target was ${journey.target.toFixed(1)}` : ""}
        </p>
        <ComponentScores r={latest} />
        <p className="mt-3 text-[11.5px] text-muted">Recorded by you — not an official verification.</p>
        <div className="mt-4 grid gap-2">
          <Link href="/student" className="flex h-10 items-center justify-center rounded-xl bg-ink text-[13.5px] font-semibold text-white">
            Back to dashboard
          </Link>
          <Link href="/onboarding?redo=1" className="flex h-10 items-center justify-center rounded-xl border border-line text-[13.5px] font-semibold">
            Start a new journey for a higher score
          </Link>
        </div>
      </div>
    );

  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#2F6FB5] text-white">
          <Mountain size={20} />
        </span>
        <div>
          <div className="font-display text-[19px] font-extrabold">IELTS Summit</div>
          <div className="text-[12.5px] text-muted">{journey.summitReady ? "You’re near the end of your plan" : "Record your real result here when you get it"}</div>
        </div>
      </div>
      {latest && !form ? (
        <div className="mt-4 rounded-2xl bg-paper p-4 text-center">
          <div className="text-[12px] text-muted">Your recorded result</div>
          <div className="font-display text-[40px] font-extrabold text-red">{latest.overall.toFixed(1)}</div>
          <ComponentScores r={latest} />
          <button type="button" onClick={() => setForm(true)} className="mt-3 text-[13px] font-semibold text-red">
            Record a newer result
          </button>
        </div>
      ) : (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            const num = (s: string) => (s === "" ? undefined : Number(s));
            if (v.overall === "") return setError("Choose your overall band.");
            start(async () => {
              const r = await recordIeltsResult({
                overall: Number(v.overall),
                listening: num(v.listening),
                reading: num(v.reading),
                writing: num(v.writing),
                speaking: num(v.speaking),
                testDate: v.testDate || undefined,
              });
              if (!r.ok) setError(r.error);
              else onRecorded(r.result);
            });
          }}
        >
          <p className="text-[13px] text-muted">Enter the scores from your IELTS Test Report Form. This is your own record — Founders doesn’t verify it.</p>
          <BandSelect label="Overall band" value={v.overall} onChange={(x) => setV({ ...v, overall: x })} required />
          <div className="grid grid-cols-2 gap-2">
            {(["listening", "reading", "writing", "speaking"] as const).map((k) => (
              <BandSelect key={k} label={k[0].toUpperCase() + k.slice(1)} value={v[k]} onChange={(x) => setV({ ...v, [k]: x })} />
            ))}
          </div>
          <label className="block text-[12.5px] font-semibold">
            Test date (optional)
            <input type="date" value={v.testDate} onChange={(e) => setV({ ...v, testDate: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-card px-3 text-[13.5px]" />
          </label>
          {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-[12.5px] text-red-600">{error}</p> : null}
          <button disabled={pending} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red text-[14px] font-bold text-white transition hover:bg-red-600 disabled:opacity-60">
            <Flag size={16} /> {pending ? "Saving…" : "Record my IELTS result"}
          </button>
        </form>
      )}
    </div>
  );
}

function BandSelect({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <label className="block text-[12.5px] font-semibold">
      {label}
      <select value={value} required={required} onChange={(e) => onChange(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-line bg-card px-2 text-[13.5px]">
        <option value="">{required ? "Choose…" : "—"}</option>
        {BANDS.map((b) => (
          <option key={b} value={String(b)}>
            {b.toFixed(1)}
          </option>
        ))}
      </select>
    </label>
  );
}

function ComponentScores({ r }: { r: IeltsResult }) {
  const parts = (["listening", "reading", "writing", "speaking"] as const).filter((k) => typeof r[k] === "number");
  if (!parts.length) return null;
  return (
    <div className="mt-2 flex justify-center gap-3 text-[12px] text-muted">
      {parts.map((k) => (
        <span key={k}>
          {k[0].toUpperCase()} <b className="text-ink">{r[k]!.toFixed(1)}</b>
        </span>
      ))}
    </div>
  );
}
