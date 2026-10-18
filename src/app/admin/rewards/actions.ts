"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { decideRedemption } from "@/lib/rewards";

export async function saveReward(form: FormData) {
  const u = await requireUser(["admin"]);
  const db = await getDb();
  const id = String(form.get("id") ?? "");
  const v = {
    title: String(form.get("title") ?? "").trim(),
    description: String(form.get("description") ?? "").trim(),
    cost: Math.max(1, Number(form.get("cost")) || 100),
    stock: form.get("stock") ? Number(form.get("stock")) : null,
    perStudentLimit: form.get("perStudentLimit") ? Number(form.get("perStudentLimit")) : null,
    requiresApproval: form.get("requiresApproval") === "on",
    active: form.get("active") === "on",
  };
  if (!v.title) throw new Error("Title required");
  if (id) await db.update(schema.rewards).set(v).where(eq(schema.rewards.id, id));
  else await db.insert(schema.rewards).values({ id: newId("rw"), sort: 50, ...v });
  await audit(u.id, id ? "reward.update" : "reward.create", "reward", id || null, v);
  revalidatePath("/admin/rewards");
}

export async function decide(form: FormData) {
  const u = await requireUser(["admin"]);
  const decision = String(form.get("decision")) as "approved" | "rejected" | "fulfilled";
  await decideRedemption(String(form.get("id")), decision, u.id, String(form.get("note") ?? "") || undefined);
  revalidatePath("/admin/rewards");
}
