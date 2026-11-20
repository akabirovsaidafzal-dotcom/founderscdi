"use client";

/* Top-down room map: shown instead of the 3D view when WebGL is unavailable. No three.js here. */
import { SEATS } from "./seatLayout";
import type { SeatStatus } from "./SeatPicker3D";
import { STR, type Lang } from "./strings";

export function SeatMap2D({
  seats,
  selectedId,
  onSelect,
  lang,
  disabled,
}: {
  seats: { id: number; status: SeatStatus }[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  lang: Lang;
  disabled?: boolean;
}) {
  const t = STR[lang];
  const statusOf = (id: number) => seats.find((s) => s.id === id)?.status ?? "taken";
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-[#111114] px-4 py-5 text-center">
      <p className="max-w-sm text-[13px] text-[#bdbdc6]">{t.nogl}</p>
      <svg viewBox="0 0 220 380" role="img" aria-label={t.map} className="h-auto w-full max-w-[260px]">
        <rect x={4} y={4} width={212} height={372} rx={10} fill="#1b1c20" stroke="#3a3b40" />
        <text x={110} y={20} fill="#9a9aa3" fontSize={10} textAnchor="middle">
          {t.blinds}
        </text>
        <rect x={84} y={30} width={52} height={300} rx={4} fill="#e9e7e1" />
        <text x={110} y={366} fill="#9a9aa3" fontSize={10} textAnchor="middle">
          {t.entrance}
        </text>
        {SEATS.map((s) => {
          const cx = 110 + s.side * 62,
            cy = 62 + (4 - s.row) * 58;
          const st = statusOf(s.id);
          const mine = s.id === selectedId || st === "held";
          const off = st === "taken";
          return (
            <g
              key={s.id}
              onClick={() => !disabled && st === "free" && onSelect(s.id)}
              style={{ cursor: !disabled && st === "free" ? "pointer" : "not-allowed" }}
              aria-hidden="true"
            >
              <circle cx={cx} cy={cy} r={19} fill={off ? "#3a3b40" : mine ? "#ED1515" : "#ffffff"} stroke={off ? "#55565d" : "#ED1515"} strokeWidth={3} />
              <text x={cx} y={cy + 6} textAnchor="middle" fontSize={17} fontWeight={800} fill={off ? "#8b8b93" : mine ? "#ffffff" : "#ED1515"}>
                {s.id}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
