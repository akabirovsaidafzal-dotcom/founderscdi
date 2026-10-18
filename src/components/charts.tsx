import { cx } from "./ui";

/*
 * Lightweight SVG charts (no chart library): band trends over time and accuracy bars.
 * Values carry <title> tooltips; colours follow the skill palette.
 */

export type Series = { key: string; label: string; color: string; points: { x: number; y: number; label?: string; dashed?: boolean }[] };

export function BandLineChart({ series, height = 220, yMin = 3, yMax = 9, target }: { series: Series[]; height?: number; yMin?: number; yMax?: number; target?: number | null }) {
  const W = 640;
  const H = height;
  const pad = { l: 34, r: 14, t: 14, b: 26 };
  const all = series.flatMap((s) => s.points);
  if (!all.length)
    return (
      <div className="grid place-items-center text-[13px] text-muted" style={{ height }}>
        No results yet — your trend appears after the first test.
      </div>
    );
  const xs = all.map((p) => p.x);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs, x0 + 1);
  const sx = (x: number) => pad.l + ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r);
  const sy = (y: number) => pad.t + (1 - (y - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
  const ticks: number[] = [];
  for (let y = Math.ceil(yMin); y <= yMax; y++) ticks.push(y);
  const fmt = (x: number) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Band score trend">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke="var(--line)" strokeDasharray={t % 1 ? "2 4" : undefined} />
          <text x={pad.l - 8} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)" className="tabular">
            {t}
          </text>
        </g>
      ))}
      {target ? (
        <g>
          <line x1={pad.l} x2={W - pad.r} y1={sy(target)} y2={sy(target)} stroke="var(--red)" strokeDasharray="5 5" strokeWidth="1.5" />
          <text x={W - pad.r} y={sy(target) - 6} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--red)">
            Target {target.toFixed(1)}
          </text>
        </g>
      ) : null}
      <text x={pad.l} y={H - 6} fontSize="11" fill="var(--muted)">
        {fmt(x0)}
      </text>
      <text x={W - pad.r} y={H - 6} fontSize="11" fill="var(--muted)" textAnchor="end">
        {fmt(x1)}
      </text>
      {series.map((s) => {
        if (!s.points.length) return null;
        const d = s.points.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ");
        return (
          <g key={s.key}>
            <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {s.points.map((p, i) => (
              <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={p.dashed ? 3.5 : 4.5} fill={p.dashed ? "#fff" : s.color} stroke={s.color} strokeWidth="2">
                <title>{`${s.label}: ${p.y.toFixed(1)}${p.label ? ` — ${p.label}` : ""} (${fmt(p.x)})`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function Legend({ items }: { items: { label: string; color: string; hollow?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: i.hollow ? "#fff" : i.color, border: `2px solid ${i.color}` }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

export function AccuracyBars({ rows }: { rows: { label: string; accuracy: number; detail?: string; trend?: number | null; href?: string }[] }) {
  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const pct = Math.round(r.accuracy * 100);
        const tone = pct >= 80 ? "var(--green)" : pct >= 60 ? "var(--amber)" : "var(--red)";
        return (
          <div key={r.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate font-medium text-ink">{r.label}</span>
              <span className="flex shrink-0 items-baseline gap-2">
                {r.trend !== null && r.trend !== undefined && Math.abs(r.trend) >= 0.05 ? (
                  <span className={cx("text-[11.5px] font-semibold", r.trend > 0 ? "text-green" : "text-red-600")}>
                    {r.trend > 0 ? "▲" : "▼"} {Math.abs(Math.round(r.trend * 100))}%
                  </span>
                ) : null}
                {r.detail ? <span className="text-[11.5px] text-muted">{r.detail}</span> : null}
                <span className="font-display tabular font-bold" style={{ color: tone }}>
                  {pct}%
                </span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-paper-2">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: tone, transition: "width .8s" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Sparkline({ values, color = "var(--red)", width = 120, height = 34 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 2) return <div style={{ width, height }} />;
  const min = Math.min(...values) - 0.25;
  const max = Math.max(...values) + 0.25;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 2 - ((v - min) / (max - min || 1)) * (height - 4)]);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <path d={pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill={color} />
    </svg>
  );
}

export function ActivityHeatmap({ days }: { days: { day: string; value: number }[] }) {
  return (
    <div className="grid grid-flow-col grid-rows-7 gap-[3px]">
      {days.map((d) => {
        const v = d.value;
        const bg = v === 0 ? "var(--paper-2)" : v < 2 ? "#f7c3c0" : v < 4 ? "#f07b75" : "var(--red)";
        return <div key={d.day} title={`${d.day}: ${v} activit${v === 1 ? "y" : "ies"}`} className="h-3 w-3 rounded-[3px]" style={{ background: bg }} />;
      })}
    </div>
  );
}
