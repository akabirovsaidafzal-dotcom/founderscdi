"use client";

/*
 * 3D view of the mock room. Loaded with next/dynamic({ ssr: false }) from the registration page only,
 * so three.js never enters other bundles. It is an enhancement: the seat buttons beside it are the
 * primary (accessible) control, and the page shows the 2D map instead when WebGL is missing.
 * The student stands INSIDE the room (first person, from the entrance) and the room fills the whole stage.
 * Clicking a seat number (here, in the seat list or on the 2D map) flies the camera to that seat.
 */
import { useEffect, useRef, useState } from "react";
import {
  buildRoom,
  type CameraPreset,
  type RoomApi,
  type SeatVisual,
} from "./buildRoom";
import { STR } from "./strings";

export type SeatStatus = "free" | "taken" | "held";
export interface SeatPicker3DProps {
  seats: { id: number; status: SeatStatus }[];
  selectedId: number | null;
  onSelect: (id: number) => void; // only fires for free seats
  disabled?: boolean;
  onUnsupported?: () => void; // WebGL missing or failed
}

export default function SeatPicker3D({
  seats,
  selectedId,
  onSelect,
  disabled,
  onUnsupported,
}: SeatPicker3DProps) {
  const stage = useRef<HTMLDivElement>(null);
  const api = useRef<RoomApi | null>(null);
  const latest = useRef({ seats, onSelect, disabled });
  useEffect(() => {
    latest.current = { seats, onSelect, disabled };
  });
  const [tip, setTip] = useState<{ id: number; x: number; y: number } | null>(
    null,
  );
  const [ready, setReady] = useState(false);
  const t = STR;

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let room: RoomApi | null = null;
    try {
      room = buildRoom(el, {
        onPick(id) {
          const { seats: s, onSelect: pick, disabled: off } = latest.current;
          const st = s.find((x) => x.id === id)?.status;
          if (st === "taken" || st == null) return; // taken seats are grey and can't be chosen
          if (!off && st === "free")
            pick(id); // choosing it also flies there (effect below)
          else room?.focusSeat(id); // just looking: hop to that seat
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
    if (process.env.NODE_ENV !== "production")
      (window as unknown as { __seatPicker3d?: RoomApi }).__seatPicker3d = room;
    return () => {
      el.querySelector("canvas")?.removeEventListener(
        "webglcontextlost",
        onLost,
      );
      room?.destroy();
      api.current = null;
      if (process.env.NODE_ENV !== "production")
        delete (window as unknown as { __seatPicker3d?: RoomApi })
          .__seatPicker3d;
    };
    // the room is built once; seat states flow in through setSeats below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const room = api.current;
    if (!room) return;
    const states = new Map<number, SeatVisual>();
    for (const s of seats)
      states.set(s.id, s.id === selectedId ? "selected" : s.status);
    const held = seats.find((s) => s.status === "held")?.id ?? null;
    room.setSeats(states, selectedId ?? held);
  }, [seats, selectedId, ready]);

  const prevSel = useRef<number | null>(null);
  useEffect(() => {
    if (selectedId != null && selectedId !== prevSel.current)
      api.current?.focusSeat(selectedId);
    prevSel.current = selectedId;
  }, [selectedId]);

  const fly = (p: CameraPreset) => api.current?.flyTo(p);
  const tipSeat = tip ? seats.find((s) => s.id === tip.id) : undefined;
  const hasFocus = selectedId != null || seats.some((s) => s.status === "held");

  return (
    <div className="relative h-[min(64svh,600px)] min-h-[320px] w-full overflow-hidden bg-[#a4a9b1]">
      <div
        ref={stage}
        className="absolute inset-0 [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:cursor-grab [&>canvas]:touch-pan-y [&>canvas]:outline-none [&>canvas:focus-visible]:ring-[3px] [&>canvas:focus-visible]:ring-inset [&>canvas:focus-visible]:ring-red"
      />
      {ready ? (
        <>
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {(
              [
                ["room", t.inRoom],
                ["top", t.fromAbove],
                ["overview", t.outside],
                ["seat", t.fromSeat],
              ] as const
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                disabled={p === "seat" && !hasFocus}
                onClick={() => fly(p)}
                className="rounded-[10px] bg-[#ffffff] px-3 py-2 text-[12.5px] font-semibold text-[#0d0d0f] shadow-[0_1px_5px_rgb(0_0_0/0.18)] transition hover:shadow-[0_2px_8px_rgb(0_0_0/0.24)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {label}
              </button>
            ))}
          </div>
          <div className="pointer-events-none absolute bottom-2.5 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-[#ffffff]/85 px-3 py-1 text-[11.5px] text-[#6b6b73] sm:block">
            {t.hint}
          </div>
        </>
      ) : null}
      {tip && tipSeat ? (
        <div
          className="pointer-events-none fixed z-50 rounded-lg bg-ink px-2.5 py-1.5 text-[12px] font-semibold text-card"
          style={{ left: tip.x + 14, top: tip.y + 14 }}
        >
          {t.seat} {tip.id} ·{" "}
          {tip.id === selectedId
            ? t.selected
            : tipSeat.status === "held"
              ? t.yours
              : tipSeat.status === "taken"
                ? t.taken
                : t.free}
        </div>
      ) : null}
    </div>
  );
}
