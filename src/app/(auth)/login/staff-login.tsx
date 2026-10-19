"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { useActionState, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Fingerprint, GraduationCap, Loader2, LockKeyhole, PenTool, ShieldCheck, UserRound } from "lucide-react";
import { signIn, type AuthState } from "../actions";
import { useFinishSignIn } from "@/components/tab-lock";

export type Portal = "admin" | "teacher" | "studio";

export const PORTAL = {
  admin: {
    name: "Admin Console",
    role: "Administrator",
    tagline: "Students, tests, mocks and operations — one command centre.",
    bg: "#1f2023",
    panel: "#1f2023",
    accent: "#ed1515",
    ink: "#ffffff",
    glow: "rgb(237 21 21 / 0.30)",
    Icon: ShieldCheck,
  },
  teacher: {
    name: "Teacher Portal",
    role: "Teacher",
    tagline: "Your students, their plans, writing reviews and exam mocks.",
    bg: "#1f2023",
    panel: "#1f2023",
    accent: "#3a3b40",
    ink: "#1f2023",
    glow: "rgb(58 59 64 / 0.28)",
    Icon: GraduationCap,
  },
  studio: {
    name: "Creator Studio",
    role: "Content creator",
    tagline: "Build tests, vocabulary and library content — no code needed.",
    bg: "#1f2023",
    panel: "#1f2023",
    accent: "#3a3b40",
    ink: "#1f2023",
    glow: "rgb(58 59 64 / 0.30)",
    Icon: PenTool,
  },
} as const;

export function StaffLogin({ portal, showBack, studentHref = "/login" }: { portal: Portal; showBack: boolean; studentHref?: string }) {
  const p = PORTAL[portal];
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, undefined);
  const [show, setShow] = useState(false);
  useFinishSignIn(state);

  return (
    <main className="relative min-h-dvh overflow-hidden text-white" style={{ background: p.bg }}>
      <div className="pointer-events-none absolute -left-40 -top-40 h-[640px] w-[640px] rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${p.glow}, transparent 65%)` }} />
      <div className="pointer-events-none absolute inset-0 opacity-[0.045] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(70%_70%_at_30%_40%,#1f2023,transparent)]" />

      <div className="relative mx-auto grid min-h-dvh max-w-[1180px] items-center gap-10 px-5 py-8 lg:grid-cols-[1.05fr_minmax(380px,440px)] lg:gap-16 lg:px-10">
        {/* left: who this portal is for + a sealed preview (no data before sign-in) */}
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
            <Vault portal={portal} studentHref={studentHref} />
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

          <div className="rounded-3xl border border-white/10 p-7 shadow-[0_40px_90px_-40px_rgb(31 32 35 / 0.9)]" style={{ background: p.panel }}>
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
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role="alert" className="mt-4 rounded-xl bg-[#ed1515]/15 px-3 py-2 text-[13px] leading-snug text-[#ed1515]">
                  {state.error}
                </motion.p>
              ) : null}
              <button
                disabled={pending}
                className="group relative mt-6 flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-[15px] font-bold transition hover:brightness-110 active:scale-[0.99] disabled:opacity-70"
                style={{ background: p.accent, color: p.ink }}
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                {pending || state?.ok ? <Loader2 size={18} className="animate-spin" /> : null}
                Sign in
              </button>
            </form>
          </div>
          <p className="mt-5 text-center text-[12px] text-white/35">
            Staff access only · Every sign-in is recorded ·{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-white/70">
              Privacy
            </Link>
          </p>
        </motion.section>
      </div>
    </main>
  );
}

/* ---------- the sealed panel ----------
 * Students can land here by mistake, so nothing real is shown before sign-in:
 * the workspace is drawn as ciphertext that keeps re-encrypting, with a scanner sweeping over it.
 */

const GLYPHS = "ABCDEF0123456789#$%&*+=<>/\\|{}[]";
const ROWS = [34, 26, 30, 18, 28, 22];

function cipher(len: number, seed: number) {
  let out = "";
  let x = seed * 9301 + 49297;
  for (let i = 0; i < len; i++) {
    x = (x * 9301 + 49297) % 233280;
    out += GLYPHS[x % GLYPHS.length];
  }
  return out;
}

function Vault({ portal, studentHref }: { portal: Portal; studentHref: string }) {
  const p = PORTAL[portal];
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 140);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-black/25 p-5">
      <div className="flex items-center justify-between text-[11.5px] font-medium text-white/45">
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: p.accent }} /> Encrypted workspace
        </span>
        <span className="font-mono">AES-256 · sealed</span>
      </div>

      <div className="relative mt-4 space-y-2.5 font-mono text-[12.5px] leading-none tracking-[0.12em]">
        {ROWS.map((len, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: i % 2 ? "rgb(255 255 255 / 0.18)" : p.accent, opacity: i % 2 ? 1 : 0.6 }} />
            <span className="truncate text-white/30 blur-[0.4px]">{cipher(len, tick * 7 + i * 31)}</span>
          </div>
        ))}
        {/* scanner */}
        <motion.div
          className="pointer-events-none absolute inset-x-0 h-10"
          style={{ background: `linear-gradient(180deg, transparent, ${p.glow}, transparent)` }}
          animate={{ top: ["-20%", "100%"] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", repeatType: "reverse" }}
        />
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
        <motion.span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
          style={{ background: p.accent, color: p.ink }}
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <Fingerprint size={20} />
        </motion.span>
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold">Unlocks after staff sign-in</div>
          <div className="text-[12px] text-white/50">Nothing in this workspace is visible before you sign in.</div>
        </div>
      </div>

      <a href={studentHref} className="group mt-3 flex items-center justify-between rounded-xl px-1 py-1.5 text-[12.5px] text-white/50 transition hover:text-white">
        <span>Are you a student? This page isn’t for you.</span>
        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: p.accent }}>
          Student sign-in <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
        </span>
      </a>
    </div>
  );
}
