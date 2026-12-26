"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowRight, BookOpen, Check, Flag, Flame, Headphones, Keyboard, Languages, Library, Locate, Maximize, Minimize, Mountain, PenLine, RotateCcw, Sparkles, Star } from "lucide-react";
import type { Checkpoint, FeatureKey, IeltsResult, IslandKey, Journey, TodayTask } from "@/lib/journey";
import { recordIeltsResult } from "@/app/student/world/actions";
import { CHARACTERS, Character, DEFAULT_CHARACTER } from "./avatar";
import { cx, Ring } from "@/components/ui";
import { GlassSurface } from "@/components/ui/glass";
import { ISLAND_LQIP, SKY_LQIP } from "./placeholders";

/*
 * Founders Learning World — one island (a still rendered from our own 3D model, scripts/island3d) with three skill regions (Reading jungle,
 * Listening coast, Writing peaks) and landmarks for Vocabulary, Typing and the Library.
 *
 * One focal point: the student's NEXT step from the plan is the largest, brightest node, gently pulsing,
 * and the camera eases to it on load. Done checkpoints are calm, later ones recede, and only the next
 * node of each region is interactive (44 px targets, never overlapping). Everything interactive is HTML
 * over the picture, in % of a 1000×707 frame, so labels stay crisp at any width and DPR: the camera
 * changes layout (width/left/top), not a CSS scale on text.
 */

type P = [number, number];
const W = 1000;
const H = 707;
const pos = ([x, y]: P) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });

/** Checkpoint routes, starting at the central plaza and winding into each region. */
const PATHS: Record<IslandKey, P[]> = {
  reading: [[445, 285], [395, 255], [345, 232], [290, 212], [235, 222], [180, 250], [150, 195], [200, 160]],
  listening: [[440, 352], [392, 380], [335, 372], [262, 358], [292, 408], [345, 437], [402, 468], [455, 512]],
  writing: [[550, 285], [600, 255], [650, 228], [700, 212], [755, 232], [805, 205], [770, 155], [715, 135]],
};
const PLAZA: P = [495, 310];
const SUMMIT: P = [662, 78];
const LANDMARK: Record<FeatureKey, P> = { vocabulary: [640, 405], typing: [700, 525], library: [820, 312] };
const FEATURE_ROUTE: P[] = [[548, 340], [598, 380], [640, 405], [700, 392], [752, 360]];
const TYPING_ROUTE: P[] = [[640, 405], [668, 465], [700, 525]];
const LABELS: [IslandKey, P][] = [
  ["reading", [250, 108]],
  ["listening", [205, 470]],
  ["writing", [875, 120]],
];

const META: Record<IslandKey, { name: string; short: string; land: string; icon: typeof BookOpen; color: string }> = {
  reading: { name: "Reading Jungle", short: "Reading", land: "Rainforest · river and waterfall", icon: BookOpen, color: "#1f2023" },
  listening: { name: "Listening Coast", short: "Listening", land: "Tropical beach · coral lagoon", icon: Headphones, color: "#3a3b40" },
  writing: { name: "Writing Peaks", short: "Writing", land: "Ice crystal peaks · the IELTS Summit", icon: PenLine, color: "#c70f0f" },
};
const FEATURE: Record<FeatureKey, { name: string; icon: typeof BookOpen; href: string }> = {
  vocabulary: { name: "Vocabulary", icon: Languages, href: "/student/vocabulary" },
  typing: { name: "Typing", icon: Keyboard, href: "/student/typing" },
  library: { name: "Library", icon: Library, href: "/student/library" },
};

const STATUS: Record<Checkpoint["status"], { label: string; fill: string; ring: string }> = {
  mastered: { label: "Mastered", fill: "#1f2023", ring: "#1f2023" },
  needs: { label: "Needs practice", fill: "#f6dcd6", ring: "#c70f0f" },
  completed: { label: "Completed", fill: "#6b6a70", ring: "#3a3b40" },
  next: { label: "Up next", fill: "#ffffff", ring: "#1f2023" },
  todo: { label: "Coming up", fill: "#ffffff", ring: "#6b6a70" },
  skipped: { label: "Skipped", fill: "#eeecea", ring: "#e2dfdb" },
};

type Panel = { type: "island"; key: IslandKey } | { type: "checkpoint"; key: IslandKey; cp: Checkpoint } | { type: "summit" } | null;

/** Camera zoom on the next step: closer on small screens, so the focal point and its label are big. */
function useZoom(compact: boolean) {
  const [z, setZ] = useState(1);
  useEffect(() => {
    if (compact) return;
    const pick = () => setZ(window.innerWidth < 640 ? 1.55 : window.innerWidth < 1024 ? 1.25 : 1);
    pick();
    window.addEventListener("resize", pick);
    return () => window.removeEventListener("resize", pick);
  }, [compact]);
  return z;
}

export function WorldMap({ journey, studentId, compact = false }: { journey: Journey; studentId: string; compact?: boolean }) {
  const character = journey.avatar ?? DEFAULT_CHARACTER;
  const current = journey.current;
  const isl = journey.islands[current];
  const next = journey.next;
  const reduce = useReducedMotion();
  const [panel, setPanel] = useState<Panel>(compact ? null : { type: "island", key: current });
  const [walkIdx, setWalkIdx] = useState(isl.position);
  const [pose, setPose] = useState<"idle" | "walk" | "cheer">("idle");
  const [toast, setToast] = useState<string | null>(journey.replanned);
  const [summit, setSummit] = useState<IeltsResult | null>(null);
  const [whole, setWhole] = useState(false);
  /* Fullscreen: native where the browser allows it on an element (Chrome, Firefox, desktop Safari via webkit*),
     otherwise (iPhone Safari) the card is pinned over the page as a CSS pseudo-fullscreen. */
  const fsRef = useRef<HTMLDivElement>(null);
  const [fs, setFs] = useState<"off" | "native" | "pseudo">("off");
  type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
  type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
  const enterFs = async () => {
    const el = fsRef.current as FsEl | null;
    if (!el) return;
    const req = el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el);
    try {
      if (!req) throw new Error("no fullscreen");
      await req(); // must run straight from the click (user gesture)
      setFs("native");
    } catch {
      setFs("pseudo");
    }
  };
  const exitFs = () => {
    const d = document as FsDoc;
    if (fs === "native" && (d.fullscreenElement || d.webkitFullscreenElement)) (d.exitFullscreen?.bind(d) ?? d.webkitExitFullscreen?.bind(d))?.();
    setFs("off");
  };
  useEffect(() => {
    const d = document as FsDoc;
    // Esc / the browser's own exit leave native fullscreen: follow it
    const onChange = () => { if (!d.fullscreenElement && !d.webkitFullscreenElement) setFs((s) => (s === "native" ? "off" : s)); };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => { document.removeEventListener("fullscreenchange", onChange); document.removeEventListener("webkitfullscreenchange", onChange); };
  }, []);
  useEffect(() => {
    if (fs !== "pseudo") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFs("off");
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind must not scroll
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [fs]);
  const zoom = useZoom(compact);
  const mapRef = useRef<HTMLDivElement>(null);
  const [offscreen, setOffscreen] = useState(false);
  useEffect(() => {
    const el = mapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setOffscreen(!e.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!journey.replanned) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [journey.replanned]);

  // Move the character only when real progress changed since this browser last showed the map.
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

  const walkerAt: P = summit ? SUMMIT : walkIdx >= 0 ? PATHS[current][walkIdx] : PLAZA;
  const latest = summit ?? journey.results[journey.results.length - 1] ?? null;

  // where the next step sits on the picture
  const heroAt: P | null = useMemo(() => {
    if (!next) return null;
    if (next.place === "vocabulary" || next.place === "typing" || next.place === "library") return LANDMARK[next.place];
    const k = next.place;
    const i = journey.islands[k].checkpoints.findIndex((c) => c.id === next.checkpointId);
    return i >= 0 ? PATHS[k][i] : PATHS[k][0];
  }, [next, journey.islands]);

  // the camera: layout-based (crisp text), springs to the next step; "Whole map" zooms out
  const z = compact || whole || !heroAt ? 1 : zoom;
  const fx = heroAt ? heroAt[0] / W : 0.5;
  const fy = heroAt ? heroAt[1] / H : 0.5;
  const clamp = (v: number, lo: number) => Math.min(0, Math.max(lo, v));
  const cam = { width: `${z * 100}%`, height: `${z * 100}%`, left: `${clamp(50 - fx * z * 100, 100 - z * 100)}%`, top: `${clamp(50 - fy * z * 100, 100 - z * 100)}%` };

  const map = (
    <div ref={mapRef} data-paused={offscreen || undefined} className={cx("world-canvas relative w-full select-none overflow-hidden", compact && "pointer-events-none", fs !== "off" && "world-fs-map")} style={{ aspectRatio: `${W} / ${H}` }} role={compact ? "img" : undefined} aria-label="Founders Learning World map">
      <motion.div className="absolute" initial={compact || reduce ? cam : { width: "100%", height: "100%", left: "0%", top: "0%" }} animate={cam} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 70, damping: 18, mass: 1, delay: 0.25 }}>
        {/* background only: the picture and the paths may be soft, nothing interactive is */}
        <IslandArt priority={!compact} compact={compact} full={fs !== "off"} />
        <svg viewBox={`0 0 ${W} ${H}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <Route pts={FEATURE_ROUTE} color="#3a3b40" done={0} />
          <Route pts={TYPING_ROUTE} color="#3a3b40" done={0} />
          {(Object.keys(PATHS) as IslandKey[]).map((k) => {
            const n = journey.islands[k].checkpoints.length;
            return n ? <Route key={k} pts={[k === "writing" ? [548, 300] : PLAZA, ...PATHS[k].slice(0, n)]} color={META[k].color} done={journey.islands[k].position + 1} /> : null;
          })}
        </svg>
        {/* everything except the next step recedes a little */}
        {heroAt && !compact ? (
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(circle at ${fx * 100}% ${fy * 100}%, transparent 0 8%, rgb(247 246 244 / 0.18) 30%, rgb(247 246 244 / 0.26) 100%)`, maskImage: "radial-gradient(closest-side, #000 70%, transparent)" }} />
        ) : null}

        {!compact
          ? LABELS.map(([k, p]) => {
              const m = META[k];
              const i = journey.islands[k];
              const complete = i.total > 0 && i.done === i.total;
              // a label the camera puts at the frame edge would be cut: hide it (the region list below the map still has it)
              const sx = (p[0] / W) * z + parseFloat(cam.left) / 100;
              const sy = (p[1] / H) * z + parseFloat(cam.top) / 100;
              if (z > 1 && (sx < 0.14 || sx > 0.86 || sy < 0.06 || sy > 0.94)) return null;
              return (
                <button key={k} type="button" onClick={() => setPanel({ type: "island", key: k })} className="absolute z-10 flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center px-1" style={pos(p)} aria-label={`${m.name}: ${i.done} of ${i.total} tasks done`}>
                  <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#fff] py-1 pl-1 pr-2.5 text-[12px] font-bold text-[#1f2023] shadow-[0_6px_16px_-8px_rgb(31_32_35/0.55)]">
                    <span className="grid h-5 w-5 place-items-center rounded-full text-[#fff]" style={{ background: m.color }}>
                      {complete ? <Check size={11} strokeWidth={3} /> : <m.icon size={11} />}
                    </span>
                    <span className="sm:hidden">{m.short}</span>
                    <span className="hidden sm:inline">{m.name}</span>
                  </span>
                </button>
              );
            })
          : null}

        {/* checkpoints: done = calm and checked, later = faint, the next of each region = a clear target */}
        {(Object.keys(PATHS) as IslandKey[]).map((k) =>
          journey.islands[k].checkpoints.map((cp, i) =>
            cp.id === next?.checkpointId ? null : <CheckpointDot key={cp.id} cp={cp} at={PATHS[k][i]} interactive={!compact} onClick={() => setPanel({ type: "checkpoint", key: k, cp })} />,
          ),
        )}

        {/* landmarks for the other plan areas */}
        {(Object.keys(LANDMARK) as FeatureKey[]).map((k) =>
          next && !next.checkpointId && next.place === k ? null : <FeaturePin key={k} k={k} interactive={!compact} />,
        )}

        <button
          type="button"
          tabIndex={compact ? -1 : 0}
          aria-label={journey.summitReady ? "IELTS summit: record your result" : "IELTS summit (record your result when you have it)"}
          onClick={() => setPanel({ type: "summit" })}
          className="absolute z-10 grid min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 place-items-center"
          style={pos(SUMMIT)}
        >
          <span className={cx("grid h-8 w-8 place-items-center rounded-full border-2 shadow-[0_6px_14px_-6px_rgb(31_32_35/0.55)] sm:h-10 sm:w-10", journey.summitReady ? "border-[#fff] bg-[#ed1515] text-[#fff]" : "border-[#6b6a70] bg-[#fff]/90 text-[#6b6a70]")}>
            <Mountain className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.25} />
          </span>
          {latest ? <span className="absolute -top-2 left-[70%] rounded-md bg-red px-1.5 py-0.5 font-display text-[11px] font-extrabold text-[#fff] shadow sm:text-[13px]">{latest.overall.toFixed(1)}</span> : null}
        </button>

        {/* the student's character */}
        {/* walker: a full-size track moved with translate3d (percent of the map), so the walk is compositor-only */}
        <div
          className="world-walker pointer-events-none absolute inset-0 z-20"
          style={{ transform: `translate3d(${(walkerAt[0] / W) * 100}%, ${(walkerAt[1] / H) * 100}%, 0)` }}
          aria-hidden
        >
          <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-[92%]">
            <span className="block h-[40px] sm:h-[64px]" style={{ aspectRatio: CHARACTERS[character].ratio }}>
              <img src={CHARACTERS[character].full} alt="" width={21} height={64} draggable={false} className={cx("h-full w-full object-contain drop-shadow-[0_4px_4px_rgb(31_32_35/0.35)]", !compact && `char-${pose}`)} />
            </span>
          </div>
        </div>

        {next && heroAt && !compact ? <HeroNode at={heroAt} title={next.title} minutes={next.minutes} href={next.href} place={next.place} /> : null}
      </motion.div>

      {!compact ? (
        <div className="absolute right-2 top-2 z-30 flex gap-2 sm:left-3 sm:right-auto sm:top-3">
          {heroAt ? (
            <GlassSurface flat interactive className="rounded-full">
              <button type="button" onClick={() => setWhole((w) => !w)} className="flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold text-ink" aria-pressed={whole}>
                <Locate size={15} /> {whole ? "Focus next step" : "Whole map"}
              </button>
            </GlassSurface>
          ) : null}
          <GlassSurface flat interactive className="rounded-full">
            <button
              type="button"
              onClick={() => (fs === "off" ? enterFs() : exitFs())}
              className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-ink"
              aria-pressed={fs !== "off"}
              aria-label={fs === "off" ? "Fullscreen map" : "Exit fullscreen"}
              title={fs === "off" ? "Fullscreen" : "Exit fullscreen (Esc)"}
            >
              {fs === "off" ? <Maximize size={15} /> : <Minimize size={15} />}
              <span className="hidden sm:inline">{fs === "off" ? "Fullscreen" : "Exit"}</span>
            </button>
          </GlassSurface>
        </div>
      ) : null}
      <AnimatePresence>
        {toast && !compact ? (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} className="absolute left-1/2 top-14 z-30 w-max max-w-[92%] -translate-x-1/2 sm:top-3" role="status">
            <GlassSurface tone="dark" className="flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold">
              <Sparkles size={14} className="shrink-0 text-[#ed1515]" /> <span className="truncate">{toast}</span>
            </GlassSurface>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );

  if (compact) return map;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="relative min-w-0">
        <div
          ref={fsRef}
          className={cx("on-color relative overflow-hidden rounded-3xl border border-line bg-cover bg-center p-1 shadow-soft sm:p-2", fs !== "off" && "world-fs", fs === "pseudo" && "world-fs-pseudo")}
          style={{ backgroundImage: `url(/world/sky-900.webp), url(${SKY_LQIP})` }}
        >
          {map}
        </div>
        <NextCard journey={journey} />
        {/* every place, also from the keyboard and on small screens */}
        <nav aria-label="Map places" className="mt-3 flex flex-wrap gap-2">
          {(["reading", "listening", "writing"] as const).map((k) => {
            const m = META[k];
            const active = (panel?.type === "island" || panel?.type === "checkpoint") && panel.key === k;
            const i = journey.islands[k];
            return (
              <button key={k} type="button" onClick={() => setPanel({ type: "island", key: k })} className={cx("flex min-h-11 items-center gap-2 rounded-xl border px-3 text-[13px] font-semibold transition", active ? "border-ink bg-ink text-[#fff]" : "border-line bg-card hover:border-line-2")}>
                <m.icon size={15} style={{ color: active ? undefined : m.color }} />
                {m.short}
                <span className={cx("tabular text-[11.5px]", active ? "text-[#fff]/70" : "text-muted")}>
                  {i.done}/{i.total}
                </span>
              </button>
            );
          })}
          {(Object.keys(FEATURE) as FeatureKey[]).map((k) => {
            const f = FEATURE[k];
            return (
              <Link key={k} href={f.href} className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-card px-3 text-[13px] font-semibold transition hover:border-line-2">
                <f.icon size={15} className="text-ink-2" /> {f.name}
              </Link>
            );
          })}
          <button type="button" onClick={() => setPanel({ type: "summit" })} className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-card px-3 text-[13px] font-semibold transition hover:border-line-2">
            <Flag size={15} className="text-red" /> Summit
          </button>
        </nav>
      </div>

      <aside className="min-w-0 rounded-3xl border border-line bg-card p-5 shadow-soft xl:sticky xl:top-20 xl:max-h-[calc(100dvh-110px)] xl:overflow-y-auto">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={panelKey(panel)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }} transition={{ type: "spring", stiffness: 300, damping: 28 }}>
            {panel?.type === "island" ? <IslandPanel k={panel.key} journey={journey} onCp={(cp) => setPanel({ type: "checkpoint", key: panel.key, cp })} /> : null}
            {panel?.type === "checkpoint" ? <CheckpointPanel k={panel.key} cp={panel.cp} isNext={panel.cp.id === next?.checkpointId} onBack={() => setPanel({ type: "island", key: panel.key })} /> : null}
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

/* ───────────────────────── the focal point ───────────────────────── */

const PLACE_ICON: Record<string, typeof BookOpen> = { reading: BookOpen, listening: Headphones, writing: PenLine, vocabulary: Languages, typing: Keyboard, library: Library };

/** The next step: largest, brightest, gently pulsing, with a short label. The whole node is the link. */
function HeroNode({ at, title, minutes, href, place }: { at: P; title: string; minutes: number; href: string; place: string }) {
  const Icon = PLACE_ICON[place] ?? Sparkles;
  const right = at[0] > W * 0.62;
  return (
    <Link href={href} className="group absolute z-30 -translate-x-1/2 -translate-y-1/2" style={pos(at)} aria-label={`Next step: ${title}, ${minutes} minutes`}>
      <span className="relative grid h-[52px] w-[52px] place-items-center sm:h-16 sm:w-16">
        <span aria-hidden className="world-next-ring absolute inset-0 rounded-full bg-red/45" />
        {/* solid red with a glass rim: the brightest thing on the map */}
        <span className="relative grid h-full w-full place-items-center rounded-full border-[3px] border-[#fff] bg-[#ed1515] text-[#fff] shadow-[inset_0_2px_0_rgb(255_255_255/0.45),inset_0_-3px_6px_rgb(120_0_0/0.35),0_10px_24px_-8px_rgb(237_21_21/0.75)] transition-transform duration-300 group-hover:scale-105">
          <Icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.25} />
        </span>
      </span>
      <span
        className={cx(
          "absolute flex flex-col whitespace-nowrap rounded-xl bg-[#1f2023] px-3 py-1.5 text-left text-[#fff] shadow-[0_10px_24px_-10px_rgb(31_32_35/0.7)]",
          "left-1/2 top-full mt-2 -translate-x-1/2 sm:top-1/2 sm:mt-0 sm:-translate-y-1/2 sm:translate-x-0",
          right ? "sm:left-auto sm:right-full sm:mr-2" : "sm:left-full sm:ml-2",
        )}
      >
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#fff]/70">Next · {minutes} min</span>
        <span className="max-w-[180px] truncate text-[13px] font-bold sm:max-w-[220px] sm:text-[14px]">{title}</span>
      </span>
    </Link>
  );
}

/** Below the map: today's progress ring, streak, the next step with its reason, and the one primary button. */
function NextCard({ journey }: { journey: Journey }) {
  const next = journey.next;
  const done = journey.today.filter((t) => t.done).length;
  const total = journey.today.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <GlassSurface interactive className="relative z-10 mx-1 -mt-8 rounded-3xl p-4 sm:mx-6 sm:-mt-12 sm:p-5">
      <div className="flex items-center gap-4">
        <Ring value={pct} size={58} stroke={6}>
          <span className="tabular text-[12px] font-extrabold">
            {done}/{total}
          </span>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-muted">
            <span>Today</span>
            {journey.streak > 0 ? (
              <span className="flex items-center gap-1 normal-case tracking-normal text-ink-2">
                <Flame size={13} className="text-red" /> {journey.streak}-day streak
              </span>
            ) : null}
          </div>
          {next ? (
            <>
              <div className="mt-0.5 line-clamp-2 font-display text-[17px] font-extrabold leading-snug sm:line-clamp-1 sm:text-[19px]">{next.title}</div>
              <p className="line-clamp-2 text-[13px] leading-snug text-ink-2 sm:line-clamp-1">
                <span className="font-semibold">Why:</span> {next.why}
              </p>
            </>
          ) : journey.hasPlan ? (
            <div className="mt-0.5 font-display text-[17px] font-extrabold">All done for today. See you tomorrow!</div>
          ) : (
            <div className="mt-0.5 font-display text-[17px] font-extrabold">Build your plan to light up the map</div>
          )}
        </div>
        <Link
          href={next ? next.href : journey.hasPlan ? "/student/plan" : "/onboarding?redo=1"}
          className="hidden h-12 shrink-0 items-center gap-2 rounded-xl bg-red px-5 text-[15px] font-bold text-[#fff] shadow-[0_10px_24px_-12px_rgb(237_21_21/0.8)] transition hover:bg-red-600 sm:flex"
        >
          {next ? `Continue · ${next.minutes} min` : journey.hasPlan ? "See my week" : "Build my plan"} <ArrowRight size={17} />
        </Link>
      </div>
      <Link
        href={next ? next.href : journey.hasPlan ? "/student/plan" : "/onboarding?redo=1"}
        className="mt-3 flex h-12 items-center justify-center gap-2 rounded-xl bg-red text-[15px] font-bold text-[#fff] transition hover:bg-red-600 sm:hidden"
      >
        {next ? `Continue · ${next.minutes} min` : journey.hasPlan ? "See my week" : "Build my plan"} <ArrowRight size={17} />
      </Link>
      {total ? <TodayPath tasks={journey.today} nextId={next?.id ?? null} /> : null}
      {journey.milestone ? (
        <div className="mt-3 flex items-center gap-3 text-[12.5px]">
          <span className="shrink-0 text-muted">{journey.milestone.label}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-2">
            <span className="block h-full rounded-full bg-ink" style={{ width: `${journey.milestone.pct}%` }} />
          </span>
          <span className="tabular shrink-0 font-bold">{journey.milestone.pct}%</span>
        </div>
      ) : null}
    </GlassSurface>
  );
}

/** Today's tasks as a short path of stops; done ones are checked, the next one is outlined in red. */
function TodayPath({ tasks, nextId }: { tasks: TodayTask[]; nextId: string | null }) {
  return (
    <ol className="-mx-1 mt-3 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible" aria-label="Today's tasks">
      {tasks.map((t, i) => (
        <li key={t.id} className="flex shrink-0 items-center gap-1.5">
          {i ? <span aria-hidden className="h-px w-3 bg-line-2" /> : null}
          <Link href={t.href} className={cx("flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold", t.done ? "border-line bg-paper-2 text-muted line-through" : t.id === nextId ? "border-red text-ink" : "border-line text-ink-2")}>
            {t.done ? <Check size={12} strokeWidth={3} className="text-ink-2" /> : null}
            <span className="max-w-[160px] truncate">{t.title}</span>
            <span className="tabular font-normal text-muted">{t.minutes}′</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/* ───────────────────────── map pieces ───────────────────────── */

/** Smooth curve through the checkpoints (Catmull–Rom turned into cubic Béziers). */
function smooth(list: P[]) {
  if (list.length < 2) return "";
  let s = `M${list[0][0]} ${list[0][1]}`;
  for (let i = 0; i < list.length - 1; i++) {
    const p0 = list[i - 1] ?? list[i];
    const p1 = list[i];
    const p2 = list[i + 1];
    const p3 = list[i + 2] ?? p2;
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    s += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return s;
}

/** A trail drawn in layers like a real path on the picture; the finished stretch is a red trail with light dashes. */
function Route({ pts, color, done }: { pts: P[]; color: string; done: number }) {
  const all = smooth(pts);
  const walked = done > 0 ? smooth(pts.slice(0, done + 1)) : "";
  const v = { vectorEffect: "non-scaling-stroke" as const };
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" className="world-route">
      <path d={all} stroke="#1f2023" strokeOpacity={0.18} strokeWidth={10} transform="translate(0 2.5)" {...v} />
      <path d={all} stroke="#6b6a70" strokeOpacity={0.45} strokeWidth={8} {...v} />
      <path d={all} stroke="#f7f6f4" strokeWidth={6} {...v} />
      {walked ? (
        <>
          <path d={walked} stroke={color} strokeWidth={6} pathLength={1} strokeDasharray="1 1" className="world-route-draw" {...v} />
          <path d={walked} stroke="#ffffff" strokeOpacity={0.85} strokeWidth={1.4} strokeDasharray="5 8" {...v} />
        </>
      ) : null}
    </g>
  );
}

/** Done: small and checked. Later: a faint dot. The next of a region: a clear, numbered 44 px target. */
function CheckpointDot({ cp, at, interactive, onClick }: { cp: Checkpoint; at: P; interactive: boolean; onClick: () => void }) {
  const st = STATUS[cp.status];
  if (cp.status === "skipped") return null;
  if (cp.status === "todo")
    return <span aria-hidden className="pointer-events-none absolute z-10 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#6b6a70]/60 bg-[#fff]/80" style={pos(at)} />;
  if (cp.status !== "next")
    return (
      <span aria-hidden className="pointer-events-none absolute z-10 grid h-4 w-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 sm:h-5 sm:w-5" style={{ ...pos(at), background: st.fill, borderColor: st.ring }}>
        {cp.status === "mastered" ? <Star className="h-2 w-2 sm:h-2.5 sm:w-2.5" fill="#fff" color="#fff" /> : cp.status === "needs" ? <RotateCcw className="h-2 w-2 sm:h-2.5 sm:w-2.5" color="#c70f0f" strokeWidth={3} /> : <Check className="h-2 w-2 text-[#fff] sm:h-2.5 sm:w-2.5" strokeWidth={3.5} />}
      </span>
    );
  return (
    <button type="button" tabIndex={interactive ? 0 : -1} aria-label={`${cp.title}: up next in this region`} onClick={onClick} className="absolute z-20 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center" style={pos(at)}>
      <span className="grid h-6 w-6 place-items-center rounded-full border-[2.5px] border-[#1f2023] bg-[#fff] shadow-[0_3px_8px_rgb(31_32_35/0.35)] sm:h-7 sm:w-7">
        <ArrowRight className="h-3 w-3 text-[#1f2023] sm:h-3.5 sm:w-3.5" strokeWidth={3} />
      </span>
    </button>
  );
}

/** Vocabulary, Typing and the Library on the island: calm glass pins that open the feature. */
function FeaturePin({ k, interactive }: { k: FeatureKey; interactive: boolean }) {
  const f = FEATURE[k];
  const router = useRouter();
  const className = "absolute z-10 flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center";
  const pill = (
    <GlassSurface flat as="span" className="flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-[12px] font-bold text-[#1f2023]">
      <span className="grid h-6 w-6 place-items-center rounded-full bg-[#3a3b40] text-[#fff]">
        <f.icon size={13} />
      </span>
      {f.name}
    </GlassSurface>
  );
  if (interactive)
    return (
      <Link href={f.href} className={className} style={pos(LANDMARK[k])} aria-label={f.name}>
        {pill}
      </Link>
    );
  // inside the dashboard card, which is itself a link: a link in a link is invalid HTML, so the pin
  // is a plain element that still opens its page when clicked (keyboard users use the card's link)
  return (
    <span
      className={cx(className, "cursor-pointer")}
      style={pos(LANDMARK[k])}
      aria-hidden="true"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        router.push(f.href);
      }}
    >
      {pill}
    </span>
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
        <span className="on-color grid h-11 w-11 place-items-center rounded-2xl text-[#fff]" style={{ background: m.color }}>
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
            <div className="h-full origin-left rounded-full transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)]" style={{ transform: `scaleX(${pct / 100})`, background: m.color }} />
          </div>
          {isl.checkpoints.length ? (
            <ol className="mt-4 space-y-1.5">
              {isl.checkpoints.map((cp, i) => (
                <li key={cp.id}>
                  <button type="button" onClick={() => onCp(cp)} className={cx("flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-paper-2", cp.id === journey.next?.checkpointId && "bg-red-50")}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold" style={{ background: STATUS[cp.status].fill, borderColor: STATUS[cp.status].ring, color: ["completed", "mastered"].includes(cp.status) ? "#fff" : "#3a3b40" }}>
                      {cp.status === "mastered" ? <Star size={12} fill="#fff" /> : cp.status === "completed" ? <Check size={13} /> : cp.status === "needs" ? <RotateCcw size={12} color="#c70f0f" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold">{cp.title}</span>
                      <span className="block text-[11.5px] text-muted">
                        {cp.id === journey.next?.checkpointId ? "Your next step" : STATUS[cp.status].label}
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

function CheckpointPanel({ k, cp, isNext, onBack }: { k: IslandKey; cp: Checkpoint; isNext: boolean; onBack: () => void }) {
  const st = STATUS[cp.status];
  const done = ["mastered", "needs", "completed"].includes(cp.status);
  return (
    <div>
      <button type="button" onClick={onBack} className="mb-3 min-h-11 text-[12.5px] font-semibold text-muted hover:text-ink">
        ← {META[k].name}
      </button>
      <span className="inline-flex rounded-full border-[1.5px] px-2.5 py-0.5 text-[11.5px] font-bold" style={{ background: st.fill, color: ["completed", "mastered"].includes(cp.status) ? "#fff" : "#1f2023", borderColor: st.ring }}>
        {isNext ? "Your next step" : st.label}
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
      {cp.status === "needs" ? <p className="mt-3 rounded-xl bg-[#eeecea] px-3 py-2 text-[12.5px] text-[#c70f0f]">Not mastered yet. Repeat it.</p> : null}
      <Link href={cp.href} className={cx("mt-4 flex h-11 items-center justify-center gap-2 rounded-xl text-[14px] font-bold text-[#fff] transition", isNext ? "bg-red hover:bg-red-600" : "bg-ink hover:opacity-90")}>
        {done ? "Practise again" : isNext ? "Continue" : "Open this task"} <ArrowRight size={16} />
      </Link>
    </div>
  );
}

const BANDS = Array.from({ length: 19 }, (_, i) => i * 0.5);

function SummitPanel({ journey, latest, onRecorded, celebrating }: { journey: Journey; latest: IeltsResult | null; onRecorded: (r: IeltsResult) => void; celebrating: boolean }) {
  const [form, setForm] = useState(!latest);
  const [v, setV] = useState<Record<string, string>>({ overall: "", listening: "", reading: "", writing: "", testDate: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confetti = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ left: 8 + ((i * 53) % 84), dx: ((i * 37) % 60) - 30, delay: (i % 6) * 0.07, color: ["#ED1515", "#ed1515", "#3a3b40", "#3a3b40"][i % 4] })), []);

  if (celebrating && latest)
    return (
      <div className="relative overflow-hidden text-center">
        <div className="confetti pointer-events-none absolute inset-0">
          {confetti.map((c, i) => (
            <i key={i} style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, ["--dx" as string]: `${c.dx}px` } as React.CSSProperties} />
          ))}
        </div>
        <div className="mx-auto w-fit">
          <Character id={journey.avatar ?? DEFAULT_CHARACTER} height={150} pose="cheer" flag={latest.overall.toFixed(1)} />
        </div>
        <div className="mt-2 font-display text-[22px] font-extrabold">You reached the summit!</div>
        <p className="mt-1 text-[14px] text-muted">
          Overall <b className="text-ink">{latest.overall.toFixed(1)}</b>
          {journey.target ? ` · your target was ${journey.target.toFixed(1)}` : ""}
        </p>
        <ComponentScores r={latest} />
        <p className="mt-3 text-[11.5px] text-muted">Self-reported.</p>
        <div className="mt-4 grid gap-2">
          <Link href="/student" className="flex h-11 items-center justify-center rounded-xl bg-ink text-[13.5px] font-semibold text-[#fff]">
            Back to dashboard
          </Link>
          <Link href="/onboarding?redo=1" className="flex h-11 items-center justify-center rounded-xl border border-line text-[13.5px] font-semibold">
            Start a new journey for a higher score
          </Link>
        </div>
      </div>
    );

  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="on-color grid h-11 w-11 place-items-center rounded-2xl bg-[#3a3b40] text-[#fff]">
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
          <button type="button" onClick={() => setForm(true)} className="mt-3 min-h-11 text-[13px] font-semibold text-red">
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
              const r = await recordIeltsResult({ overall: Number(v.overall), listening: num(v.listening), reading: num(v.reading), writing: num(v.writing), testDate: v.testDate || undefined });
              if (!r.ok) setError(r.error);
              else onRecorded(r.result);
            });
          }}
        >
          <p className="text-[13px] text-muted">From your IELTS Test Report Form.</p>
          <BandSelect label="Overall band" value={v.overall} onChange={(x) => setV({ ...v, overall: x })} required />
          <div className="grid grid-cols-3 gap-2">
            {(["listening", "reading", "writing"] as const).map((k) => (
              <BandSelect key={k} label={k[0].toUpperCase() + k.slice(1)} value={v[k]} onChange={(x) => setV({ ...v, [k]: x })} />
            ))}
          </div>
          <label className="block text-[12.5px] font-semibold">
            Test date (optional)
            <input type="date" value={v.testDate} onChange={(e) => setV({ ...v, testDate: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-card px-3 text-[13.5px]" />
          </label>
          {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-[12.5px] text-red-600">{error}</p> : null}
          <button disabled={pending} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[14px] font-bold text-[#fff] transition hover:opacity-90 disabled:opacity-60">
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
      <select value={value} required={required} onChange={(e) => onChange(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-line bg-card px-2 text-[13.5px]">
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
  const parts = (["listening", "reading", "writing"] as const).filter((k) => typeof r[k] === "number");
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

/** The island picture: a blurred 1 KB preview first, then the right size for the screen, faded in once decoded. */
function IslandArt({ priority, compact, full }: { priority: boolean; compact: boolean; full: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth) setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setGone(true), 600);
    return () => clearTimeout(t);
  }, [ready]);
  return (
    <>
      {gone ? null : <div className={cx("absolute inset-0 bg-contain bg-center bg-no-repeat blur-md transition-opacity duration-500", ready && "opacity-0")} style={{ backgroundImage: `url(${ISLAND_LQIP})` }} aria-hidden />}
      <img
        ref={ref}
        src="/world/island-3d-900.webp"
        /* the 1.2 MB file only for fullscreen, where it is needed */
        srcSet={`/world/island-3d-900.webp 900w, /world/island-3d-1800.webp 1800w${full ? ", /world/island-3d-3200.webp 3200w" : ""}`}
        sizes={full ? "100vw" : compact ? "(max-width: 768px) 100vw, 640px" : "(max-width: 640px) 160vw, (max-width: 1024px) 130vw, 1100px"}
        alt=""
        width={1800}
        height={1272}
        decoding="async"
        draggable={false}
        onLoad={() => setReady(true)}
        className={cx("absolute inset-0 h-full w-full object-contain transition-opacity duration-500", ready ? "opacity-100" : "opacity-0")}
        fetchPriority={priority ? "high" : "auto"}
      />
    </>
  );
}
