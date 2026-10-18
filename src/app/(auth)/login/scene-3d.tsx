"use client";

import Image from "next/image";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

/*
 * Login visual: the existing Founders login video, with a light 3D stage on top —
 * headphones (Listening), an open book (Reading) and a pen (Writing) floating at
 * different depths and tilting with the pointer. Pure CSS/SVG, no WebGL: fast to load.
 */
export function Scene3D({ video }: { video: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [8, -8]), { stiffness: 80, damping: 18 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-10, 10]), { stiffness: 80, damping: 18 });
  const [videoOk, setVideoOk] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
      my.set(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [mx, my]);

  return (
    <aside ref={ref} className="relative hidden overflow-hidden bg-[#160607] lg:block">
      {videoOk ? (
        <video
          className="absolute inset-0 h-full w-full object-cover opacity-55"
          src={video}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onError={() => setVideoOk(false)}
        />
      ) : null}
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_10%,rgba(237,21,21,0.55),transparent_55%),linear-gradient(180deg,rgba(22,6,7,0.2),rgba(22,6,7,0.92))]" />
      <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]" />

      <div className="relative z-10 flex h-full flex-col justify-between p-10 xl:p-14">
        <div className="flex items-center gap-3">
          <Image src="/brand/mark-white.png" alt="" width={34} height={37} priority />
          <div className="leading-tight text-white">
            <div className="font-display text-[15px] font-extrabold tracking-wide">FOUNDERS CDI</div>
            <div className="text-[11.5px] text-white/60">Computer-delivered IELTS platform</div>
          </div>
        </div>

        <motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 1100 }} className="relative mx-auto aspect-square w-full max-w-[520px] [transform-style:preserve-3d]">
          <Headphones />
          <Book />
          <Pen />
          <Chip className="left-[4%] top-[58%]" z={120} delay={0.6}>
            <span className="font-display tabular text-[22px] font-extrabold">59:42</span>
            <span className="text-[11px] text-white/70">time left</span>
          </Chip>
          <Chip className="right-[2%] top-[8%]" z={150} delay={0.9}>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#12805c] text-[13px]">✓</span>
            <span>
              <span className="block text-[11px] text-white/70">Reading</span>
              <span className="font-display text-[17px] font-extrabold">Band 7.5</span>
            </span>
          </Chip>
        </motion.div>

        <div className="max-w-md text-white">
          <h2 className="font-display text-[34px] font-extrabold leading-[1.08]">
            Real IELTS interface.
            <br />
            <span className="text-[#ff8a85]">Real progress.</span>
          </h2>
          <p className="mt-3 text-[14.5px] leading-relaxed text-white/70">
            Practise Listening, Reading and Writing exactly as on test day, see every mistake explained, and follow a plan built around you.
          </p>
        </div>
      </div>
    </aside>
  );
}

function Float({ children, className, z, delay = 0, dur = 6 }: { children: React.ReactNode; className: string; z: number; delay?: number; dur?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay, duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
      className={`absolute ${className}`}
      style={{ transform: `translateZ(${z}px)`, transformStyle: "preserve-3d" }}
    >
      <div style={{ animation: `float-y ${dur}s ease-in-out ${delay}s infinite` }}>{children}</div>
    </motion.div>
  );
}

function Chip({ children, className, z, delay }: { children: React.ReactNode; className: string; z: number; delay: number }) {
  return (
    <Float className={className} z={z} delay={delay} dur={7}>
      <div className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.7)] backdrop-blur-md">
        {children}
      </div>
    </Float>
  );
}

function Headphones() {
  return (
    <Float className="left-[6%] top-[6%] w-[42%]" z={90} delay={0.15}>
      <svg viewBox="0 0 220 200" className="w-full drop-shadow-[0_30px_40px_rgba(0,0,0,0.55)]">
        <defs>
          <linearGradient id="hb" x1="0" x2="1">
            <stop offset="0" stopColor="#ff6b63" />
            <stop offset="1" stopColor="#b80d0d" />
          </linearGradient>
          <linearGradient id="cup" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a3b40" />
            <stop offset="1" stopColor="#111214" />
          </linearGradient>
        </defs>
        <path d="M40 120 C40 40, 180 40, 180 120" fill="none" stroke="url(#hb)" strokeWidth="16" strokeLinecap="round" />
        <path d="M48 118 C50 58, 170 58, 172 118" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" strokeLinecap="round" />
        <rect x="18" y="104" width="46" height="74" rx="20" fill="url(#cup)" />
        <rect x="156" y="104" width="46" height="74" rx="20" fill="url(#cup)" />
        <rect x="26" y="114" width="10" height="54" rx="5" fill="#ed1515" />
        <rect x="184" y="114" width="10" height="54" rx="5" fill="#ed1515" />
        {[0, 1, 2].map((i) => (
          <circle key={i} cx="110" cy="140" r={18 + i * 16} fill="none" stroke="#fff" strokeOpacity={0.35 - i * 0.1} strokeWidth="2">
            <animate attributeName="r" values={`${18 + i * 16};${30 + i * 16};${18 + i * 16}`} dur="2.6s" begin={`${i * 0.3}s`} repeatCount="indefinite" />
            <animate attributeName="stroke-opacity" values={`${0.4 - i * 0.1};0;${0.4 - i * 0.1}`} dur="2.6s" begin={`${i * 0.3}s`} repeatCount="indefinite" />
          </circle>
        ))}
      </svg>
      <Label>Listening</Label>
    </Float>
  );
}

function Book() {
  const lines = Array.from({ length: 9 });
  return (
    <Float className="right-[4%] top-[34%] w-[50%]" z={60} delay={0.35} dur={7.5}>
      <div className="relative mx-auto h-[150px] w-[230px] [perspective:600px]">
        <div className="absolute inset-0 [transform-style:preserve-3d] [transform:rotateX(52deg)_rotateZ(-14deg)]">
          <div className="absolute left-0 top-0 h-full w-1/2 origin-right rounded-l-md bg-[#fbf8f3] p-3 shadow-[0_30px_40px_-10px_rgba(0,0,0,0.6)] [transform:rotateY(14deg)]">
            {lines.map((_, i) => (
              <div key={i} className="mb-2 h-[3px] rounded bg-[#d9d2c7]" style={{ width: `${70 + ((i * 37) % 30)}%` }} />
            ))}
          </div>
          <div className="absolute right-0 top-0 h-full w-1/2 origin-left rounded-r-md bg-white p-3 shadow-[0_30px_40px_-10px_rgba(0,0,0,0.6)] [transform:rotateY(-14deg)]">
            {lines.map((_, i) => (
              <div key={i} className="mb-2 h-[3px] rounded" style={{ width: `${60 + ((i * 23) % 38)}%`, background: i === 3 ? "#ffe58a" : "#d9d2c7", height: i === 3 ? 6 : 3 }} />
            ))}
          </div>
          <div className="absolute left-1/2 top-0 h-full w-[3px] -translate-x-1/2 bg-[#c9c0b2]" />
        </div>
      </div>
      <Label>Reading</Label>
    </Float>
  );
}

function Pen() {
  return (
    <Float className="bottom-[4%] left-[30%] w-[46%]" z={130} delay={0.55} dur={6.5}>
      <svg viewBox="0 0 260 140" className="w-full drop-shadow-[0_30px_30px_rgba(0,0,0,0.5)]">
        <defs>
          <linearGradient id="pen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a3b40" />
            <stop offset=".5" stopColor="#1f2023" />
            <stop offset="1" stopColor="#0b0b0c" />
          </linearGradient>
        </defs>
        <path d="M20 120 C 60 90, 80 130, 120 100 S 180 110, 200 92" fill="none" stroke="#ff8a85" strokeWidth="3" strokeLinecap="round" strokeDasharray="260" strokeDashoffset="260">
          <animate attributeName="stroke-dashoffset" values="260;0;0;260" keyTimes="0;0.45;0.8;1" dur="5s" repeatCount="indefinite" />
        </path>
        <g transform="rotate(-28 150 60)">
          <rect x="70" y="48" width="150" height="22" rx="11" fill="url(#pen)" />
          <rect x="70" y="48" width="150" height="5" rx="2.5" fill="#fff" opacity=".18" />
          <rect x="196" y="46" width="10" height="26" rx="3" fill="#ed1515" />
          <path d="M70 48 L40 59 L70 70 Z" fill="#e8e2d8" />
          <path d="M48 56 L40 59 L48 62 Z" fill="#1f2023" />
        </g>
      </svg>
      <Label>Writing</Label>
    </Float>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mt-1 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">{children}</div>;
}
