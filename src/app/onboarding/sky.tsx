"use client";

import { motion, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";

export type Time = "morning" | "afternoon" | "evening" | "night";

/*
 * A small sky that follows the chosen time of day, in the spirit of weather apps and the
 * sun → moon toggles on personal sites: the sun travels one continuous arc, the sky colours
 * cross-fade, and at night the sun turns into a crescent (a masking circle slides over it)
 * while stars appear. Everything is driven by two springs, so changes never jump.
 */
const T: Record<Time, number> = { morning: 0.16, afternoon: 0.5, evening: 0.84, night: 0.5 };
const SKY: Record<Time, string> = {
  morning: "linear-gradient(180deg, #fef9c3 0%, #f6dcd6 70%, #f7f6f4 100%)",
  afternoon: "linear-gradient(180deg, #ffffff 0%, #f7f6f4 100%)",
  evening: "linear-gradient(180deg, #c70f0f 0%, #f5a3a3 58%, #fde4e4 100%)",
  night: "linear-gradient(180deg, #16171a 0%, #1f2023 60%, #3a3b40 100%)",
};
const LABEL: Record<Time, string> = { morning: "Morning · 6–11", afternoon: "Afternoon · 12–17", evening: "Evening · 18–21", night: "Night · 22+" };

export function SkyPanel({ scene }: { scene: Time }) {
  const spring = { stiffness: 38, damping: 14, mass: 1 };
  const t = useSpring(T[scene], spring);
  const n = useSpring(scene === "night" ? 1 : 0, { stiffness: 60, damping: 18 });
  useEffect(() => {
    t.set(T[scene]);
    n.set(scene === "night" ? 1 : 0);
  }, [scene, t, n]);

  // the sun's path: a half ellipse across a 600×170 box
  const cx = useTransform(t, (v) => 50 + v * 500);
  const cy = useTransform(t, (v) => 150 - Math.sin(Math.PI * v) * 108);
  const maskX = useTransform(n, (v) => 26 + (1 - v) * 40); // crescent cut-out slides in at night
  const rays = useTransform(n, (v) => 1 - v);
  const stars = useTransform(n, (v) => v);
  const fill = useTransform([t, n], ([tv, nv]: number[]) => (nv > 0.5 ? "#f7f6f4" : tv > 0.75 ? "#fde4e4" : "#facc15"));

  return (
    <div aria-hidden className="relative h-[150px] overflow-hidden rounded-3xl border border-line shadow-xs sm:h-[170px]">
      {(Object.keys(SKY) as Time[]).map((k) => (
        <div key={k} className="absolute inset-0 transition-opacity duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)]" style={{ background: SKY[k], opacity: k === scene ? 1 : 0 }} />
      ))}
      <svg viewBox="0 0 600 170" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <defs>
          <mask id="sky-moon">
            <rect x="-40" y="-40" width="80" height="80" fill="white" />
            <motion.circle cx={maskX} cy={-10} r="22" fill="black" />
          </mask>
          <radialGradient id="sky-glow">
            <stop offset="0" stopColor="#facc15" stopOpacity=".45" />
            <stop offset="1" stopColor="#facc15" stopOpacity="0" />
          </radialGradient>
        </defs>

        <motion.g style={{ opacity: stars }}>
          {STARS.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#f7f6f4" className="sky-star" style={{ animationDelay: `${(i % 5) * 0.7}s` }} />
          ))}
        </motion.g>

        <motion.g style={{ x: cx, y: cy }}>
          <motion.circle r="46" fill="url(#sky-glow)" style={{ opacity: rays }} />
          <motion.g style={{ opacity: rays }} className="sky-rays">
            {Array.from({ length: 10 }, (_, i) => (
              <line key={i} x1="0" y1="-30" x2="0" y2="-38" stroke="#facc15" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${i * 36})`} />
            ))}
          </motion.g>
          <g mask="url(#sky-moon)">
            <motion.circle r="20" style={{ fill }} />
          </g>
        </motion.g>

        <motion.g style={{ opacity: rays }}>
          <g className="sky-cloud" style={{ animationDuration: "48s" }}>
            <ellipse cx="120" cy="52" rx="38" ry="10" fill="#ffffff" opacity=".85" />
            <ellipse cx="146" cy="44" rx="22" ry="11" fill="#ffffff" opacity=".85" />
          </g>
          <g className="sky-cloud" style={{ animationDuration: "64s", animationDelay: "-20s" }}>
            <ellipse cx="420" cy="34" rx="30" ry="8" fill="#ffffff" opacity=".7" />
            <ellipse cx="440" cy="28" rx="16" ry="8" fill="#ffffff" opacity=".7" />
          </g>
        </motion.g>

        {/* horizon: two soft ridges */}
        <path d="M0 150 C 80 132 140 140 210 128 S 340 120 420 134 S 540 126 600 132 V170 H0 Z" fill={scene === "night" ? "#f7f6f4" : "#1f2023"} opacity={scene === "night" ? 0.05 : 0.1} className="transition-[fill,opacity] duration-700" />
        <path d="M0 160 C 70 150 160 156 250 146 S 420 150 480 144 S 570 152 600 148 V170 H0 Z" fill={scene === "night" ? "#f7f6f4" : "#1f2023"} opacity={scene === "night" ? 0.09 : 0.18} className="transition-[fill,opacity] duration-700" />
      </svg>
      <div className={`absolute bottom-3 left-4 text-[12px] font-semibold uppercase tracking-[0.12em] transition-colors duration-700 ${scene === "night" || scene === "evening" ? "text-[#f7f6f4]" : "text-[#1f2023]/70"}`}>
        {LABEL[scene]}
      </div>
    </div>
  );
}

const STARS: [number, number, number][] = [
  [40, 30, 1.3], [92, 70, 1], [150, 22, 1.4], [210, 58, 1], [262, 18, 1.2], [318, 76, 1], [356, 34, 1.4], [404, 64, 1], [452, 20, 1.2], [500, 56, 1.4], [548, 28, 1], [578, 78, 1.2], [128, 104, 1], [470, 100, 1],
];

/** The student's local time of day, used before they pick anything. */
export function nowScene(): Time {
  const h = new Date().getHours();
  return h >= 6 && h < 12 ? "morning" : h < 18 && h >= 12 ? "afternoon" : h >= 18 && h < 22 ? "evening" : "night";
}
