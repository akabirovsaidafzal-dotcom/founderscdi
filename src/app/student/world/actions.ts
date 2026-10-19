"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { audit, notify } from "@/lib/audit";
import { normalizeCharacter } from "@/components/world/avatar";
import type { IeltsResult } from "@/lib/journey";

/** Saves the student's character (boy or girl). Only the avatar key of users.meta changes — progress is untouched. */
export async function saveAvatar(choice: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const u = await requireUser(["student"]);
  const character = normalizeCharacter(choice);
  if (!character) return { ok: false, error: "Choose the boy or the girl." };
  const db = await getDb();
  await db
    .update(schema.users)
    .set({ meta: sql`coalesce(${schema.users.meta}, '{}'::jsonb) || jsonb_build_object('avatar', ${JSON.stringify({ character })}::jsonb)` })
    .where(eq(schema.users.id, u.id));
  revalidatePath("/student");
  revalidatePath("/student/world");
  return { ok: true };
}

// IELTS bands: 0–9 in half-band steps
const band = z.number().min(0).max(9).refine((n) => Number.isInteger(n * 2), "Bands go up in steps of 0.5");
const Result = z.object({
  overall: band,
  listening: band.optional(),
  reading: band.optional(),
  writing: band.optional(),
  speaking: band.optional(),
  testDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** Records the student's own IELTS result (self-reported, not verified). Earlier results are kept. */
export async function recordIeltsResult(input: z.input<typeof Result>) {
  const u = await requireUser(["student"]);
  const parsed = Result.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Please check the scores." };
  const r: IeltsResult = { ...parsed.data, recordedAt: new Date().toISOString() };
  const db = await getDb();
  await db
    .update(schema.users)
    .set({
      meta: sql`jsonb_set(coalesce(${schema.users.meta}, '{}'::jsonb), '{ieltsResults}', coalesce(${schema.users.meta}->'ieltsResults', '[]'::jsonb) || ${JSON.stringify([r])}::jsonb)`,
    })
    .where(eq(schema.users.id, u.id));
  await audit(u.id, "ielts.result_recorded", "user", u.id, { overall: r.overall });
  if (u.teacherId)
    await notify(u.teacherId, { kind: "student", title: `${u.fullName} recorded an IELTS result: ${r.overall.toFixed(1)}`, body: "Self-reported by the student.", link: `/teacher/students/${u.id}` });
  revalidatePath("/student/world");
  revalidatePath("/student");
  return { ok: true as const, result: r };
}
