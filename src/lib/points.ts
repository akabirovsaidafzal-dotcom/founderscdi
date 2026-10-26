import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";

/*
 * IELTSPoints ledger. Every change is a row; the balance is the sum.
 * The (student, reason, refId) unique index makes awards idempotent, so
 * re-submitting the same test or task can never pay twice.
 */

export type PointReason =
  | "plan_task"
  | "first_completion"
  | "improvement"
  | "mock"
  | "vocab_unit"
  | "typing"
  | "drill"
  | "streak"
  | "redemption"
  | "refund"
  | "adjustment"
  | "welcome";

export async function award(studentId: string, amount: number, reason: PointReason, refId: string, note?: string, createdBy?: string) {
  if (!amount) return false;
  const db = await getDb();
  const res = await db
    .insert(schema.pointTransactions)
    .values({ id: newId("pt"), studentId, amount, reason, refId, note, createdBy })
    .onConflictDoNothing()
    .returning({ id: schema.pointTransactions.id });
  return res.length > 0;
}

export async function balance(studentId: string) {
  const db = await getDb();
  const [r] = await db
    .select({ total: sql<number>`coalesce(sum(${schema.pointTransactions.amount}), 0)::int` })
    .from(schema.pointTransactions)
    .where(eq(schema.pointTransactions.studentId, studentId));
  return Number(r?.total ?? 0);
}

/** Points needed for the free official IELTS seat: the cost of the seat prize (the first prize), so texts never disagree with it. */
export async function seatGoal() {
  const db = await getDb();
  const rows = await db.select({ title: schema.rewards.title, cost: schema.rewards.cost, sort: schema.rewards.sort }).from(schema.rewards);
  const seat = rows.find((r) => /ielts.*seat|seat.*ielts|ielts exam/i.test(r.title)) ?? rows.sort((a, b) => a.sort - b.sort)[0];
  return seat?.cost ?? 1_000_000;
}
export const fmtPoints = (n: number) => n.toLocaleString("en-US");

/** Lifetime points earned (ignores spending) — drives progress towards the free-seat goal. */
export async function earnedTotal(studentId: string) {
  const db = await getDb();
  const [r] = await db
    .select({ total: sql<number>`coalesce(sum(${schema.pointTransactions.amount}), 0)::int` })
    .from(schema.pointTransactions)
    .where(
      and(
        eq(schema.pointTransactions.studentId, studentId),
        sql`${schema.pointTransactions.amount} > 0`,
        sql`${schema.pointTransactions.reason} <> 'refund'`,
      ),
    );
  return Number(r?.total ?? 0);
}

export const REASON_LABEL: Record<string, string> = {
  plan_task: "Plan task completed",
  first_completion: "First completion",
  improvement: "Personal best",
  mock: "Exam mock completed",
  vocab_unit: "Vocabulary unit mastered",
  typing: "Typing session",
  drill: "Focus drill",
  streak: "Daily streak",
  redemption: "Reward redeemed",
  refund: "Redemption refunded",
  adjustment: "Manual adjustment",
  welcome: "Welcome bonus",
};
