"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { redeem, RewardError } from "@/lib/rewards";

export async function redeemReward(rewardId: string): Promise<{ error?: string }> {
  const u = await requireUser(["student"]);
  try {
    await redeem(u.id, rewardId);
    revalidatePath("/student/rewards");
    return {};
  } catch (e) {
    if (e instanceof RewardError) return { error: e.message };
    throw e;
  }
}
