import { asc, desc, eq } from "drizzle-orm";
import { Gift, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { balance, earnedTotal, fmtPoints, REASON_LABEL, seatGoal } from "@/lib/points";
import { getSettings } from "@/lib/settings";
import { relTime } from "@/lib/dates";
import { Badge, Card, CardHeader, PageHeader, ProgressBar, Ring, cx } from "@/components/ui";
import { RedeemButton } from "./redeem-button";

export const metadata = { title: "Rewards" };

export default async function RewardsPage() {
  const u = await requireUser(["student"]);
  const db = await getDb();
  const [bal, earned, s, goal] = await Promise.all([balance(u.id), earnedTotal(u.id), getSettings(db), seatGoal()]);
  const rewards = await db.select().from(schema.rewards).where(eq(schema.rewards.active, true)).orderBy(asc(schema.rewards.sort));
  const tx = await db.select().from(schema.pointTransactions).where(eq(schema.pointTransactions.studentId, u.id)).orderBy(desc(schema.pointTransactions.createdAt)).limit(40);
  const reds = await db
    .select({ r: schema.redemptions, title: schema.rewards.title })
    .from(schema.redemptions)
    .innerJoin(schema.rewards, eq(schema.rewards.id, schema.redemptions.rewardId))
    .where(eq(schema.redemptions.studentId, u.id))
    .orderBy(desc(schema.redemptions.createdAt));
  const p = s.points;
  const rules = [
    ["Complete a plan task", `+${p.planTask}`],
    ["First full test of any test", `+${p.firstCompletionFull}`],
    ["First passage / part / task of a test", `+${p.firstCompletionPart}`],
    ["New personal best (half-band up)", `+${p.improvement}`],
    ["Finish an exam mock", `+${p.mockCompleted}`],
    ["Master a vocabulary unit", `+${p.vocabUnitMastered}`],
    ["Focus drill (first time each)", `+${p.drillCompleted}`],
    ["Typing session ≥ 90% accuracy (daily)", `+${p.typingSession}`],
    ["Study streak (first test each day)", `+${p.dailyStreak}`],
  ];

  return (
    <div>
      <PageHeader eyebrow="IELTSPoints" title="Rewards" subtitle={`Earn points by studying. ${fmtPoints(goal)} points = a free official IELTS seat.`} />
      <div className="mb-6 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgb(237_21_21/0.16),transparent_70%)]" />
          <div className="flex items-center gap-6">
            <Ring value={earned / 1000} size={120} stroke={10}>
              <div className="text-center">
                <Trophy size={20} className="mx-auto text-red" />
                <div className="font-display tabular text-[20px] font-extrabold">{Math.min(100, Math.round((earned / 1000) * 100))}%</div>
              </div>
            </Ring>
            <div>
              <div className="text-[13px] text-muted">Available to spend</div>
              <div className="font-display tabular text-[44px] font-extrabold leading-none">{bal.toLocaleString()}</div>
              <div className="mt-2 text-[13px] text-muted">
                Lifetime earned <b className="text-ink">{earned.toLocaleString()}</b> / {fmtPoints(goal)} towards the free IELTS seat
              </div>
              <ProgressBar value={(earned / 1000) * 100} className="mt-3 w-64 max-w-full" />
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="mb-3 text-[14px] font-bold">How to earn</div>
          <ul className="space-y-1.5 text-[13px]">
            {rules.map(([l, v]) => (
              <li key={l} className="flex justify-between gap-3">
                <span className="text-ink-2">{l}</span>
                <span className="font-display font-extrabold text-red">{v}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11.5px] text-muted">Each test pays once.</p>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {rewards.map((r) => {
          const pending = reds.find((x) => x.r.rewardId === r.id && ["pending", "approved"].includes(x.r.status));
          return (
            <Card key={r.id} className={cx("flex flex-col p-5", r.cost === goal && "border-red/40 bg-gradient-to-b from-red-50/70 to-card")}>
              <div className="flex items-center justify-between">
                <span className={cx("grid h-11 w-11 place-items-center rounded-2xl text-white", r.cost === goal ? "bg-red" : "bg-ink")}>
                  <Gift size={20} />
                </span>
                <span className="font-display tabular text-[22px] font-extrabold">{r.cost.toLocaleString()}</span>
              </div>
              <div className="mt-3 font-display text-[16px] font-extrabold">{r.title}</div>
              <p className="mt-1 flex-1 text-[13px] text-muted">{r.description}</p>
              {r.stock !== null ? <div className="mt-2 text-[12px] text-muted">{r.stock} left</div> : null}
              <div className="mt-4">{pending ? <Badge tone="amber">{pending.r.status === "pending" ? "Request pending" : "Approved"}</Badge> : <RedeemButton rewardId={r.id} disabled={bal < r.cost} cost={r.cost} />}</div>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Points history" />
          <div className="divide-y divide-line px-5 pb-3">
            {tx.map((t) => (
              <div key={t.id} className="flex items-center justify-between py-2.5 text-[13.5px]">
                <span>
                  <span className="font-medium">{REASON_LABEL[t.reason] ?? t.reason}</span>
                  {t.note ? <span className="text-muted"> · {t.note}</span> : null}
                  <span className="block text-[11.5px] text-muted">{relTime(t.createdAt)}</span>
                </span>
                <span className={cx("font-display tabular font-extrabold", t.amount > 0 ? "text-green" : "text-red-600")}>
                  {t.amount > 0 ? "+" : ""}
                  {t.amount}
                </span>
              </div>
            ))}
            {!tx.length ? <div className="py-8 text-center text-[13px] text-muted">No points yet.</div> : null}
          </div>
        </Card>
        <Card>
          <CardHeader title="My reward requests" />
          <div className="divide-y divide-line px-5 pb-3">
            {reds.map(({ r, title }) => (
              <div key={r.id} className="flex items-center justify-between py-2.5 text-[13.5px]">
                <span>
                  {title}
                  <span className="block text-[11.5px] text-muted">{relTime(r.createdAt)}</span>
                </span>
                <Badge tone={r.status === "rejected" ? "red" : r.status === "pending" ? "amber" : "green"} className="capitalize">
                  {r.status}
                </Badge>
              </div>
            ))}
            {!reds.length ? <div className="py-8 text-center text-[13px] text-muted">No requests yet.</div> : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
