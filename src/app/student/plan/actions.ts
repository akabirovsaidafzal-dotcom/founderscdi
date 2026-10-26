"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { maybeReplan } from "@/lib/plan";
import { audit } from "@/lib/audit";

const Adjust = z.object({
  dailyMinutes: z.union([z.literal(10), z.literal(20), z.literal(40), z.literal(60)]),
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  weakest: z.enum(["vocabulary", "reading", "listening", "writing", "typing", "library"]).nullable(),
});

/** "Adjust my plan": new daily time, study days or weakest area. Rebuilds the rest of the plan in place; finished work stays. */
export async function adjustPlan(input: z.input<typeof Adjust>) {
  const u = await requireUser(["student"]);
  const parsed = Adjust.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Choose your minutes and at least one study day." };
  const r = await maybeReplan(u.id, parsed.data);
  if (!r) return { ok: false as const, error: "You don't have a plan yet." };
  await audit(u.id, "plan.adjust", "user", u.id, parsed.data);
  revalidatePath("/student/plan");
  revalidatePath("/student/world");
  revalidatePath("/student");
  return { ok: true as const };
}
