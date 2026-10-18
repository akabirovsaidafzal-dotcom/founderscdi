"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { useActionState, useState } from "react";
import {
  ArrowLeft,
  BookOpenCheck,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  GripVertical,
  Headphones,
  Loader2,
  LockKeyhole,
  PenTool,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { signIn, type AuthState } from "../actions";

export type Portal = "admin" | "teacher" | "studio";

export const PORTAL = {
  admin: {
    name: "Admin Console",
    role: "Administrator",
    tagline: "Students, tests, mocks and operations — one command centre.",
    bg: "#0b0c0e",
    panel: "#121317",
    accent: "#ff3b3b",
    ink: "#ffffff",
    glow: "rgba(237,21,21,0.30)",
    username: "superadmin",
    Icon: ShieldCheck,
  },
  teacher: {
    name: "Teacher Portal",
    role: "Teacher",
    tagline: "Your students, their plans, writing reviews and exam mocks.",
    bg: "#05211d",
    panel: "#0a2c27",
    accent: "#2dd4bf",
    ink: "#04231f",
    glow: "rgba(20,184,166,0.28)",
    username: "e.g. madina01",
    Icon: GraduationCap,
  },
  studio: {
    name: "Creator Studio",
    role: "Content creator",
    tagline: "Build tests, vocabulary and library content — no code needed.",
    bg: "#120d1f",
    panel: "#1a1330",
    accent: "#a78bfa",
    ink: "#160f2a",
    glow: "rgba(139,92,246,0.30)",
    username: "creator01",
    Icon: PenTool,
  },
} as const;

export function StaffLogin({ portal, showBack }: { portal: Portal; showBack: boolean }) {
  const p = PORTAL[portal];
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, undefined);
  const [show, setShow] = useState(false);

  return (
    <main className="relative min-h-dvh overflow-hidden text-white" style={{ background: p.bg }}>
      <div className="pointer-events-none absolute -left-40 -top-40 h-[640px] w-[640px] rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${p.glow}, transparent 65%)` }} />
      <div className="pointer-events-none absolute inset-0 opacity-[0.045] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(70%_70%_at_30%_40%,#000,transparent)]" />

      <div className="relative mx-auto grid min-h-dvh max-w-[1180px] items-center gap-10 px-5 py-8 lg:grid-cols-[1.05fr_minmax(380px,440px)] lg:gap-16 lg:px-10">
        {/* left: who this portal is for + a role-specific preview */}
        <section className="order-2 hidden lg:order-1 lg:block">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[12px] font-semibold" style={{ color: p.accent }}>
              <p.Icon size={14} /> {p.role} access
            </div>
            <h2 className="mt-5 max-w-md font-display text-[40px] font-extrabold leading-[1.05]">{p.name}</h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/60">{p.tagline}</p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 28, rotateX: 10 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ type: "spring", stiffness: 90, damping: 18, delay: 0.15 }}
            className="mt-10 max-w-[520px] [perspective:1200px]"
          >
            {portal === "admin" ? <AdminPreview /> : portal === "teacher" ? <TeacherPreview /> : <StudioPreview />}
          </motion.div>
        </section>

        {/* right: the form */}
        <motion.section
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
          className="order-1 mx-auto w-full max-w-[440px] lg:order-2"
        >
          {showBack ? (
            <Link href="/staff" className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-white/55 transition hover:text-white">
              <ArrowLeft size={15} /> Choose a different role
            </Link>
          ) : null}

          <div className="rounded-[26px] border border-white/10 p-7 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.9)]" style={{ background: p.panel }}>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: p.accent, color: p.ink }}>
                <p.Icon size={20} />
              </span>
              <div className="leading-tight">
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/45">Founders CDI</div>
                <div className="font-display text-[20px] font-extrabold">{p.name}</div>
              </div>
              <Image src="/brand/mark-white.png" alt="" width={22} height={24} className="ml-auto opacity-40" />
            </div>

            <form action={action} className="mt-7">
              <input type="hidden" name="mode" value="id" />
              <input type="hidden" name="portal" value={portal} />
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-semibold text-white/70">Login</span>
                <span className="relative block">
                  <UserRound size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
                  <input
                    name="identifier"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    autoFocus
                    className="h-12 w-full rounded-xl border border-white/10 bg-black/25 pl-10 pr-3 text-[15px] text-white outline-none transition placeholder:text-white/30 focus:border-white/35 focus:bg-black/35"
                    placeholder={p.username}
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
                    className="h-12 w-full rounded-xl border border-white/10 bg-black/25 pl-10 pr-11 text-[15px] text-white outline-none transition focus:border-white/35 focus:bg-black/35"
                  />
                  <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white" aria-label={show ? "Hide password" : "Show password"}>
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>
              {state?.error ? (
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role="alert" className="mt-4 rounded-xl bg-[#ff3b3b]/15 px-3 py-2 text-[13px] leading-snug text-[#ffb3ad]">
                  {state.error}
                </motion.p>
              ) : null}
              <button
                disabled={pending}
                className="group relative mt-6 flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-[15px] font-bold transition hover:brightness-110 active:scale-[0.99] disabled:opacity-70"
                style={{ background: p.accent, color: p.ink }}
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                {pending ? <Loader2 size={18} className="animate-spin" /> : null}
                Sign in
              </button>
            </form>
          </div>
          <p className="mt-5 text-center text-[12px] text-white/35">Staff access only · Forgot your password? Ask the Founders admin.</p>
        </motion.section>
      </div>
    </main>
  );
}

/* ---------- role-specific previews (decorative) ---------- */

const card = "relative rounded-[22px] border border-white/10 bg-white/[0.04] p-5 backdrop-blur";

function AdminPreview() {
  const rows = [
    ["Active students", "1,284", 86],
    ["Tests taken this week", "3,917", 72],
    ["Sunday mock seats", "46 / 60", 77],
  ] as const;
  return (
    <div className={card}>
      <div className="flex items-center justify-between text-[12px] text-white/50">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#34d399]" /> All systems normal
        </span>
        <span className="font-mono">audit log · live</span>
      </div>
      <div className="mt-4 space-y-4">
        {rows.map(([label, value, pct], i) => (
          <div key={label}>
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-white/65">{label}</span>
              <span className="font-display tabular text-[18px] font-extrabold">{value}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <motion.div className="h-full rounded-full bg-[#ff3b3b]" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ delay: 0.5 + i * 0.12, duration: 1, ease: [0.22, 1, 0.36, 1] }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 space-y-1.5 rounded-xl bg-black/30 p-3 font-mono text-[11.5px] text-white/50">
        {["test.publish  Reading Test 12 · v3", "mock.allocate  seat 46 → FC10231", "points.award  +40 → FC10187"].map((l, i) => (
          <motion.div key={l} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 + i * 0.15 }}>
            <span className="text-[#ff7b72]">›</span> {l}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function TeacherPreview() {
  const students = [
    ["Aziza K.", "6.5", "Writing reviewed", true],
    ["Jasur T.", "7.0", "Mock on Sunday", false],
    ["Malika R.", "6.0", "Needs Task 2 feedback", false],
  ] as const;
  return (
    <div className={card}>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-white/80">Today · my students</span>
        <span className="rounded-full bg-[#2dd4bf]/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#5eead4]">3 to review</span>
      </div>
      <div className="mt-4 space-y-2.5">
        {students.map(([name, band, note, done], i) => (
          <motion.div
            key={name}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 + i * 0.12 }}
            className="flex items-center gap-3 rounded-xl bg-black/20 px-3 py-2.5"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#2dd4bf]/20 text-[12px] font-bold text-[#5eead4]">{name[0]}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold">{name}</span>
              <span className="block truncate text-[12px] text-white/50">{note}</span>
            </span>
            <span className="font-display tabular text-[17px] font-extrabold">{band}</span>
            {done ? <Check size={16} className="text-[#5eead4]" /> : <span className="h-4 w-4 rounded-full border border-white/25" />}
          </motion.div>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-2 text-[12px] text-white/45">
        <BookOpenCheck size={14} /> Plans, assignments and writing feedback in one place
      </div>
    </div>
  );
}

function StudioPreview() {
  const blocks = [
    { icon: BookOpenCheck, label: "Passage 1 · The Lost City", meta: "13 questions" },
    { icon: Headphones, label: "Part 2 · Audio + map labelling", meta: "10 questions" },
    { icon: Sparkles, label: "Vocabulary · Unit 7 Environment", meta: "24 words" },
  ];
  return (
    <div className={card}>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-white/80">Test builder</span>
        <span className="inline-flex items-center gap-1.5 text-[11.5px] text-white/50">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a78bfa]" /> Autosaved · draft v4
        </span>
      </div>
      <div className="mt-4 space-y-2.5">
        {blocks.map((b, i) => (
          <motion.div
            key={b.label}
            initial={{ opacity: 0, x: i % 2 ? 24 : -24, rotate: i % 2 ? 2 : -2 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.45 + i * 0.13 }}
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5"
          >
            <GripVertical size={15} className="text-white/30" />
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#a78bfa]/20 text-[#c4b5fd]">
              <b.icon size={15} />
            </span>
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{b.label}</span>
            <span className="text-[12px] text-white/45">{b.meta}</span>
          </motion.div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between rounded-xl bg-[#a78bfa]/10 px-3 py-2 text-[12px]">
        <span className="text-[#c4b5fd]">✓ Validation passed — ready to publish</span>
        <span className="rounded-lg bg-[#a78bfa] px-2.5 py-1 font-bold text-[#160f2a]">Publish</span>
      </div>
    </div>
  );
}
