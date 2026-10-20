"use server";

import { requireUser } from "@/lib/auth";
import { freeLibraryIds, isVip } from "@/lib/tier";
import { getDb, schema } from "@/lib/db";
import { completePlanActivity } from "@/lib/plan";

export async function markLibraryDone(itemId: string) {
  const u = await requireUser(["student"]);
  if (!isVip(u) && !(await freeLibraryIds()).has(itemId)) return;
  const db = await getDb();
  await db.insert(schema.libraryProgress).values({ studentId: u.id, itemId }).onConflictDoNothing();
  await completePlanActivity(u.id, "library", itemId);
}
