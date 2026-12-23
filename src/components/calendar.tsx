import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "./ui";
import { isoDay } from "@/lib/dates";

export type CalEvent = { date: string; label: string; tone: "red" | "dark" | "green" | "blue" | "amber"; href?: string };

const TONE = {
  red: "bg-red text-white",
  dark: "bg-ink text-white",
  green: "bg-green-50 text-green",
  blue: "bg-blue-50 text-blue",
  amber: "bg-amber-50 text-amber",
};

/** Month grid with events; navigation keeps the rest of the query string. */
export function MonthCalendar({ month, events, basePath }: { month: string; events: CalEvent[]; basePath: string }) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const startWd = (first.getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < startWd; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const today = isoDay();
  const label = first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="font-display text-[17px] font-extrabold">{label}</div>
        <div className="flex gap-1">
          <Link scroll={false} href={`${basePath}?m=${prev}`} className="hit-44 grid h-8 w-8 place-items-center rounded-lg hover:bg-paper-2" aria-label="Previous month">
            <ChevronLeft size={16} />
          </Link>
          <Link scroll={false} href={`${basePath}?m=${next}`} className="hit-44 grid h-8 w-8 place-items-center rounded-lg hover:bg-paper-2" aria-label="Next month">
            <ChevronRight size={16} />
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-muted">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          const ev = d ? events.filter((e) => e.date === d) : [];
          return (
            <div
              key={i}
              className={cx(
                "relative min-h-[74px] rounded-xl border p-1.5 text-left",
                d ? "border-line bg-card" : "border-transparent",
                d === today && "ring-2 ring-red/60",
              )}
            >
              {d ? <div className={cx("tabular text-[12px] font-semibold", d < today ? "text-muted" : "text-ink")}>{Number(d.slice(8))}</div> : null}
              <div className="mt-1 space-y-1">
                {ev.slice(0, 2).map((e, k) =>
                  e.href ? (
                    // phones: a day cell is ~45px wide, so the label would truncate to one letter. The event shows as a
                    // coloured bar, the whole day cell is the tap target, and the label is read out / shown on hover.
                    <Link key={k} href={e.href} aria-label={e.label} className={cx("block h-2 truncate rounded-md text-[10.5px] font-semibold sm:h-auto sm:px-1.5 sm:py-0.5", k === 0 && "max-sm:after:absolute max-sm:after:inset-0", TONE[e.tone])} title={e.label}>
                      <span className="max-sm:sr-only">{e.label}</span>
                    </Link>
                  ) : (
                    <div key={k} className={cx("h-2 truncate rounded-md text-[10.5px] font-semibold sm:h-auto sm:px-1.5 sm:py-0.5", TONE[e.tone])} title={e.label}>
                      <span className="max-sm:sr-only">{e.label}</span>
                    </div>
                  ),
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
