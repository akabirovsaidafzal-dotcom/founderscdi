"use client";

/* Top-down room map: shown instead of the 3D view when WebGL is unavailable. No three.js here. */
import { ROWS_PER_SIDE, SEATS } from "./seatLayout";
import type { SeatStatus } from "./SeatPicker3D";
import { STR } from "./strings";

export function SeatMap2D({
  seats,
  selectedId,
  onSelect,
  disabled,
}: {
  seats: { id: number; status: SeatStatus }[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  disabled?: boolean;
}) {
  const t = STR;
  const statusOf = (id: number) =>
    seats.find((s) => s.id === id)?.status ?? "taken";
  const rowH = 58,
    top = 62,
    h = top + ROWS_PER_SIDE * rowH + 30;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <p className="max-w-sm text-[13px] text-muted">{t.nogl}</p>
      <svg
        viewBox={`0 0 220 ${h}`}
        role="img"
        aria-label={t.map}
        className="h-auto w-full max-w-[260px]"
      >
        <rect
          x={4}
          y={4}
          width={212}
          height={h - 8}
          rx={10}
          fill="#f4f3f1"
          stroke="#d9d7d3"
        />
        <text x={110} y={20} fill="#8b8b93" fontSize={10} textAnchor="middle">
          {t.blinds}
        </text>
        <rect
          x={84}
          y={30}
          width={52}
          height={ROWS_PER_SIDE * rowH + 10}
          rx={4}
          fill="#e6e2da"
        />
        <text
          x={110}
          y={h - 12}
          fill="#8b8b93"
          fontSize={10}
          textAnchor="middle"
        >
          {t.entrance}
        </text>
        {SEATS.map((s) => {
          const cx = 110 + s.side * 62,
            cy = top + (ROWS_PER_SIDE - 1 - s.row) * rowH;
          const st = statusOf(s.id);
          const mine = s.id === selectedId || st === "held";
          const off = st === "taken";
          return (
            <g
              key={s.id}
              onClick={() => !disabled && st === "free" && onSelect(s.id)}
              style={{
                cursor: !disabled && st === "free" ? "pointer" : "not-allowed",
              }}
              aria-hidden="true"
            >
              <circle
                cx={cx}
                cy={cy}
                r={19}
                fill={off ? "#d4d4da" : mine ? "#ED1515" : "#ffffff"}
                stroke={off ? "#c4c4ca" : "#ED1515"}
                strokeWidth={3}
              />
              <text
                x={cx}
                y={cy + 6}
                textAnchor="middle"
                fontSize={17}
                fontWeight={800}
                fill={off ? "#8b8b93" : mine ? "#ffffff" : "#ED1515"}
              >
                {s.id}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
