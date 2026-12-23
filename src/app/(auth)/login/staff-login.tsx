"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { useActionState, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Fingerprint, GraduationCap, Loader2, LockKeyhole, PenTool, ShieldCheck, UserRound } from "lucide-react";
import { signIn, type AuthState } from "../actions";
import { useAuthSubmit } from "./use-auth-submit";
import { useFinishSignIn } from "@/components/tab-lock";

export type Portal = "admin" | "teacher" | "studio";

/*
 * One look per portal, all from the Founders palette (see DESIGN-SYSTEM.md):
 *   Admin   — ink with Founders red
 *   Teacher — light paper with deep red
 *   Creator — ink-soft with blush
 */
export const PORTAL = {
  admin: {
    name: "Admin Console",
    role: "Administrator",
    tagline: "Students, tests, mocks and operations — one command centre.",
    bg: "#1f2023", panel: "#2a2b30", fg: "#ffffff", accent: "#ed1515", onAccent: "#ffffff",
    glow: "rgb(237 21 21 / 0.28)", line: "rgb(255 255 255 / 0.10)", field: "rgb(0 0 0 / 0.25)", dark: true,
    Icon: ShieldCheck,
  },
  teacher: {
    name: "Teacher Portal",
    role: "Teacher",
    tagline: "Your students, their plans, writing reviews and exam mocks.",
    bg: "#f7f6f4", panel: "#ffffff", fg: "#1f2023", accent: "#c70f0f", onAccent: "#ffffff",
    glow: "rgb(237 21 21 / 0.14)", line: "#e2dfdb", field: "#f7f6f4", dark: false,
    Icon: GraduationCap,
  },
  studio: {
    name: "Creator Studio",
    role: "Content creator",
    tagline: "Build tests, vocabulary and library content — no code needed.",
    bg: "#3a3b40", panel: "#1f2023", fg: "#ffffff", accent: "#f6dcd6", onAccent: "#1f2023",
    glow: "rgb(246 220 214 / 0.20)", line: "rgb(255 255 255 / 0.12)", field: "rgb(255 255 255 / 0.06)", dark: true,
    Icon: PenTool,
  },
} as const;

export const themeVars = (p: (typeof PORTAL)[Portal]) =>
  ({
    "--fg": p.fg,
    "--fg-2": p.dark ? "rgb(255 255 255 / 0.62)" : "#3a3b40",
    "--fg-3": p.dark ? "rgb(255 255 255 / 0.42)" : "#6b6a70",
    "--ln": p.line,
    "--fld": p.field,
    "--acc": p.accent,
    "--on-acc": p.onAccent,
    "--glow": p.glow,
    background: p.bg,
    color: p.fg,
  }) as React.CSSProperties;

export function StaffLogin({ portal, showBack, studentHref = "/login" }: { portal: Portal; showBack: boolean; studentHref?: string }) {
  const p = PORTAL[portal];
  const [noJsState, action] = useActionState<AuthState, FormData>(signIn, undefined); // only used when JavaScript is off
  // submitted from onSubmit, not <form action>: React 19 resets a form after an action, wiping what was typed
  const submit = useAuthSubmit(signIn);
  const state = submit.state ?? noJsState;
  const pending = submit.pending;
  const [show, setShow] = useState(false);
  useFinishSignIn(state);

  return (
    <main className="relative min-h-svh overflow-hidden" style={themeVars(p)}>
      <div className="pointer-events-none absolute -left-40 -top-40 h-[640px] w-[640px] rounded-full" style={{ background: "radial-gradient(circle, var(--glow), transparent 65%)" }} />
      <div className="pointer-events-none absolute inset-0 hidden opacity-[0.06] [background-image:linear-gradient(var(--fg-3)_1px,transparent_1px),linear-gradient(90deg,var(--fg-3)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(70%_70%_at_30%_40%,#1f2023,transparent)] lg:block" />

      <div className="relative mx-auto grid min-h-svh max-w-[1180px] items-center gap-10 px-5 py-8 lg:grid-cols-[1.05fr_minmax(380px,440px)] lg:gap-16 lg:px-10">
        {/* left: who this portal is for + a sealed preview (no data before sign-in) */}
        <section className="order-2 hidden lg:order-1 lg:block">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--ln)] px-3 py-1 text-[12px] font-semibold" style={{ color: p.dark ? p.accent : "#c70f0f", background: p.dark ? "rgb(255 255 255 / 0.05)" : "#ffffff" }}>
              <p.Icon size={14} /> {p.role} access
            </div>
            <h2 className="mt-5 max-w-md font-display text-[40px] font-extrabold leading-[1.05]">{p.name}</h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[var(--fg-2)]">{p.tagline}</p>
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
            <Link href="/staff" className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--fg-3)] transition hover:text-[var(--fg)]">
              <ArrowLeft size={15} /> Choose a different role
            </Link>
          ) : null}

          <div className="rounded-3xl border border-[var(--ln)] p-6 sm:p-7" style={{ background: p.panel, boxShadow: p.dark ? "0 40px 90px -40px rgb(0 0 0 / 0.8)" : "0 1px 2px rgb(31 32 35 / 0.05), 0 24px 60px -30px rgb(31 32 35 / 0.25)" }}>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: p.accent, color: p.onAccent }}>
                <p.Icon size={20} />
              </span>
              <div className="leading-tight">
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--fg-3)]">Founders CDI</div>
                <div className="font-display text-[20px] font-extrabold">{p.name}</div>
              </div>
              <Image src={p.dark ? "/brand/mark-white.png" : "/brand/mark-red.png"} alt="" width={22} height={24} className="ml-auto opacity-50" />
            </div>

            <form action={action} onSubmit={(e) => (e.preventDefault(), submit.run(new FormData(e.currentTarget)))} className="mt-7">
              <input type="hidden" name="mode" value="id" />
              <input type="hidden" name="portal" value={portal} />
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-semibold text-[var(--fg-2)]">Login</span>
                <span className="relative block">
                  <UserRound size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-3)]" />
                  <input
                    name="identifier"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    autoFocus
                    className="h-12 w-full rounded-xl border border-[var(--ln)] bg-[var(--fld)] pl-10 pr-3 text-base text-[var(--fg)] outline-none transition focus:border-[var(--acc)] sm:text-[15px]"
                  />
                </span>
              </label>
              <label className="mt-4 block">
                <span className="mb-1.5 block text-[12.5px] font-semibold text-[var(--fg-2)]">Password</span>
                <span className="relative block">
                  <LockKeyhole size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-3)]" />
                  <input
                    name="password"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    className="h-12 w-full rounded-xl border border-[var(--ln)] bg-[var(--fld)] pl-10 pr-11 text-base text-[var(--fg)] outline-none transition focus:border-[var(--acc)] sm:text-[15px]"
                  />
                  <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[var(--fg-3)] transition hover:text-[var(--fg)]" aria-label={show ? "Hide password" : "Show password"}>
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>
              {state?.error ? (
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role="alert" className="mt-4 rounded-xl px-3 py-2 text-[13px] leading-snug" style={{ background: p.dark ? "rgb(237 21 21 / 0.16)" : "#ffffff", color: p.dark ? "#ffffff" : "#c70f0f", border: "1px solid rgb(237 21 21 / 0.35)" }}>
                  {state.error}
                </motion.p>
              ) : null}
              <button
                disabled={pending}
                className="relative mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-bold transition hover:opacity-90 active:scale-[0.98] disabled:opacity-70"
                style={{ background: p.accent, color: p.onAccent }}
              >
                {pending || state?.ok ? <Loader2 size={18} className="animate-spin" /> : null}
                Sign in
              </button>
            </form>
          </div>
          <p className="mt-5 text-center text-[12px] text-[var(--fg-3)]">
            Staff access only · Every sign-in is recorded ·{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-[var(--fg)]">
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setTick((n) => n + 1), 260);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[var(--ln)] bg-[var(--fld)] p-5">
      <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--fg-3)]">
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.accent }} /> Encrypted workspace
        </span>
        <span className="font-mono">AES-256 · sealed</span>
      </div>

      <div className="relative mt-4 space-y-2.5 font-mono text-[12.5px] leading-none tracking-[0.12em]">
        {ROWS.map((len, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: i % 2 ? "var(--ln)" : p.accent, opacity: i % 2 ? 1 : 0.7 }} />
            <span className="truncate text-[var(--fg-3)] opacity-70">{cipher(len, tick * 7 + i * 31)}</span>
          </div>
        ))}
        {/* scanner */}
        {/* full-size track moved with translateY (percent of the card height), so the sweep never triggers layout */}
        <motion.div
          className="pointer-events-none absolute inset-0"
          animate={{ y: ["-20%", "100%"] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", repeatType: "reverse" }}
        >
          <div className="h-10" style={{ background: "linear-gradient(180deg, transparent, var(--glow), transparent)" }} />
        </motion.div>
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[var(--ln)] p-3.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: p.accent, color: p.onAccent }}>
          <Fingerprint size={20} />
        </span>
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold">Unlocks after staff sign-in</div>
          <div className="text-[12px] text-[var(--fg-3)]">Nothing here is visible before you sign in.</div>
        </div>
      </div>

      <a href={studentHref} className="group mt-3 flex items-center justify-between rounded-xl px-1 py-1.5 text-[12.5px] text-[var(--fg-3)] transition hover:text-[var(--fg)]">
        <span>Are you a student? This page isn’t for you.</span>
        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: p.dark ? p.accent : "#c70f0f" }}>
          Student sign-in <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
        </span>
      </a>
    </div>
  );
}
