import Link from "next/link";
import { Crown, Lock } from "lucide-react";
import { Card, buttonClass, cx } from "@/components/ui";

export const VIP_HREF = "/student/vip";

/** Wraps a card a Standard student can see but not open: shaded, not clickable, with a VIP button on top. */
export function Locked({ locked, children, className }: { locked: boolean; children: React.ReactNode; className?: string }) {
  if (!locked) return <>{children}</>;
  return (
    <div className={cx("relative isolate", className)}>
      <div className="pointer-events-none select-none opacity-45 grayscale-[35%]" aria-hidden>
        {children}
      </div>
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-2xl bg-paper/40 p-4 text-center">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-white shadow-xs">
          <Lock size={17} />
        </span>
        <Link href={VIP_HREF} className={buttonClass("primary", "sm")}>
          <Crown size={14} /> Get VIP access
        </Link>
      </div>
    </div>
  );
}

/** Full-page lock (e.g. opening a locked test by link). */
export function VipLockCard({ title, body }: { title: string; body?: string }) {
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-ink text-white">
        <Crown size={20} />
      </span>
      <div className="mt-4 font-display text-[20px] font-extrabold">{title}</div>
      <p className="mt-2 text-[14px] text-muted">{body ?? "Standard includes the first ones of each kind. VIP opens everything."}</p>
      <Link href={VIP_HREF} className={buttonClass("primary", "md", "mt-5")}>
        <Crown size={15} /> Get VIP access
      </Link>
    </Card>
  );
}

export function VipBadge({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white", className)}>
      <Crown size={11} /> VIP
    </span>
  );
}
