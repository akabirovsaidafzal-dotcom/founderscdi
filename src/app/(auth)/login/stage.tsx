"use client";

import Image from "next/image";
import { animate, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

/*
 * Sign-in stage: the Founders video as a framed landscape "screen" (never cropped),
 * with the 3D images from /public/login flying in around it and drifting with the pointer.
 */

// Slots around the screen: position, size, depth, entry direction, idle motion.
const SLOTS = [
  { style: { left: "-14%", top: "16%", width: "26%" }, z: 140, from: { x: -260, y: -60, rotate: -40 }, rot: -10, dur: 6.5 },
  { style: { right: "-13%", top: "50%", width: "26%" }, z: 160, from: { x: 300, y: 40, rotate: 35 }, rot: 8, dur: 7.2 },
  { style: { right: "-4%", top: "-13%", width: "17%" }, z: 90, from: { x: 220, y: -200, rotate: -30 }, rot: 14, dur: 6 },
  { style: { left: "6%", bottom: "-16%", width: "16%" }, z: 110, from: { x: -120, y: 220, rotate: 25 }, rot: -6, dur: 7.8 },
];

export function Stage({ video, images }: { video: string; images: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [6, -6]), { stiffness: 70, damping: 16, mass: 0.6 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-9, 9]), { stiffness: 70, damping: 16, mass: 0.6 });
  const glowX = useTransform(mx, [-1, 1], ["35%", "65%"]);
  const glowY = useTransform(my, [-1, 1], ["35%", "65%"]);
  const atmosphere = useTransform([glowX, glowY], ([x, y]) => `radial-gradient(60% 55% at ${x} ${y}, rgb(237 21 21 / 0.42), transparent 70%)`);
  const glare = useTransform(mx, [-1, 1], ["linear-gradient(115deg,rgb(255 255 255 / 0.10),transparent 40%)", "linear-gradient(245deg,rgb(255 255 255 / 0.10),transparent 40%)"]);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mx.set(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)));
      my.set(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)));
    };
    const onLeave = () => {
      animate(mx, 0, { duration: 1.2 });
      animate(my, 0, { duration: 1.2 });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [mx, my]);

  return (
    <aside ref={ref} className="relative isolate overflow-hidden bg-[#1f2023] px-5 pb-6 pt-5 text-white sm:px-10 lg:min-h-dvh lg:px-12 lg:py-10 xl:px-16">
      {/* atmosphere */}
      <motion.div className="pointer-events-none absolute inset-0 -z-10" style={{ background: atmosphere }} />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_80%_at_100%_100%,rgb(31 32 35 / 0.65),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.06] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(70%_60%_at_50%_45%,#1f2023,transparent)]" />

      <div className="flex h-full flex-col">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="relative z-30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image src="/brand/mark-white.png" alt="" width={30} height={32} priority />
            <div className="leading-tight">
              <div className="font-display text-[15px] font-extrabold tracking-[0.08em]">FOUNDERS CDI</div>
              <div className="text-[11.5px] text-white/55">Computer-delivered IELTS platform</div>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[12px] text-white/70 backdrop-blur sm:flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ed1515]" /> Free CDI mock every Sunday
          </div>
        </motion.div>

        {/* the screen */}
        <div className="flex flex-1 items-center justify-center px-[8%] pb-4 pt-9 lg:px-[6%] lg:pb-12 lg:pt-16">
          <motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 1300 }} className="relative w-full max-w-[min(640px,calc((100dvh-380px)*1.67))] min-w-[min(100%,320px)] [transform-style:preserve-3d]">
            <motion.div
              initial={{ opacity: 0, scale: 0.86, y: 30, rotateX: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
              transition={{ type: "spring", stiffness: 90, damping: 16, delay: 0.1 }}
              className="relative"
              style={{ transformStyle: "preserve-3d" }}
            >
              <div className="absolute -inset-10 -z-10 rounded-[40px] bg-[radial-gradient(closest-side,rgb(237 21 21 / 0.45),transparent)] blur-2xl" />
              <div className="overflow-hidden rounded-3xl border border-white/15 bg-black p-[6px] shadow-[0_40px_90px_-30px_rgb(31 32 35 / 0.9),inset_0_1px_0_rgb(255 255 255 / 0.15)]">
                <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: "1804 / 1080" }}>
                  <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" src={video} autoPlay muted={muted} loop playsInline preload="auto" />
                  <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgb(31 32 35 / 0.45))]" />
                  <button
                    onClick={() => setMuted((m) => !m)}
                    className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white/90 backdrop-blur transition hover:scale-110 hover:bg-black/65"
                    aria-label={muted ? "Unmute video" : "Mute video"}
                  >
                    {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                </div>
              </div>
              {/* glare that follows the tilt */}
              <motion.div className="pointer-events-none absolute inset-0 rounded-3xl mix-blend-screen" style={{ background: glare }} />
            </motion.div>

            {images.slice(0, SLOTS.length).map((src, i) => (
              <Floater key={src} src={src} slot={SLOTS[i]} index={i} />
            ))}
          </motion.div>
        </div>

        <div className="relative z-30 hidden max-w-xl lg:block">
          <motion.h2 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }} className="font-display text-[30px] font-extrabold leading-[1.06] sm:text-[38px]">
            Real IELTS interface.
            <br />
            <span className="bg-gradient-to-r from-[#ed1515] to-[#ed1515] bg-clip-text text-transparent">Real progress.</span>
          </motion.h2>
          <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08, delayChildren: 0.7 } } }} className="mt-5 flex flex-wrap gap-2">
            {[
              ["60+", "real tests"],
              ["3", "skills · L R W"],
              ["1,000", "points = free IELTS seat"],
            ].map(([n, l]) => (
              <motion.div key={l} variants={{ hidden: { opacity: 0, y: 10, scale: 0.95 }, show: { opacity: 1, y: 0, scale: 1 } }} className="flex items-baseline gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2.5 backdrop-blur">
                <span className="font-display tabular text-[19px] font-extrabold">{n}</span>
                <span className="text-[12.5px] text-white/60">{l}</span>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </aside>
  );
}

function Floater({ src, slot, index }: { src: string; slot: (typeof SLOTS)[number]; index: number }) {
  return (
    <motion.div
      className="pointer-events-none absolute"
      style={{ ...slot.style, transform: `translateZ(${slot.z}px)`, transformStyle: "preserve-3d" }}
      initial={{ opacity: 0, x: slot.from.x, y: slot.from.y, rotate: slot.from.rotate, scale: 0.5 }}
      animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 70, damping: 13, mass: 0.9, delay: 0.35 + index * 0.16 }}
    >
      <motion.div
        animate={{ y: [0, -14, 0], rotate: [slot.rot, slot.rot + 5, slot.rot] }}
        transition={{ duration: slot.dur, repeat: Infinity, ease: "easeInOut", delay: 1.2 + index * 0.3 }}
        style={{ willChange: "transform" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="h-auto w-full drop-shadow-[0_28px_30px_rgb(31 32 35 / 0.55)]" draggable={false} />
      </motion.div>
    </motion.div>
  );
}
