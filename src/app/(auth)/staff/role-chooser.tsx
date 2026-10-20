"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PORTAL, themeVars, type Portal } from "../login/staff-login";

const OPTIONS: { portal: Portal; href: string; points: string[] }[] = [
  { portal: "admin", href: "/staff/admin", points: ["Analytics & students", "Staff, rewards, settings", "Sunday mocks & audit log"] },
  { portal: "teacher", href: "/staff/teacher", points: ["My students & plans", "Assignments & exam mocks", "Writing reviews & reports"] },
  { portal: "studio", href: "/staff/creator", points: ["Test builder & bulk import", "Vocabulary & typing texts", "Library content"] },
];

export function RoleChooser() {
  return (
    <main className="relative min-h-svh overflow-hidden bg-[#1f2023] text-white">
      <div className="pointer-events-none absolute left-1/2 top-[-260px] h-[620px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(237_21_21/0.22),transparent)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.04] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(60%_60%_at_50%_30%,#1f2023,transparent)]" />

      <div className="relative mx-auto flex min-h-svh max-w-[1080px] flex-col px-5 py-8 sm:px-8">
        <div className="flex items-center justify-between">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white/55 transition hover:text-white">
            <ArrowLeft size={15} /> Student sign-in
          </Link>
          <Image src="/brand/mark-red.png" alt="Founders" width={28} height={30} />
        </div>

        <div className="flex flex-1 flex-col justify-center py-10">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} className="text-center">
            <div className="text-[12px] font-bold uppercase tracking-[0.28em] text-[#ed1515]">Founders CDI · Staff</div>
            <h1 className="mt-3 font-display text-[34px] font-extrabold leading-tight sm:text-[44px]">Who are you signing in as?</h1>
            <p className="mx-auto mt-3 max-w-md text-[15px] text-white/55">Each role has its own workspace. Choose yours to continue.</p>
          </motion.div>

          <div className="mt-10 grid gap-4 md:grid-cols-3 md:gap-5">
            {OPTIONS.map((o, i) => {
              const p = PORTAL[o.portal];
              return (
                <motion.div
                  key={o.portal}
                  initial={{ opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 120, damping: 18, delay: 0.12 + i * 0.09 }}
                >
                  <Link
                    href={o.href}
                    className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-[var(--ln)] p-6 outline-none transition duration-300 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-white/60"
                    style={themeVars(p)}
                  >
                    <span
                      className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-70 transition-opacity duration-300 group-hover:opacity-100"
                      style={{ background: "radial-gradient(circle, var(--glow), transparent 70%)" }}
                    />
                    <span className="relative grid h-12 w-12 place-items-center rounded-2xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" style={{ background: p.accent, color: p.onAccent }}>
                      <p.Icon size={22} />
                    </span>
                    <span className="relative mt-5 font-display text-[22px] font-extrabold">{p.role}</span>
                    <span className="relative mt-1 text-[13.5px] leading-relaxed text-[var(--fg-2)]">{p.tagline}</span>
                    <ul className="relative mt-5 space-y-1.5 text-[13px] text-[var(--fg-2)]">
                      {o.points.map((t) => (
                        <li key={t} className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.accent }} />
                          {t}
                        </li>
                      ))}
                    </ul>
                    <span className="relative mt-6 inline-flex items-center gap-1.5 pt-1 text-[14px] font-bold" style={{ color: p.dark ? p.accent : "#c70f0f" }}>
                      Continue as {p.role.toLowerCase()}
                      <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>

        <p className="text-center text-[12px] text-white/30">Staff access only · Founders English School</p>
      </div>
    </main>
  );
}
