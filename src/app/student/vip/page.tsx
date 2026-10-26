import { Check, Crown, Minus, Phone, Send } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { FREE } from "@/lib/tier";
import { Card, PageHeader, buttonClass, cx } from "@/components/ui";
import { VipBadge } from "@/components/vip";

export const metadata = { title: "VIP" };

const ROWS: [string, string, string][] = [
  ["Full tests (Listening, Reading, Writing)", `First ${FREE.tests} of each`, "All"],
  ["Exam mocks", `${FREE.mocks}`, "All"],
  ["Vocabulary topics", `${FREE.vocab}`, "All 20"],
  ["Typing essays", `${FREE.typing}`, "All"],
  ["Library (articles, podcasts, videos, essays)", `${FREE.library} of each`, "All"],
  ["Question-type drills, analysis, plan, Learning world", "Included", "Included"],
];

export default async function VipPage() {
  const u = await requireUser(["student"]);
  const vip = u.tier === "vip";
  return (
    <div className="max-w-4xl">
      <PageHeader eyebrow="Tariffs" title={vip ? "You’re VIP" : "Get VIP access"} subtitle={vip ? "Everything on the platform is open to you." : "Open every test, mock, topic and library item."} action={vip ? <VipBadge /> : null} />
      <div className="grid gap-4 md:grid-cols-2">
        <Plan name="Standard" note="Free for everyone" current={!vip} items={ROWS.map((r) => [r[0], r[1]])} />
        <Plan name="VIP" note="Everything, no limits" current={vip} vip items={ROWS.map((r) => [r[0], r[2]])} />
      </div>
      {!vip ? (
        <Card className="mt-5 p-6">
          <div className="font-display text-[18px] font-extrabold">How to get VIP</div>
          <p className="mt-1 text-[14px] text-muted">Contact Founders reception with your Student ID <b className="text-ink">{u.publicId}</b>. VIP is switched on for your account the same day.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="tel:+998712050333" className={buttonClass("primary", "md")}>
              <Phone size={15} /> +998 71 205 03 33
            </a>
            <a href="https://t.me/FOUNDERS_IELTS_REGISTRATION" target="_blank" rel="noopener noreferrer" className={buttonClass("outline", "md")}>
              <Send size={15} /> Telegram
            </a>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function Plan({ name, note, items, current, vip }: { name: string; note: string; items: [string, string][]; current: boolean; vip?: boolean }) {
  return (
    <Card className={cx("relative overflow-hidden p-6", vip && "!border-[#1f2023] !bg-[#1f2023] text-[#fff]")}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-[20px] font-extrabold">
          {vip ? <Crown size={18} className="text-red" /> : null} {name}
        </div>
        {current ? <span className={cx("rounded-full px-2.5 py-0.5 text-[11.5px] font-bold", vip ? "bg-red text-white" : "bg-paper-2 text-ink-2")}>Your plan</span> : null}
      </div>
      <div className={cx("mt-0.5 text-[13px]", vip ? "text-[#fff]/60" : "text-muted")}>{note}</div>
      <ul className="mt-5 space-y-3 text-[13.5px]">
        {items.map(([label, value]) => (
          <li key={label} className="flex items-start justify-between gap-3">
            <span className="flex items-start gap-2">
              {value === "Included" || value.startsWith("All") ? <Check size={15} className={cx("mt-0.5 shrink-0", vip ? "text-red" : "text-ok")} /> : <Minus size={15} className="mt-0.5 shrink-0 text-muted" />}
              {label}
            </span>
            <b className="shrink-0 text-right">{value}</b>
          </li>
        ))}
      </ul>
    </Card>
  );
}
