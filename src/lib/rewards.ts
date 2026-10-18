import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { audit, notify } from "./audit";

export class RewardError extends Error {}

/** Redeem: debit the points immediately (held), admin approves or rejects (refund). */
export async function redeem(studentId: string, rewardId: string) {
  const db = await getDb();
  const out = await db.transaction(async (tx) => {
    const [r] = await tx.select().from(schema.rewards).where(eq(schema.rewards.id, rewardId));
    if (!r || !r.active) throw new RewardError("This reward is not available.");
    // serialise redemptions per student
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${studentId}))`);
    const [{ bal }] = await tx
      .select({ bal: sql<number>`coalesce(sum(${schema.pointTransactions.amount}), 0)::int` })
      .from(schema.pointTransactions)
      .where(eq(schema.pointTransactions.studentId, studentId));
    if (Number(bal) < r.cost) throw new RewardError(`You need ${r.cost - Number(bal)} more points.`);
    if (r.perStudentLimit) {
      const [{ n }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(schema.redemptions)
        .where(and(eq(schema.redemptions.studentId, studentId), eq(schema.redemptions.rewardId, r.id), inArray(schema.redemptions.status, ["pending", "approved", "fulfilled"])));
      if (Number(n) >= r.perStudentLimit) throw new RewardError("You have already redeemed this reward.");
    }
    if (r.stock !== null) {
      const [u] = await tx
        .update(schema.rewards)
        .set({ stock: sql`${schema.rewards.stock} - 1` })
        .where(and(eq(schema.rewards.id, r.id), sql`${schema.rewards.stock} > 0`))
        .returning();
      if (!u) throw new RewardError("Out of stock.");
    }
    const id = newId("rd");
    await tx.insert(schema.redemptions).values({ id, rewardId: r.id, studentId, cost: r.cost, status: r.requiresApproval ? "pending" : "approved" });
    await tx.insert(schema.pointTransactions).values({ id: newId("pt"), studentId, amount: -r.cost, reason: "redemption", refId: id, note: r.title });
    return { id, reward: r };
  });
  await audit(studentId, "reward.redeem", "redemption", out.id, { reward: out.reward.title });
  return out;
}

export async function decideRedemption(id: string, decision: "approved" | "rejected" | "fulfilled", actorId: string, note?: string) {
  const db = await getDb();
  const [r] = await db.select().from(schema.redemptions).where(eq(schema.redemptions.id, id));
  if (!r) throw new RewardError("Not found");
  await db.update(schema.redemptions).set({ status: decision, decidedBy: actorId, decidedAt: new Date(), note }).where(eq(schema.redemptions.id, id));
  if (decision === "rejected" && r.status !== "rejected") {
    await db
      .insert(schema.pointTransactions)
      .values({ id: newId("pt"), studentId: r.studentId, amount: r.cost, reason: "refund", refId: id, note: note ?? "Redemption rejected", createdBy: actorId })
      .onConflictDoNothing();
    const [rw] = await db.select().from(schema.rewards).where(eq(schema.rewards.id, r.rewardId));
    if (rw?.stock !== null && rw) await db.update(schema.rewards).set({ stock: sql`${schema.rewards.stock} + 1` }).where(eq(schema.rewards.id, rw.id));
  }
  await notify(r.studentId, {
    kind: "reward",
    title: decision === "rejected" ? "Reward request declined — points refunded" : decision === "fulfilled" ? "Your reward is ready!" : "Reward approved",
    body: note,
    link: "/student/rewards",
  });
  await audit(actorId, `reward.${decision}`, "redemption", id, { note });
}
