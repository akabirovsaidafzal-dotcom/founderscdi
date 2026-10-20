"use server";

import { and, eq, gte, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { aiConfigured, assessEssay, taskBand } from "@/lib/writing";
import { aiError } from "@/lib/ai";
import { freeLibraryIds, isVip } from "@/lib/tier";

/** AI checks per student per day (keeps the AI bill predictable). */
const DAILY = { standard: 2, vip: 8 };

export type EssayResult = { ok: true; id: string } | { ok: false; error: string };

export async function submitLibraryEssay(itemId: string, essay: string): Promise<EssayResult> {
  const u = await requireUser(["student"]);
  const text = essay.trim().slice(0, 6000);
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < 120) return { ok: false, error: `Write at least 120 words first (you have ${words}).` };
  const db = await getDb();
  const [it] = await db.select().from(schema.libraryItems).where(eq(schema.libraryItems.id, itemId));
  const prompt = it?.extras?.writingTask;
  if (!it || !prompt) return { ok: false, error: "This item has no writing task." };
  if (!isVip(u) && !(await freeLibraryIds()).has(it.id)) return { ok: false, error: "This is part of VIP." };
  if (!aiConfigured()) return { ok: false, error: "The AI checker isn't connected yet. Your teacher can still review your essay in class." };
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.libraryEssays)
    .where(and(eq(schema.libraryEssays.studentId, u.id), gte(schema.libraryEssays.createdAt, new Date(Date.now() - 864e5))));
  const limit = isVip(u) ? DAILY.vip : DAILY.standard;
  if (Number(n) >= limit) return { ok: false, error: `You’ve used today’s ${limit} AI checks. Come back tomorrow${isVip(u) ? "" : " or get VIP for more"}.` };
  try {
    const r = await assessEssay({ taskNumber: 2, prompt, essay: text, minWords: 250 });
    const id = newId("le");
    await db.insert(schema.libraryEssays).values({ id, studentId: u.id, itemId, prompt, essay: text, words, band: taskBand(r), result: r });
    await audit(u.id, "library.essay_ai", "library_item", itemId, { words });
    revalidatePath(`/student/library/${itemId}/write`);
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: aiError(e) };
  }
}
