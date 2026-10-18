"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Eye, EyeOff, Loader2, Phone, ShieldCheck, UserRound } from "lucide-react";
import { register, signIn, type AuthState } from "../actions";
import { cx, inputClass } from "@/components/ui";
import { useFinishSignIn } from "@/components/tab-lock";

type Teacher = { id: string; name: string };

export function AuthPanel({ teachers, initialTab }: { teachers: Teacher[]; initialTab: "signin" | "register" }) {
  const [tab, setTab] = useState<"signin" | "register">(initialTab);
  return (
    <div className="w-full max-w-[440px]">
      <div className="mb-8 flex flex-col items-center text-center lg:items-start lg:text-left">
        <Image src="/brand/logo-red.png" alt="Founders English School" width={150} height={100} priority className="h-auto w-[132px]" />
        <h1 className="mt-6 font-display text-[28px] font-extrabold leading-tight">{tab === "signin" ? "Welcome back" : "Create your account"}</h1>
        <p className="mt-1 text-[14px] text-muted">{tab === "signin" ? "Sign in to continue your IELTS preparation." : "It takes less than a minute."}</p>
      </div>

      <div className="relative mb-6 grid grid-cols-2 rounded-2xl border border-line bg-card p-1">
        {(["signin", "register"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cx("relative z-10 h-10 rounded-xl text-[14px] font-semibold transition-colors", tab === t ? "text-white" : "text-muted hover:text-ink")}
          >
            {tab === t ? <motion.span layoutId="auth-tab" className="absolute inset-0 -z-10 rounded-xl bg-ink" transition={{ type: "spring", stiffness: 420, damping: 34 }} /> : null}
            {t === "signin" ? "Sign in" : "New student"}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}>
          {tab === "signin" ? <SignInForm teachers={teachers} /> : <RegisterForm teachers={teachers} />}
        </motion.div>
      </AnimatePresence>

      <Link
        href="/staff"
        className="group mt-7 flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 transition hover:border-ink/25 hover:shadow-card"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink text-white">
          <BriefcaseBusiness size={16} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold">Staff sign-in</span>
          <span className="block text-[12px] text-muted">Admin, teachers and content creators</span>
        </span>
        <ArrowRight size={16} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
      </Link>

      <p className="mt-6 text-center text-[12.5px] text-muted lg:text-left">
        <a className="font-semibold text-ink hover:text-red" href="/privacy">
          Privacy Policy
        </a>{" "}
        · Need help? Call <a className="font-semibold text-ink hover:text-red" href="tel:+998712050333">+998 71 205 03 33</a> or{" "}
        <a className="font-semibold text-ink hover:text-red" href="tel:+998712055333">+998 71 205 53 33</a>
      </p>
    </div>
  );
}

function SignInForm({ teachers }: { teachers: Teacher[] }) {
  const [mode, setMode] = useState<"founders" | "id">("founders");
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, undefined);
  useFinishSignIn(state);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      <div className="flex gap-2 text-[12.5px]">
        <Pill active={mode === "founders"} onClick={() => setMode("founders")}>
          Founders student
        </Pill>
        <Pill active={mode === "id"} onClick={() => setMode("id")}>
          Student ID / phone
        </Pill>
      </div>

      {mode === "founders" ? (
        <>
          <Labeled label="Full name" error={state?.field === "fullName" ? state.error : undefined}>
            <IconInput icon={<UserRound size={16} />} name="fullName" autoComplete="name" placeholder="e.g. Aziza Karimova" required />
          </Labeled>
          <Labeled label="Your teacher" hint={state?.ambiguous ? undefined : "Helps us find you if names match."} error={state?.field === "teacherId" ? state.error : undefined}>
            <TeacherSelect teachers={teachers} />
          </Labeled>
        </>
      ) : (
        <Labeled label="Student ID or phone" error={state?.field === "identifier" ? state.error : undefined}>
          <IconInput icon={<UserRound size={16} />} name="identifier" autoComplete="username" placeholder="FC10023 or +998 90 123 45 67" required />
        </Labeled>
      )}

      <Labeled label="Password" error={state?.field === "password" ? state.error : undefined}>
        <PasswordInput name="password" autoComplete="current-password" />
      </Labeled>

      {state?.error && !state.field ? <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{state.error}</p> : null}

      <Submit pending={pending || !!state?.ok}>Sign in</Submit>
    </form>
  );
}

function RegisterForm({ teachers }: { teachers: Teacher[] }) {
  const [founders, setFounders] = useState(true);
  const [state, action, pending] = useActionState<AuthState, FormData>(register, undefined);
  useFinishSignIn(state);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="isFounders" value={founders ? "yes" : "no"} />
      <button
        type="button"
        onClick={() => setFounders((f) => !f)}
        className={cx(
          "flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition",
          founders ? "border-red/40 bg-red-50/60" : "border-line bg-card hover:border-line-2",
        )}
      >
        <span className={cx("grid h-5 w-5 place-items-center rounded-md border-2 transition", founders ? "border-red bg-red text-white" : "border-line-2")}>
          {founders ? <svg width="11" height="11" viewBox="0 0 12 12"><path d="M2 6.5 5 9l5-6" stroke="currentColor" strokeWidth="2" fill="none" /></svg> : null}
        </span>
        <span>
          <span className="block text-[14px] font-semibold">I study at Founders English School</span>
          <span className="block text-[12.5px] text-muted">Your teacher will see your progress and can assign exam mocks.</span>
        </span>
      </button>

      <Labeled label="Full name" error={state?.field === "fullName" ? state.error : undefined}>
        <IconInput icon={<UserRound size={16} />} name="fullName" autoComplete="name" placeholder="First and last name" required />
      </Labeled>

      <AnimatePresence initial={false}>
        {founders ? (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <Labeled label="Your teacher" hint="You can change it later in your profile." error={state?.field === "teacherId" ? state.error : undefined}>
              <TeacherSelect teachers={teachers} required />
            </Labeled>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Labeled label="Phone number" error={state?.field === "phone" ? state.error : undefined}>
        <IconInput icon={<Phone size={16} />} name="phone" type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" required />
      </Labeled>
      <Labeled label="Create a password" error={state?.field === "password" ? state.error : undefined} hint="At least 6 characters.">
        <PasswordInput name="password" autoComplete="new-password" />
      </Labeled>

      <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-muted">
        <input type="checkbox" name="privacy" required className="mt-0.5 h-4 w-4 accent-[#ed1515]" />
        <span>
          I agree to the{" "}
          <a href="/privacy" target="_blank" className="font-semibold text-ink underline underline-offset-2">
            Privacy Policy
          </a>
          .
        </span>
      </label>
      {state?.field === "privacy" ? <p className="text-[12.5px] text-red-600">{state.error}</p> : null}

      {state?.error && !state.field ? <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{state.error}</p> : null}
      <Submit pending={pending || !!state?.ok}>Create account</Submit>
      <p className="flex items-center gap-1.5 text-[12px] text-muted">
        <ShieldCheck size={14} /> You’ll get a personal Student ID right away.
      </p>
    </form>
  );
}

function TeacherSelect({ teachers, required }: { teachers: Teacher[]; required?: boolean }) {
  return (
    <select name="teacherId" required={required} defaultValue="" className={cx(inputClass, "appearance-none")}>
      <option value="">{required ? "Choose your teacher" : "Choose your teacher (optional)"}</option>
      {teachers.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );
}

function Pill({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx("h-8 rounded-full border px-3 font-semibold transition", active ? "border-ink bg-ink text-white" : "border-line bg-card text-muted hover:text-ink")}
    >
      {children}
    </button>
  );
}

function Labeled({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">{label}</span>
      {children}
      {error ? (
        <motion.span initial={{ opacity: 0, y: -2 }} animate={{ opacity: 1, y: 0 }} className="mt-1 block text-[12.5px] text-red-600">
          {error}
        </motion.span>
      ) : hint ? (
        <span className="mt-1 block text-[12px] text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

function IconInput({ icon, ...p }: React.ComponentProps<"input"> & { icon: React.ReactNode }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">{icon}</span>
      <input {...p} className={cx(inputClass, "pl-10")} />
    </div>
  );
}

function PasswordInput(p: React.ComponentProps<"input">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...p} type={show ? "text" : "password"} required className={cx(inputClass, "pr-11")} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-paper-2" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      disabled={pending}
      className="group relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-red text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgb(237_21_21/0.9)] transition hover:bg-red-600 active:scale-[0.99] disabled:opacity-70"
    >
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      {pending ? <Loader2 size={18} className="animate-spin" /> : null}
      {children}
    </button>
  );
}
