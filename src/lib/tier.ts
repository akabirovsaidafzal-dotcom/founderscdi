import { isFreeCambridge } from "./cambridge";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { SessionUser } from "./auth";

/*
 * Tariffs.
 *   Standard (free): every practice test of each section (full and parts), 1 exam mock, 3 vocabulary topics,
 *                    3 typing essays, 3 items of each library kind. Question-type drills and teacher
 *                    practice assignments stay open.
 *   VIP:             everything.
 * Staff are never limited. Only the super admin grants or removes VIP (users.tier).
 * "First" = the order students see in each list, so what's free never jumps around.
 */

export const FREE = { tests: 1000, mocks: 1, vocab: 3, typing: 3, library: 3 } as const;

export type Tier = "standard" | "vip";
export const isVip = (u: Pick<SessionUser, "role" | "tier">) => u.role !== "student" || u.tier === "vip";

export async function freeTestIds() {
  const db = await getDb();
  const rows = await db
    .select({ id: schema.tests.id, skill: schema.tests.skill })
    .from(schema.tests)
    .where(and(eq(schema.tests.status, "published"), eq(schema.tests.visibility, "practice"), eq(schema.tests.kind, "test")))
    .orderBy(asc(schema.tests.number));
  const per: Record<string, number> = {};
  const out = new Set<string>();
  for (const r of rows) if ((per[r.skill] = (per[r.skill] ?? 0) + 1) <= FREE.tests) out.add(r.id);
  return out;
}

export async function freeVocabUnitIds() {
  const db = await getDb();
  const rows = await db.select({ id: schema.vocabUnits.id }).from(schema.vocabUnits).where(eq(schema.vocabUnits.status, "published")).orderBy(asc(schema.vocabUnits.sort)).limit(FREE.vocab);
  return new Set(rows.map((r) => r.id));
}

export async function freeTypingIds() {
  const db = await getDb();
  const rows = await db
    .select({ id: schema.typingTexts.id })
    .from(schema.typingTexts)
    .where(eq(schema.typingTexts.status, "published"))
    .orderBy(asc(schema.typingTexts.band), asc(schema.typingTexts.sort))
    .limit(FREE.typing);
  return new Set(rows.map((r) => r.id));
}

/** First 3 of each kind, in the order the library shows them (newest first). */
export async function freeLibraryIds() {
  const db = await getDb();
  const rows = await db
    .select({ id: schema.libraryItems.id, kind: schema.libraryItems.kind })
    .from(schema.libraryItems)
    .where(sql`${schema.libraryItems.status} = 'published' or (${schema.libraryItems.status} = 'scheduled' and ${schema.libraryItems.publishAt} <= now())`)
    .orderBy(desc(schema.libraryItems.createdAt));
  const per: Record<string, number> = {};
  const out = new Set<string>();
  for (const r of rows) if ((per[r.kind] = (per[r.kind] ?? 0) + 1) <= FREE.library) out.add(r.id);
  return out;
}

/** Exam mocks a Standard student has already used (they can always finish those). */
export async function usedMockIds(studentId: string) {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ id: schema.attempts.assignmentId })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), eq(schema.attempts.mode, "mock")));
  return new Set(rows.map((r) => r.id).filter((x): x is string => !!x));
}

export class VipRequired extends Error {
  status = 403;
  constructor(what: string) {
    super(`${what} is part of VIP. Your Standard plan includes the first ones for free.`);
  }
}

/** Server-side check before a test or mock section starts. */
export async function assertCanStart(u: Pick<SessionUser, "id" | "role" | "tier">, test: { id: string; kind: string; tags?: string[] }, opts: { assignment?: { id: string; kind: string } | null; scopeKind: string }) {
  if (isVip(u)) return;
  if (opts.assignment?.kind === "exam_mock") {
    const used = await usedMockIds(u.id);
    if (used.has(opts.assignment.id) || used.size < FREE.mocks) return;
    throw new VipRequired("Another exam mock");
  }
  if (opts.assignment || test.kind === "drill" || opts.scopeKind === "questions") return;
  if (test.kind === "cambridge") {
    if (isFreeCambridge(test.tags ?? [])) return;
    throw new VipRequired("This Cambridge test");
  }
  if (!(await freeTestIds()).has(test.id)) throw new VipRequired("This test");
}
