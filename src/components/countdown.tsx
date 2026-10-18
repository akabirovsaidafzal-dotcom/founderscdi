"use client";

import { useEffect, useState } from "react";
import { cx } from "./ui";

export function Countdown({ to, className }: { to: string; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  const diff = now === null ? null : Math.max(0, new Date(to).getTime() - now);
  const parts =
    diff === null
      ? ["–", "–", "–", "–"]
      : [Math.floor(diff / 86400000), Math.floor((diff / 3600000) % 24), Math.floor((diff / 60000) % 60), Math.floor((diff / 1000) % 60)].map((n) => String(n).padStart(2, "0"));
  if (diff === 0)
    return (
      <div className={cx("flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2.5 text-[13px] font-semibold text-green", className)}>
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green" />
        </span>
        Available now
      </div>
    );
  return (
    <div className={cx("grid grid-cols-4 gap-2", className)}>
      {["days", "hrs", "min", "sec"].map((l, i) => (
        <div key={l} className="rounded-xl bg-paper-2 py-2 text-center">
          <div className="font-display tabular text-[20px] font-extrabold leading-none">{parts[i]}</div>
          <div className="mt-1 text-[10.5px] uppercase tracking-wider text-muted">{l}</div>
        </div>
      ))}
    </div>
  );
}
