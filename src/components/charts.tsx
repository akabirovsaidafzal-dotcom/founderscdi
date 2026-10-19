import { cx } from "./ui";

/*
 * Lightweight SVG charts (no chart library): band trends over time and accuracy bars.
 * Values carry <title> tooltips; colours follow the skill palette.
 */

export type Series = { key: string; label: string; color: string; points: { x: number; y: number; label?: string; dashed?: boolean }[] };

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
        const bg = v === 0 ? "var(--paper-2)" : v < 2 ? "#f6dcd6" : v < 4 ? "#ed1515" : "var(--red)";
        return <div key={d.day} title={`${d.day}: ${v} activit${v === 1 ? "y" : "ies"}`} className="h-3 w-3 rounded-[3px]" style={{ background: bg }} />;
      })}
    </div>
  );
}
