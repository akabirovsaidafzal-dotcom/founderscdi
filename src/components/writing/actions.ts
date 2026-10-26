"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { requestWritingAssessment } from "@/lib/writing";
import { aiSelfTest } from "@/lib/ai";
import { audit } from "@/lib/audit";

/** Runs the AI writing check now (the automatic one after submit may have failed) and reports why if it can't. */
export async function checkWritingNow(attemptId: string): Promise<{ ok: boolean; error?: string }> {
  const u = await requireUser();
  const db = await getDb();
  const [a] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, attemptId));
  if (!a || a.skill !== "writing" || a.status === "in_progress") return { ok: false, error: "This writing can’t be checked." };
  if (a.studentId !== u.id && !["admin", "teacher", "content_manager"].includes(u.role)) return { ok: false, error: "This writing can’t be checked." };
  const done = await db
    .select({ id: schema.writingAssessments.id })
    .from(schema.writingAssessments)
    .where(and(eq(schema.writingAssessments.attemptId, attemptId), eq(schema.writingAssessments.source, "ai")));
  if (done.length) return { ok: true };
  const r = await requestWritingAssessment(attemptId);
  revalidatePath("/", "layout");
  return r.queued ? { ok: true } : { ok: false, error: r.error ?? "The AI checker isn’t connected yet." };
}

/** Admin: one tiny AI request to confirm the key, credit and model work. */
export async function testAi() {
  await requireUser(["admin"]);
  return aiSelfTest();
}

/** Admin only: mark the essays again with the AI. The new estimate is added; older ones stay in the history. */
export async function reassessWriting(attemptId: string): Promise<{ ok: boolean; error?: string }> {
  const u = await requireUser(["admin"]);
  const db = await getDb();
  const [a] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, attemptId));
  if (!a || a.skill !== "writing" || a.status === "in_progress") return { ok: false, error: "This writing can’t be reassessed." };
  const r = await requestWritingAssessment(attemptId);
  await audit(u.id, "writing.reassess", "attempt", attemptId, { ok: r.queued });
  revalidatePath("/", "layout");
  return r.queued ? { ok: true, error: r.error } : { ok: false, error: r.error ?? "The AI checker isn’t connected yet." };
}
