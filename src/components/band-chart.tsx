"use client";

import { useEffect, useRef, useState } from "react";
import type { Series } from "./charts";

/*
 * Band trend chart. Measures its real width so text stays at a normal size on any screen,
 * spaces tests evenly in the order they were taken (several tests on one day don't pile up),
 * and widens the band axis when a score falls below it.
 */
export function BandLineChart({ series, height = 260, target }: { series: Series[]; height?: number; target?: number | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  const [hover, setHover] = useState<{ s: number; i: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const all = series.flatMap((s) => s.points);
  if (!all.length)
    return (
      <div ref={ref} className="grid place-items-center rounded-xl bg-paper text-[13px] text-muted" style={{ height }}>
        No results yet — your trend appears after the first test.
      </div>
    );

  // one slot per distinct test time, in order
  const times = [...new Set(all.map((p) => p.x))].sort((a, b) => a - b);
  const slot = new Map(times.map((t, i) => [t, i]));
  const ys = all.map((p) => p.y);
  const yMin = Math.max(0, Math.min(3, Math.floor(Math.min(...ys)) - (Math.min(...ys) % 1 === 0 ? 1 : 0)));
  const yMax = 9;
  const H = height;
  const pad = { l: 34, r: 18, t: 22, b: 34 };
  const innerW = W - pad.l - pad.r;
  const sx = (x: number) => pad.l + (times.length === 1 ? innerW / 2 : ((slot.get(x) ?? 0) / (times.length - 1)) * innerW);
  const sy = (y: number) => pad.t + (1 - (y - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
  const ticks: number[] = [];
  for (let y = yMin; y <= yMax; y++) ticks.push(y);
  const fmt = (x: number) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  // date labels: first, last and a few in between, never overlapping and never repeating a day
  const maxLabels = Math.max(2, Math.floor(innerW / 70));
  const step = Math.max(1, Math.ceil(times.length / maxLabels));
  const labels: { x: number; text: string }[] = [];
  times.forEach((t, i) => {
    if (i % step && i !== times.length - 1) return;
    const text = fmt(t);
    if (labels.some((l) => l.text === text)) return;
    if (labels.length && sx(t) - sx(labels[labels.length - 1].x) < 56) return;
    labels.push({ x: t, text });
  });

  const hp = hover ? series[hover.s]?.points[hover.i] : null;

  return (
    <div ref={ref} className="relative w-full">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block" role="img" aria-label="Band score trend">
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.14" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={pad.l - 10} y={sy(t) + 4} textAnchor="end" fontSize="11.5" fill="var(--muted)" className="tabular">
              {t}
            </text>
          </g>
        ))}
        {target ? (
          <g>
            <line x1={pad.l} x2={W - pad.r} y1={sy(target)} y2={sy(target)} stroke="var(--red)" strokeDasharray="6 5" strokeWidth="1.5" opacity="0.8" />
            <rect x={W - pad.r - 74} y={sy(target) - 19} width="74" height="17" rx="8.5" fill="var(--red)" />
            <text x={W - pad.r - 37} y={sy(target) - 7} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">
              Target {target.toFixed(1)}
            </text>
          </g>
        ) : null}
        {labels.map((l) => (
          <text key={l.x} x={sx(l.x)} y={H - 10} fontSize="11.5" fill="var(--muted)" textAnchor="middle">
            {l.text}
          </text>
        ))}
        {series.map((s, si) => {
          if (!s.points.length) return null;
          const pts = [...s.points].sort((a, b) => a.x - b.x);
          const d = pts.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ");
          const area = `${d} L${sx(pts[pts.length - 1].x).toFixed(1)},${sy(yMin)} L${sx(pts[0].x).toFixed(1)},${sy(yMin)} Z`;
          return (
            <g key={s.key}>
              {pts.length > 1 ? <path d={area} fill={`url(#fill-${s.key})`} /> : null}
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {s.points.map((p, i) => (
                <circle
                  key={i}
                  cx={sx(p.x)}
                  cy={sy(p.y)}
                  r={hover?.s === si && hover.i === i ? 7 : p.dashed ? 4 : 5}
                  fill={p.dashed ? "#fff" : s.color}
                  stroke={s.color}
                  strokeWidth="2.5"
                  className="cursor-pointer transition-[r] duration-150"
                  onMouseEnter={() => setHover({ s: si, i })}
                  onMouseLeave={() => setHover(null)}
                />
              ))}
            </g>
          );
        })}
      </svg>
      {hp && hover ? (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[12px] text-white shadow-lg"
          style={{ left: Math.min(Math.max(sx(hp.x), 80), W - 80), top: sy(hp.y) - 10 }}
        >
          <div className="font-bold capitalize">
            {series[hover.s].label} · {hp.y.toFixed(1)}
          </div>
          <div className="text-white/70">
            {hp.label ? `${hp.label} · ` : ""}
            {fmt(hp.x)}
            {hp.dashed ? " · part" : ""}
          </div>
        </div>
      ) : null}
    </div>
  );
}
