"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, LockKeyhole, UserRound } from "lucide-react";
import { signIn, type AuthState } from "../actions";

const PORTAL = {
  admin: {
    name: "Admin Console",
    tagline: "Students, tests, mocks and operations — one command centre.",
    bg: "#0d0e10",
    accent: "#ff3b3b",
    glow: "rgba(237,21,21,0.38)",
    glow2: "rgba(255,120,90,0.14)",
    chips: ["Analytics", "Test bank", "Sunday mocks", "Rewards"],
  },
  teacher: {
    name: "Teacher Portal",
    tagline: "Your students, their plans, writing reviews and exam mocks.",
    bg: "#06201d",
    accent: "#2dd4bf",
    glow: "rgba(20,184,166,0.32)",
    glow2: "rgba(237,21,21,0.14)",
    chips: ["My students", "Assignments", "Writing reviews", "Reports"],
  },
  studio: {
    name: "Creator Studio",
    tagline: "Build tests, vocabulary and library content — no code needed.",
    bg: "#120d1d",
    accent: "#a78bfa",
    glow: "rgba(139,92,246,0.34)",
    glow2: "rgba(237,21,21,0.12)",
    chips: ["Test builder", "Bulk import", "Vocabulary", "Library"],
  },
} as const;

export function StaffLogin({ portal, images }: { portal: keyof typeof PORTAL; images: string[] }) {
  const p = PORTAL[portal];
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, undefined);
  const [show, setShow] = useState(false);

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10 text-white" style={{ background: p.bg }}>
      <motion.div
        className="pointer-events-none absolute h-[720px] w-[720px] rounded-full blur-3xl"
        style={{ background: `radial-gradient(circle, ${p.glow}, transparent 65%)` }}
        animate={{ x: ["-30%", "10%", "-30%"], y: ["-20%", "15%", "-20%"] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="pointer-events-none absolute right-0 h-[520px] w-[520px] rounded-full blur-3xl"
        style={{ background: `radial-gradient(circle, ${p.glow2}, transparent 65%)` }}
        animate={{ x: ["20%", "-10%", "20%"], y: ["30%", "-10%", "30%"] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(60%_60%_at_50%_50%,#000,transparent)]" />

      {/* the same 3D objects, quietly in the background */}
      {images.slice(0, 3).map((src, i) => (
        <motion.img
          key={src}
          src={src}
          alt=""
          className="pointer-events-none absolute hidden w-[180px] opacity-25 blur-[0.5px] md:block"
          style={[{ left: "8%", top: "14%" }, { right: "9%", top: "22%" }, { left: "14%", bottom: "10%" }][i]}
          initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
          animate={{ opacity: 0.22, scale: 1, rotate: [0, 6, 0], y: [0, -16, 0] }}
          transition={{ opacity: { delay: 0.3 + i * 0.15, duration: 1 }, scale: { delay: 0.3 + i * 0.15, type: "spring", stiffness: 60 }, rotate: { duration: 9 + i, repeat: Infinity, ease: "easeInOut" }, y: { duration: 7 + i, repeat: Infinity, ease: "easeInOut" } }}
        />
      ))}

      <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 110, damping: 18 }} className="relative w-full max-w-[420px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <motion.div initial={{ rotate: -12, scale: 0.7 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 140, damping: 12, delay: 0.1 }}>
            <Image src="/brand/mark-red.png" alt="Founders" width={46} height={50} priority />
          </motion.div>
          <div className="mt-4 text-[12px] font-bold uppercase tracking-[0.28em]" style={{ color: p.accent }}>
            Founders
          </div>
          <h1 className="mt-1 font-display text-[34px] font-extrabold leading-tight">{p.name}</h1>
          <p className="mt-2 max-w-sm text-[14px] text-white/60">{p.tagline}</p>
        </div>

        <form action={action} className="rounded-[24px] border border-white/10 bg-white/[0.06] p-6 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          <input type="hidden" name="mode" value="id" />
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-white/70">Username</span>
            <span className="relative block">
              <UserRound size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                name="identifier"
                autoComplete="username"
                required
                autoFocus
                className="h-12 w-full rounded-xl border border-white/12 bg-black/30 pl-10 pr-3 text-[15px] text-white outline-none transition placeholder:text-white/30 focus:border-white/40 focus:bg-black/40"
                placeholder={portal === "admin" ? "admin" : portal === "studio" ? "content" : "e.g. madina.rahimova"}
              />
            </span>
          </label>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-white/70">Password</span>
            <span className="relative block">
              <LockKeyhole size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                className="h-12 w-full rounded-xl border border-white/12 bg-black/30 pl-10 pr-11 text-[15px] text-white outline-none transition focus:border-white/40 focus:bg-black/40"
              />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-white/50 hover:bg-white/10" aria-label="Show password">
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
          {state?.error ? (
            <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl bg-[#ff3b3b]/15 px-3 py-2 text-[13px] text-[#ffb3ad]">
              {state.error}
            </motion.p>
          ) : null}
          <button
            disabled={pending}
            className="group relative mt-6 flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-[15px] font-bold text-[#0d0e10] transition active:scale-[0.99] disabled:opacity-70"
            style={{ background: p.accent }}
          >
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            {pending ? <Loader2 size={18} className="animate-spin" /> : null}
            Sign in to {p.name}
          </button>
        </form>

        <motion.div initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.07, delayChildren: 0.4 } } }} className="mt-6 flex flex-wrap justify-center gap-2">
          {p.chips.map((c) => (
            <motion.span key={c} variants={{ h: { opacity: 0, y: 8 }, s: { opacity: 1, y: 0 } }} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[12px] text-white/55">
              {c}
            </motion.span>
          ))}
        </motion.div>
        <p className="mt-6 text-center text-[12px] text-white/35">Staff access only · Founders English School</p>
      </motion.div>
    </main>
  );
}
