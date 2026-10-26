"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

/*
 * Sign-in stage.
 * Desktop: the Founders video in a framed "screen" with the 3D icons floating around it.
 * Phones: a light, static hero — no video, no filters, nothing that resizes when the keyboard opens
 * (the old version tied its size to the viewport height and re-laid out on every keystroke).
 * Motion is CSS transforms only and stops for prefers-reduced-motion and data-saver.
 */

const SLOTS = [
  { style: { left: "-12%", top: "14%", width: "24%" }, rot: -10, dur: 6.5 },
  { style: { right: "-11%", top: "52%", width: "24%" }, rot: 8, dur: 7.2 },
  { style: { right: "-3%", top: "-12%", width: "16%" }, rot: 14, dur: 6 },
  { style: { left: "7%", bottom: "-14%", width: "15%" }, rot: -6, dur: 7.8 },
];

export function Stage({ video, images }: { video: string; images: string[] }) {
  const [desktop, setDesktop] = useState(false);
  const [muted, setMuted] = useState(true);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const on = () => setDesktop(mq.matches && !saveData);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // gentle tilt toward the pointer (desktop only, one rAF per frame at most)
  useEffect(() => {
    if (!desktop || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = frame.current;
    if (!el) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        el.style.transform = `perspective(1300px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, [desktop]);

  return (
    <aside className="relative isolate overflow-hidden bg-ink px-5 pb-6 pt-5 text-white sm:px-10 lg:min-h-svh lg:px-12 lg:py-10 xl:px-16">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_55%_at_50%_40%,rgb(237_21_21/0.32),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 -z-10 hidden opacity-[0.05] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:48px_48px] lg:block" />

      <div className="flex h-full flex-col">
        <div className="fade-in relative z-30 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 rounded-lg transition hover:opacity-80" aria-label="Founders CDI home">
            <Image src="/brand/mark-white.png" alt="" width={30} height={32} priority />
            <div className="leading-tight">
              <div className="font-display text-[15px] font-extrabold tracking-[0.08em]">FOUNDERS CDI</div>
              <div className="text-[11.5px] text-white/55">Computer-delivered IELTS platform</div>
            </div>
          </Link>
          <div className="hidden items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[12px] text-white/70 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-red" /> Free CDI mock every Sunday
          </div>
        </div>

        {/* phones: static hero */}
        <div className="mt-6 flex items-center justify-between gap-4 lg:hidden">
          <h2 className="font-display text-[24px] font-extrabold leading-[1.1] sm:text-[28px]">
            Real IELTS interface.
            <br />
            <span className="text-red">Real progress.</span>
          </h2>
          <div className="flex shrink-0 -space-x-3">
            {images.slice(0, 3).map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" width={56} height={56} loading="eager" decoding="async" className="h-14 w-14 object-contain" draggable={false} />
            ))}
          </div>
        </div>

        {/* desktop: the screen */}
        <div className="hidden flex-1 items-center justify-center px-[6%] pb-12 pt-16 lg:flex">
          <div ref={frame} className="stage-in relative w-full max-w-[min(640px,calc((100svh-380px)*1.67))] min-w-[320px] transition-transform duration-300 ease-out will-change-transform">
            <div className="absolute -inset-12 -z-10 rounded-[48px] bg-[radial-gradient(closest-side,rgb(237_21_21/0.35),transparent)]" />
            <div className="overflow-hidden rounded-3xl border border-white/15 bg-black p-[6px] shadow-[0_40px_90px_-30px_rgb(0_0_0/0.9)]">
              <div className="relative overflow-hidden rounded-2xl bg-ink-soft" style={{ aspectRatio: "1804 / 1080" }}>
                {desktop ? <video className="absolute inset-0 h-full w-full object-cover" src={video} autoPlay muted={muted} loop playsInline preload="metadata" /> : null}
                <button
                  onClick={() => setMuted((m) => !m)}
                  className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/90 transition hover:bg-black/70"
                  aria-label={muted ? "Unmute video" : "Mute video"}
                >
                  {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
              </div>
            </div>
            {images.slice(0, SLOTS.length).map((src, i) => (
              <div key={src} className="pointer-events-none absolute" style={SLOTS[i].style}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt=""
                  decoding="async"
                  draggable={false}
                  className="float-y h-auto w-full"
                  style={{ ["--rot" as string]: `${SLOTS[i].rot}deg`, animationDuration: `${SLOTS[i].dur}s`, animationDelay: `${i * 0.3}s` }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-30 hidden max-w-xl lg:block">
          <h2 className="fade-in font-display text-[38px] font-extrabold leading-[1.06]">
            Real IELTS interface.
            <br />
            <span className="text-red">Real progress.</span>
          </h2>
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              ["60+", "real tests"],
              ["3", "skills · L R W"],
              ["Free", "IELTS seat with IELTSPoints"],
            ].map(([n, l]) => (
              <div key={l} className="flex items-baseline gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5">
                <span className="font-display tabular text-[19px] font-extrabold">{n}</span>
                <span className="text-[12.5px] text-white/60">{l}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
