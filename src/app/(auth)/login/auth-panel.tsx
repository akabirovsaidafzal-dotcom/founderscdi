"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useActionState, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronDown, Eye, EyeOff, Loader2, Phone, RotateCw, UserRound } from "lucide-react";
import { register, signIn, type AuthState } from "../actions";
import { cx } from "@/components/ui";
import { useFinishSignIn } from "@/components/tab-lock";
import { useAuthSubmit, type SubmitState } from "./use-auth-submit";

type Teacher = { id: string; name: string };
type Tab = "signin" | "register";

/** What the student typed. Lives in AuthPanel so switching tabs or modes never loses it. Never holds a password. */
type Fields = { mode: "founders" | "id"; founders: boolean; fullName: string; identifier: string; teacherId: string; phone: string };
const EMPTY: Fields = { mode: "founders", founders: true, fullName: "", identifier: "", teacherId: "", phone: "" };
const SAVE_KEY = "fcdi_login_form";
type SetField = <K extends keyof Fields>(k: K, v: Fields[K]) => void;

const PHONE_RE = /^\+?[\d\s()-]{9,}$/; // same rule as the server
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

function readSaved(): Partial<Fields> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SAVE_KEY) ?? "null") as Partial<Fields> | null;
    if (!raw || typeof raw !== "object") return {};
    const out: Partial<Fields> = {};
    for (const k of ["fullName", "identifier", "teacherId", "phone"] as const) if (typeof raw[k] === "string") out[k] = raw[k];
    if (raw.mode === "founders" || raw.mode === "id") out.mode = raw.mode;
    if (typeof raw.founders === "boolean") out.founders = raw.founders;
    return out;
  } catch {
    return {};
  }
}
function clearSaved() {
  try {
    sessionStorage.removeItem(SAVE_KEY);
  } catch {}
}

/* 48px tall, 16px text (no iOS zoom), brand-red focus ring. No text-transform anywhere. */
const fieldClass =
  "h-12 w-full rounded-xl border border-input bg-card px-3.5 text-base text-ink shadow-xs placeholder:text-mute transition-[border-color,box-shadow] duration-150 focus:border-red focus:outline-none focus:ring-[3px] focus:ring-red/30 aria-[invalid=true]:border-red-600";

export function AuthPanel({ teachers, initialTab }: { teachers: Teacher[]; initialTab: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [f, setF] = useState<Fields>(EMPTY);
  const [signinPw, setSigninPw] = useState("");
  const [regPw, setRegPw] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [ready, setReady] = useState(false); // saving starts only after the saved values were restored
  const box = useRef<HTMLDivElement>(null);

  const set: SetField = (k, v) => setF((p) => ({ ...p, [k]: v }));

  // Restore what was typed before Back/reload (never the password), then focus the first field on desktop only.
  useEffect(() => {
    const saved = readSaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is only readable after hydration
    if (Object.keys(saved).length) setF((p) => ({ ...p, ...saved }));
    setReady(true);
    if (window.matchMedia("(pointer: fine)").matches && !document.activeElement?.closest("form")) {
      box.current?.querySelector<HTMLElement>("form input:not([type=hidden]), form select")?.focus();
    }
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(SAVE_KEY, JSON.stringify(f));
    } catch {}
  }, [f, ready]);

  const switchTab = (t: Tab) => {
    setTab(t);
    const u = new URL(window.location.href);
    if (t === "register") u.searchParams.set("tab", "register");
    else u.searchParams.delete("tab");
    window.history.replaceState(window.history.state, "", u);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div ref={box} className="w-full max-w-[440px]">
        <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-[13.5px] font-semibold text-ink-2 transition hover:text-ink">
          <ArrowLeft size={15} aria-hidden /> Back to home
        </Link>
        <div className="mb-7 flex flex-col items-center text-center lg:items-start lg:text-left">
          <Link href="/" aria-label="Founders CDI home">
            <Image src="/brand/logo-red.png" alt="Founders English School" width={150} height={100} priority className="h-auto w-[132px]" />
          </Link>
          <h1 className="mt-6 font-display text-[28px] font-extrabold leading-tight">{tab === "signin" ? "Welcome back" : "Create your account"}</h1>
        </div>

        <div className="relative mb-6 grid grid-cols-2 rounded-2xl border border-line bg-card p-1">
          {(["signin", "register"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => switchTab(t)}
              className={cx(
                "relative z-10 h-12 rounded-xl text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-red/40",
                tab === t ? "text-white" : "text-ink-2 hover:text-ink",
              )}
            >
              {tab === t ? <motion.span layoutId="auth-tab" className="absolute inset-0 -z-10 rounded-xl bg-ink" transition={{ type: "spring", stiffness: 420, damping: 34 }} /> : null}
              {t === "signin" ? "Sign in" : "New student"}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}>
            {tab === "signin" ? (
              <SignInForm teachers={teachers} f={f} set={set} pw={signinPw} setPw={setSigninPw} />
            ) : (
              <RegisterForm teachers={teachers} f={f} set={set} pw={regPw} setPw={setRegPw} privacy={privacy} setPrivacy={setPrivacy} />
            )}
          </motion.div>
        </AnimatePresence>

        <p className="mt-6 text-center text-[13px] leading-relaxed text-ink-2 lg:text-left">
          <a className="font-semibold text-ink hover:text-red" href="/privacy">
            Privacy Policy
          </a>{" "}
          · Need help? Call <a className="whitespace-nowrap font-semibold text-ink hover:text-red" href="tel:+998712050333">+998 71 205 03 33</a> or{" "}
          <a className="whitespace-nowrap font-semibold text-ink hover:text-red" href="tel:+998712055333">+998 71 205 53 33</a>
        </p>
      </div>
    </MotionConfig>
  );
}

type FormProps = { teachers: Teacher[]; f: Fields; set: SetField; pw: string; setPw: (v: string) => void };
type LocalError = { field: string; error: string } | null;

/** Shared form plumbing: errors (local + server), focusing the first invalid field, Enter → next field, keeping the focused field above the phone keyboard. */
function useFormKit(action: (prev: AuthState, form: FormData) => Promise<AuthState>) {
  const [noJsState, formAction] = useActionState<AuthState, FormData>(action, undefined); // only used when JavaScript is off
  const kit = useAuthSubmit(action);
  const state: SubmitState = kit.state ?? noJsState;
  const [local, setLocal] = useState<LocalError>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useFinishSignIn(state);

  const focusField = (name: string) =>
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[name="${name}"]:not([type=hidden])`)?.focus());
  const errorFor = (name: string) => (local?.field === name ? local.error : state?.field === name ? state.error : undefined);
  /** Typing into a field clears the message about that field. */
  const touched = (name: string) => {
    if (local?.field === name) setLocal(null);
    if (kit.state?.field === name) kit.setState(undefined);
  };

  async function submit(e: React.FormEvent<HTMLFormElement>, validate: () => LocalError) {
    e.preventDefault();
    const bad = validate();
    if (bad) {
      setLocal(bad);
      focusField(bad.field);
      return undefined;
    }
    setLocal(null);
    const r = await kit.run(new FormData(e.currentTarget));
    if (r?.ok) clearSaved();
    else if (r?.field) focusField(r.field);
    return r;
  }

  const formProps = {
    ref: formRef,
    action: formAction,
    noValidate: true,
    "aria-busy": kit.pending,
    onKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
      const t = e.target;
      if (e.key !== "Enter" || e.nativeEvent.isComposing || !(t instanceof HTMLInputElement) || t.type === "password" || t.type === "checkbox") return;
      const list = [...e.currentTarget.querySelectorAll<HTMLElement>("input:not([type=hidden]):not([type=checkbox]):not([disabled]), select")];
      const next = list[list.indexOf(t) + 1];
      if (next) {
        e.preventDefault();
        next.focus();
      }
    },
    onFocus(e: React.FocusEvent<HTMLFormElement>) {
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement) || !window.matchMedia("(pointer: coarse)").matches) return;
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setTimeout(() => el.scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" }), 300); // after the keyboard opens
    },
  };

  const retry = () => formRef.current?.requestSubmit();
  return { state, pending: kit.pending, errorFor, touched, submit, formProps, retry };
}

function SignInForm({ teachers, f, set, pw, setPw }: FormProps) {
  const id = useId();
  const k = useFormKit(signIn);
  const [pwCleared, setPwCleared] = useState(false);

  const validate = (): LocalError => {
    if (f.mode === "founders") {
      if (!f.fullName.trim()) return { field: "fullName", error: "Type your full name." };
      if (words(f.fullName) < 2) return { field: "fullName", error: "Please type your first and last name." };
    } else if (!f.identifier.trim()) return { field: "identifier", error: "Enter your Student ID, username or phone." };
    if (!pw) return { field: "password", error: "Type your password." };
    return null;
  };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    setPwCleared(false);
    const r = await k.submit(e, validate);
    // wrong name/ID or password: keep the name/ID, clear only the password, and say so
    if (r && !r.ok && !r.network && r.field === "password") {
      setPw("");
      setPwCleared(true);
    }
  }

  return (
    <form {...k.formProps} onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="mode" value={f.mode} />
      <div className="flex flex-wrap gap-2 text-[13.5px]" role="group" aria-label="How do you sign in?">
        <Pill active={f.mode === "founders"} onClick={() => set("mode", "founders")}>
          Founders student
        </Pill>
        <Pill active={f.mode === "id"} onClick={() => set("mode", "id")}>
          Student ID / phone
        </Pill>
      </div>

      {f.mode === "founders" ? (
        <>
          <Field id={`${id}-name`} label="Full name" error={k.errorFor("fullName")}>
            <TextInput
              id={`${id}-name`}
              icon={<UserRound size={16} />}
              name="fullName"
              value={f.fullName}
              onChange={(e) => (set("fullName", e.target.value), k.touched("fullName"))}
              onBlur={() => f.fullName !== tidy(f.fullName) && set("fullName", tidy(f.fullName))}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="e.g. Aziza Karimova"
              invalid={!!k.errorFor("fullName")}
            />
          </Field>
          <Field id={`${id}-teacher`} label="Your teacher" error={k.errorFor("teacherId")}>
            <TeacherSelect id={`${id}-teacher`} teachers={teachers} value={f.teacherId} onChange={(v) => (set("teacherId", v), k.touched("teacherId"))} invalid={!!k.errorFor("teacherId")} />
          </Field>
        </>
      ) : (
        <Field id={`${id}-ident`} label="Student ID or phone" error={k.errorFor("identifier")}>
          <TextInput
            id={`${id}-ident`}
            icon={<UserRound size={16} />}
            name="identifier"
            value={f.identifier}
            onChange={(e) => (set("identifier", e.target.value), k.touched("identifier"))}
            onBlur={() => f.identifier !== f.identifier.trim() && set("identifier", f.identifier.trim())}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            placeholder="FC10023 or +998 90 123 45 67"
            invalid={!!k.errorFor("identifier")}
          />
        </Field>
      )}

      <Field
        id={`${id}-pw`}
        label="Password"
        error={k.errorFor("password")}
        note={pwCleared && k.errorFor("password") ? "We cleared the password so you can type it again. Your name/ID is kept." : undefined}
      >
        <PasswordInput
          id={`${id}-pw`}
          name="password"
          autoComplete="current-password"
          enterKeyHint="go"
          value={pw}
          onChange={(e) => (setPw(e.target.value), setPwCleared(false), k.touched("password"))}
          invalid={!!k.errorFor("password")}
        />
      </Field>

      <FormMessage state={k.state} onRetry={k.retry} pending={k.pending} />
      <Submit pending={k.pending}>Sign in</Submit>
      <CantSignIn />
    </form>
  );
}

function RegisterForm({ teachers, f, set, pw, setPw, privacy, setPrivacy }: FormProps & { privacy: boolean; setPrivacy: (v: boolean) => void }) {
  const id = useId();
  const k = useFormKit(register);
  const [blurError, setBlurError] = useState<LocalError>(null);
  const errorFor = (name: string) => (blurError?.field === name ? blurError.error : k.errorFor(name));
  const touched = (name: string) => {
    if (blurError?.field === name) setBlurError(null);
    k.touched(name);
  };

  const validate = (): LocalError => {
    if (!f.fullName.trim()) return { field: "fullName", error: "Type your full name." };
    if (words(f.fullName) < 2) return { field: "fullName", error: "Please type your first and last name." };
    if (f.founders && !f.teacherId) return { field: "teacherId", error: "Choose your teacher." };
    if (!f.phone.trim()) return { field: "phone", error: "Type your phone number." };
    if (!PHONE_RE.test(f.phone.trim())) return { field: "phone", error: "Enter a valid phone number, e.g. +998 90 123 45 67." };
    if (pw.length < 6) return { field: "password", error: "Use at least 6 characters." };
    if (!privacy) return { field: "privacy", error: "Please accept the Privacy Policy." };
    return null;
  };

  return (
    <form {...k.formProps} onSubmit={(e) => (setBlurError(null), k.submit(e, validate))} className="space-y-4">
      <input type="hidden" name="isFounders" value={f.founders ? "yes" : "no"} />
      <button
        type="button"
        role="checkbox"
        aria-checked={f.founders}
        onClick={() => set("founders", !f.founders)}
        className={cx(
          "flex min-h-12 w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-red/40",
          f.founders ? "border-red bg-card" : "border-line bg-card hover:border-line-2",
        )}
      >
        <span aria-hidden className={cx("grid h-5 w-5 place-items-center rounded-md border-2 transition", f.founders ? "border-red bg-red text-white" : "border-line-2")}>
          {f.founders ? <Check size={12} strokeWidth={3} className="pop-in" /> : null}
        </span>
        <span className="block text-[14.5px] font-semibold">I study at Founders English School</span>
      </button>

      <Field id={`${id}-name`} label="Full name" error={errorFor("fullName")}>
        <TextInput
          id={`${id}-name`}
          icon={<UserRound size={16} />}
          name="fullName"
          maxLength={80}
          value={f.fullName}
          onChange={(e) => (set("fullName", e.target.value), touched("fullName"))}
          onBlur={() => {
            const v = tidy(f.fullName);
            if (v !== f.fullName) set("fullName", v);
            if (v && words(v) < 2) setBlurError({ field: "fullName", error: "Please type your first and last name." });
          }}
          autoComplete="name"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="First and last name"
          invalid={!!errorFor("fullName")}
        />
      </Field>

      <AnimatePresence initial={false}>
        {f.founders ? (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="-mx-1 overflow-hidden px-1 pb-1">
            <Field id={`${id}-teacher`} label="Your teacher" error={errorFor("teacherId")}>
              <TeacherSelect id={`${id}-teacher`} teachers={teachers} required value={f.teacherId} onChange={(v) => (set("teacherId", v), touched("teacherId"))} invalid={!!errorFor("teacherId")} />
            </Field>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Field id={`${id}-phone`} label="Phone number" error={errorFor("phone")}>
        <TextInput
          id={`${id}-phone`}
          icon={<Phone size={16} />}
          name="phone"
          maxLength={25}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint="next"
          value={f.phone}
          onChange={(e) => (set("phone", e.target.value), touched("phone"))}
          onBlur={() => {
            const v = f.phone.trim();
            if (v !== f.phone) set("phone", v);
            if (v && !PHONE_RE.test(v)) setBlurError({ field: "phone", error: "Enter a valid phone number, e.g. +998 90 123 45 67." });
          }}
          placeholder="+998 90 123 45 67"
          invalid={!!errorFor("phone")}
        />
      </Field>

      <Field id={`${id}-pw`} label="Create a password" error={errorFor("password")}>
        <PasswordInput
          id={`${id}-pw`}
          name="password"
          maxLength={72}
          autoComplete="new-password"
          enterKeyHint="go"
          value={pw}
          onChange={(e) => (setPw(e.target.value), touched("password"))}
          invalid={!!errorFor("password")}
        />
        <p className={cx("mt-1.5 flex items-center gap-1.5 text-[13px] transition-colors", pw.length >= 6 ? "font-semibold text-ink" : "text-ink-2")}>
          <span aria-hidden className={cx("grid h-4 w-4 place-items-center rounded-full border transition-colors", pw.length >= 6 ? "border-ink bg-ink text-white" : "border-line-2")}>
            {pw.length >= 6 ? <Check size={10} strokeWidth={3} className="pop-in" /> : null}
          </span>
          At least 6 characters.
        </p>
      </Field>

      <div>
        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 py-1 text-[13.5px] text-ink-2">
          <input
            type="checkbox"
            name="privacy"
            checked={privacy}
            onChange={(e) => (setPrivacy(e.target.checked), touched("privacy"))}
            aria-invalid={!!errorFor("privacy") || undefined}
            aria-describedby={`${id}-privacy-msg`}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[#ed1515]"
          />
          <span>
            I agree to the{" "}
            <a href="/privacy" target="_blank" className="font-semibold text-ink underline underline-offset-2">
              Privacy Policy
            </a>
            .
          </span>
        </label>
        <div id={`${id}-privacy-msg`} aria-live="polite">
          {errorFor("privacy") ? <p className="mt-1 text-[13px] font-medium text-red-600">{errorFor("privacy")}</p> : null}
        </div>
      </div>

      <FormMessage state={k.state} onRetry={k.retry} pending={k.pending} />
      <Submit pending={k.pending}>Create account</Submit>
    </form>
  );
}

/** Errors that belong to no single field, and network failures with a Retry that keeps everything typed. */
function FormMessage({ state, onRetry, pending }: { state: SubmitState; onRetry: () => void; pending: boolean }) {
  if (!state?.error || state.field) return null;
  return (
    <motion.div initial={{ opacity: 0, y: -2 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }} role="alert" className="flex items-start gap-3 rounded-xl border border-red/30 bg-card px-3.5 py-3 text-[13.5px] leading-snug text-red-600">
      <span className="flex-1">{state.error}</span>
      {state.network ? (
        <button type="button" onClick={onRetry} disabled={pending} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3 text-[13px] font-semibold text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-red/40 disabled:opacity-70">
          <RotateCw size={14} aria-hidden /> Try again
        </button>
      ) : null}
    </motion.div>
  );
}

function CantSignIn() {
  return (
    <details className="group rounded-xl text-[13.5px] text-ink-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-1.5 rounded-xl font-semibold text-ink hover:text-red focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-red/40 lg:justify-start [&::-webkit-details-marker]:hidden">
        Forgot your password or can’t sign in?
        <ChevronDown size={15} aria-hidden className="transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <p className="mt-1 leading-relaxed">
        Call Founders reception and we’ll help you get back in:{" "}
        <a className="whitespace-nowrap font-semibold text-ink underline underline-offset-2 hover:text-red" href="tel:+998712050333">
          +998 71 205 03 33
        </a>{" "}
        or{" "}
        <a className="whitespace-nowrap font-semibold text-ink underline underline-offset-2 hover:text-red" href="tel:+998712055333">
          +998 71 205 53 33
        </a>
        . Tip: you can also sign in with your Student ID (for example FC10023) and password.
      </p>
    </details>
  );
}

function TeacherSelect({ id, teachers, required, value, onChange, invalid }: { id: string; teachers: Teacher[]; required?: boolean; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  return (
    <div className="relative">
      <select
        id={id}
        name="teacherId"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={`${id}-msg`}
        className={cx(fieldClass, "appearance-none pr-10")}
      >
        <option value="">{required ? "Choose your teacher" : "Choose your teacher (optional)"}</option>
        {teachers.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-2" />
    </div>
  );
}

function Pill({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "min-h-11 rounded-full border px-4 font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-red/40",
        active ? "border-ink bg-ink text-white" : "border-line bg-card text-ink-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Label always visible; the message below is announced by screen readers and linked to the input. */
function Field({ id, label, error, note, children }: { id: string; label: string; error?: string; note?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold text-ink-2">
        {label}
      </label>
      {children}
      <div id={`${id}-msg`} aria-live="polite">
        {error ? (
          <motion.p initial={{ opacity: 0, y: -2 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }} className="mt-1.5 text-[13px] font-medium text-red-600">
            {error}
            {note ? <span className="mt-0.5 block font-normal text-ink-2">{note}</span> : null}
          </motion.p>
        ) : null}
      </div>
    </div>
  );
}

function TextInput({ icon, invalid, id, ...p }: React.ComponentProps<"input"> & { icon: React.ReactNode; invalid?: boolean }) {
  return (
    <div className="relative">
      <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2">
        {icon}
      </span>
      <input id={id} {...p} aria-invalid={invalid || undefined} aria-describedby={`${id}-msg`} className={cx(fieldClass, "pl-10")} />
    </div>
  );
}

/** Eye toggle keeps focus, value and caret; warns about Caps Lock. Case-sensitive, never trimmed or transformed. */
function PasswordInput({ invalid, id, ...p }: React.ComponentProps<"input"> & { invalid?: boolean }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<[number, number] | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && caret.current && document.activeElement === el) el.setSelectionRange(caret.current[0], caret.current[1]);
    caret.current = null;
  }, [show]);

  const toggle = () => {
    const el = ref.current;
    if (el && document.activeElement === el) caret.current = [el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length];
    setShow((s) => !s);
  };
  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);

  return (
    <>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          {...p}
          type={show ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onKeyDown={checkCaps}
          onKeyUp={checkCaps}
          onBlur={() => setCaps(false)}
          aria-invalid={invalid || undefined}
          aria-describedby={`${id}-msg${caps ? ` ${id}-caps` : ""}`}
          className={cx(fieldClass, "pr-14")}
        />
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()} // keep focus (and the phone keyboard) on the input
          onClick={toggle}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          aria-controls={id}
          className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-red/40"
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {caps ? (
        <p id={`${id}-caps`} className="mt-1.5 text-[13px] font-semibold text-ink">
          Caps Lock is on.
        </p>
      ) : null}
    </>
  );
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="group relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-red text-[19px] font-bold text-white shadow-xs transition hover:bg-red-600 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-red/40 focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-70"
    >
      <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full motion-reduce:hidden" />
      {pending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
