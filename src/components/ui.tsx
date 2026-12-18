import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";

export const cx = clsx;

/* ───────── Buttons ───────── */
type BtnVariant = "primary" | "dark" | "outline" | "ghost" | "soft" | "danger";
type BtnSize = "sm" | "md" | "lg";
const btnBase =
  "btn inline-flex items-center justify-center gap-2 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed select-none whitespace-nowrap"; // hover / press / focus: .btn in globals.css
const btnVariants: Record<BtnVariant, string> = {
  primary: "btn-primary bg-red text-white shadow-[inset_0_1px_0_rgb(255_255_255_/_0.16),0_1px_2px_rgb(31_32_35_/_0.08)] hover:bg-red-deep",
  dark: "btn-dark bg-ink text-white shadow-[inset_0_1px_0_rgb(255_255_255_/_0.12)] hover:bg-ink-soft",
  outline: "btn-outline border border-line bg-card text-ink shadow-xs hover:bg-paper",
  ghost: "text-ink-soft hover:bg-paper-deep hover:text-ink",
  soft: "bg-paper-deep text-ink hover:bg-line",
  danger: "bg-blush text-red-deep hover:bg-blush/70",
};
const btnSizes: Record<BtnSize, string> = { sm: "hit-44 h-8 px-3 text-[13px]", md: "h-9 px-4 text-sm", lg: "h-11 px-5 text-[15px]" };

export function buttonClass(variant: BtnVariant = "primary", size: BtnSize = "md", className?: string) {
  return cx(btnBase, btnVariants[variant], btnSizes[size], className);
}

export function Button({ variant = "primary", size = "md", className, ...p }: ComponentProps<"button"> & { variant?: BtnVariant; size?: BtnSize }) {
  return <button {...p} className={buttonClass(variant, size, className)} />;
}

export function LinkButton({ variant = "primary", size = "md", className, ...p }: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: BtnSize }) {
  return <Link {...p} className={buttonClass(variant, size, className)} />;
}

/* ───────── Surfaces ───────── */
export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div {...p} className={cx("rounded-2xl border border-line bg-card shadow-xs", className)} />;
}

export function CardHeader({ title, subtitle, action, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-start justify-between gap-4 px-5 pb-1 pt-5", className)}>
      <div className="min-w-0">
        <h3 className="text-[15px] font-bold text-ink">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, action, eyebrow }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="rise mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 sm:mb-8">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-red">{eyebrow}</div> : null}
        <h1 className="text-[28px] font-extrabold leading-tight text-ink sm:text-[32px]">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-muted">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

/* ───────── Small things ───────── */
type Tone = "neutral" | "red" | "green" | "amber" | "blue" | "dark" | "listening" | "reading" | "writing";
const tones: Record<Tone, string> = {
  neutral: "bg-paper-2 text-ink-2",
  red: "bg-red-50 text-red-600",
  green: "bg-green-50 text-green",
  amber: "bg-amber-50 text-amber",
  blue: "bg-blue-50 text-blue",
  dark: "bg-ink text-white",
  listening: "bg-blue-50 text-listening",
  reading: "bg-green-50 text-reading",
  writing: "bg-[#f6dcd6] text-writing",
};
export function Badge({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: Tone }) {
  return <span {...p} className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold", tones[tone], className)} />;
}

export const skillTone = (s: string): Tone => (s === "listening" ? "listening" : s === "reading" ? "reading" : s === "writing" ? "writing" : "neutral");

export function Stat({ label, value, hint, className }: { label: ReactNode; value: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={cx("min-w-0", className)}>
      <div className="text-[12px] font-medium text-muted">{label}</div>
      <div className="font-display tabular mt-1 text-[26px] font-extrabold leading-none text-ink">{value}</div>
      {hint ? <div className="mt-1.5 text-[12px] text-muted">{hint}</div> : null}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: ReactNode; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-2 bg-card/60 px-6 py-14 text-center">
      {icon ? <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-paper-2 text-muted">{icon}</div> : null}
      <div className="font-display text-[16px] font-bold">{title}</div>
      {body ? <p className="mt-1 max-w-md text-[13.5px] text-muted">{body}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ProgressBar({ value, tone = "red", className }: { value: number; tone?: "red" | "green" | "ink" | "blue" | "amber"; className?: string }) {
  const c = { red: "bg-red", green: "bg-green", ink: "bg-ink", blue: "bg-blue", amber: "bg-amber" }[tone];
  return (
    <div className={cx("h-2 w-full overflow-hidden rounded-full bg-paper-2", className)}>
      {/* scaleX instead of width: the change runs on the compositor, no layout per frame */}
      <div className="h-full origin-left transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)]" style={{ transform: `scaleX(${Math.max(0, Math.min(100, value)) / 100})` }}>
        <div className={cx("bar-grow h-full rounded-full", c)} />
      </div>
    </div>
  );
}

export function Ring({ value, size = 64, stroke = 7, color = "var(--red)", children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--paper-2)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))}
          className="ring-draw"
          style={{ ["--ring-c" as string]: c, transition: "stroke-dashoffset 0.9s cubic-bezier(.2,.7,.2,1)" } as React.CSSProperties}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[12px] text-red-600">{error}</span> : hint ? <span className="mt-1 block text-[12px] text-muted">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-base text-ink sm:text-[14.5px] shadow-xs placeholder:text-mute/70 transition-[border-color,box-shadow] focus:border-red/60 focus:outline-none focus:ring-[3px] focus:ring-ring";

export function Input(p: ComponentProps<"input">) {
  return <input {...p} className={cx(inputClass, p.className)} />;
}
export function Select(p: ComponentProps<"select">) {
  return <select {...p} className={cx(inputClass, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%236B6A70%22 stroke-width=%222.5%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_12px_center] bg-no-repeat pr-9", p.className)} />;
}
export function Textarea(p: ComponentProps<"textarea">) {
  return <textarea {...p} className={cx(inputClass, "h-auto min-h-24 py-2.5 leading-relaxed", p.className)} />;
}

export function Tabs({ items, active }: { items: { href: string; label: ReactNode; key: string; count?: number }[]; active: string }) {
  return (
    <div className="mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-card p-1 shadow-xs thin-scroll">
      {items.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          scroll={false}
          aria-current={active === t.key ? "page" : undefined}
          className={cx(
            "hit-44 flex h-8 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[13.5px] font-semibold transition",
            active === t.key ? "tab-active bg-ink text-white" : "text-muted hover:bg-paper-2 hover:text-ink",
          )}
        >
          {t.label}
          {t.count !== undefined ? <span className={cx("tabular text-[11.5px]", active === t.key ? "text-white/60" : "text-muted")}>{t.count}</span> : null}
        </Link>
      ))}
    </div>
  );
}

export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cx("overflow-x-auto thin-scroll", className)}>
      <table className="w-full min-w-[640px] border-collapse text-[13.5px]">
        <thead>
          <tr className="border-b border-line text-left text-[11.5px] font-semibold uppercase tracking-wide text-muted">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-line/70 [&>tr:last-child]:border-0 [&>tr:hover]:bg-paper/60">{children}</tbody>
      </table>
    </div>
  );
}
export function Td({ className, ...p }: ComponentProps<"td">) {
  return <td {...p} className={cx("px-4 py-3 align-middle", className)} />;
}

export function Avatar({ name, size = 36, className }: { name: string; size?: number; className?: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <div
      className={cx("on-color grid shrink-0 place-items-center rounded-full font-display font-bold text-white", className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, hsl(${h} 55% 42%), hsl(${(h + 40) % 360} 60% 30%))` }}
    >
      {initials}
    </div>
  );
}

export function BandPill({ band, size = "md", label }: { band: number | null | undefined; size?: "sm" | "md" | "lg"; label?: string }) {
  if (band === null || band === undefined) return <span className="text-[13px] text-muted">—</span>;
  const tone = band >= 7 ? "bg-green-50 text-green" : band >= 6 ? "bg-amber-50 text-amber" : "bg-red-50 text-red-600";
  const s = size === "lg" ? "h-12 min-w-14 text-[22px] px-3" : size === "sm" ? "h-6 min-w-9 text-[12px] px-2" : "h-8 min-w-11 text-[15px] px-2.5";
  return (
    <span className={cx("font-display tabular inline-flex items-center justify-center gap-1 rounded-lg font-extrabold", tone, s)}>
      {band.toFixed(1)}
      {label ? <span className="text-[10px] font-semibold opacity-70">{label}</span> : null}
    </span>
  );
}

export function Notice({ tone = "neutral", title, children, className }: { tone?: "neutral" | "red" | "green" | "amber" | "blue"; title?: ReactNode; children?: ReactNode; className?: string }) {
  const t = {
    neutral: "border-line bg-paper-2/60",
    red: "border-red/20 bg-red-50",
    green: "border-green/20 bg-green-50",
    amber: "border-amber/25 bg-amber-50",
    blue: "border-blue/20 bg-blue-50",
  }[tone];
  return (
    <div className={cx("rounded-2xl border px-4 py-3 text-[13.5px]", t, className)}>
      {title ? <div className="font-semibold text-ink">{title}</div> : null}
      {children ? <div className={cx("text-ink-2", title && "mt-0.5")}>{children}</div> : null}
    </div>
  );
}

export function SkillIcon({ skill, className }: { skill: string; className?: string }) {
  if (skill === "listening")
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
      </svg>
    );
  if (skill === "reading")
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M12 7v14" />
        <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 20h9" />
      <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
    </svg>
  );
}
