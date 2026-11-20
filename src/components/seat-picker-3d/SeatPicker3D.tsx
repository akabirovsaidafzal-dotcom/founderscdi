"use client";

/*
 * 3D view of the mock room. Loaded with next/dynamic({ ssr: false }) from the registration page only,
 * so three.js never enters other bundles. It is an enhancement: the seat buttons beside it are the
 * primary (accessible) control, and the page shows the 2D map instead when WebGL is missing.
 */
import { useEffect, useRef, useState } from "react";
import { buildRoom, type CameraPreset, type RoomApi, type SeatVisual } from "./buildRoom";
import { STR, type Lang } from "./strings";

export type SeatStatus = "free" | "taken" | "held";
export interface SeatPicker3DProps {
  seats: { id: number; status: SeatStatus }[];
  selectedId: number | null;
  onSelect: (id: number) => void; // only fires for free seats
  lang: Lang;
  disabled?: boolean;
  onUnsupported?: () => void; // WebGL missing or failed
}

export default function SeatPicker3D({ seats, selectedId, onSelect, lang, disabled, onUnsupported }: SeatPicker3DProps) {
  const stage = useRef<HTMLDivElement>(null);
  const api = useRef<RoomApi | null>(null);
  const latest = useRef({ seats, onSelect, disabled, lang });
  useEffect(() => {
    latest.current = { seats, onSelect, disabled, lang };
  });
  const [tip, setTip] = useState<{ id: number; x: number; y: number } | null>(null);
  const [ready, setReady] = useState(false);
  const t = STR[lang];

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let room: RoomApi | null = null;
    try {
      room = buildRoom(el, {
        onPick(id) {
          const { seats: s, onSelect: pick, disabled: off } = latest.current;
          if (!off && s.find((x) => x.id === id)?.status === "free") pick(id);
        },
        onHover(id, x, y) {
          setTip(id == null ? null : { id, x, y });
        },
      });
    } catch (e) {
      console.error("seat picker 3D", e);
      room = null;
    }
    if (!room) {
      onUnsupported?.();
      return;
    }
    api.current = room;
    setReady(true);
    const onLost = (e: Event) => {
      e.preventDefault();
      onUnsupported?.();
    };
    el.querySelector("canvas")?.addEventListener("webglcontextlost", onLost);
    if (process.env.NODE_ENV !== "production") (window as unknown as { __seatPicker3d?: RoomApi }).__seatPicker3d = room;
    return () => {
      el.querySelector("canvas")?.removeEventListener("webglcontextlost", onLost);
      room?.destroy();
      api.current = null;
      if (process.env.NODE_ENV !== "production") delete (window as unknown as { __seatPicker3d?: RoomApi }).__seatPicker3d;
    };
    // the room is built once; seat states flow in through setSeats below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const room = api.current;
    if (!room) return;
    const states = new Map<number, SeatVisual>();
    for (const s of seats) states.set(s.id, s.id === selectedId ? "selected" : s.status);
    const held = seats.find((s) => s.status === "held")?.id ?? null;
    room.setSeats(states, selectedId ?? held);
  }, [seats, selectedId, ready]);

  const prevSel = useRef<number | null>(null);
  useEffect(() => {
    if (selectedId != null && selectedId !== prevSel.current) api.current?.focusSeat(selectedId);
    prevSel.current = selectedId;
  }, [selectedId]);

  const fly = (p: CameraPreset) => api.current?.flyTo(p);
  const tipSeat = tip ? seats.find((s) => s.id === tip.id) : undefined;
  const hasFocus = selectedId != null || seats.some((s) => s.status === "held");

  return (
    <div className="relative h-[340px] overflow-hidden rounded-2xl bg-[#111114] sm:h-[440px]">
      <div ref={stage} className="absolute inset-0 [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:cursor-grab [&>canvas]:touch-pan-y [&>canvas]:outline-none [&>canvas:focus-visible]:ring-[3px] [&>canvas:focus-visible]:ring-red" />
      {ready ? (
        <>
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {(
              [
                ["overview", t.overview],
                ["top", t.topView],
                ["seat", t.fromSeat],
              ] as const
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                disabled={p === "seat" && !hasFocus}
                onClick={() => fly(p)}
                className="rounded-lg bg-[#ffffff]/92 px-3 py-1.5 text-[12px] font-semibold text-[#1f2023] shadow-sm transition hover:bg-[#ffffff] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {label}
              </button>
            ))}
          </div>
          <div className="pointer-events-none absolute bottom-2.5 left-1/2 hidden -translate-x-1/2 whitespace-nowrap text-[11.5px] text-[#bdbdc6] sm:block">{t.hint}</div>
        </>
      ) : null}
      {tip && tipSeat ? (
        <div className="pointer-events-none fixed z-50 rounded-lg bg-[#1f2023] px-2.5 py-1.5 text-[12px] font-semibold text-[#ffffff]" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          {t.seat} {tip.id} · {tip.id === selectedId ? t.selected : tipSeat.status === "held" ? t.yours : tipSeat.status === "taken" ? t.taken : t.free}
        </div>
      ) : null}
    </div>
  );
}
