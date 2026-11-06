import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Skill } from "./tests/types";

/*
 * Cambridge IELTS Academic books (18, 19, 20, 21 … and any future book an admin uploads).
 * Every Listening, Reading and Writing paper is an ordinary test row, so the exam runner, scoring,
 * analysis and history all work as they do for the rest of the bank. What makes it "Cambridge":
 *   kind = "cambridge", tags = ["book:21", "test:3"], number = book * 10 + test (stable order).
 * Speaking is never imported.
 */

export const CAMBRIDGE_KIND = "cambridge" as const;
export const CAMBRIDGE_SKILLS = ["listening", "reading", "writing"] as const satisfies readonly Skill[];
export type CambridgeSkill = (typeof CAMBRIDGE_SKILLS)[number];

export const bookTag = (book: number) => `book:${book}`;
export const testTag = (test: number) => `test:${test}`;
export const cambridgeTags = (book: number, test: number) => [bookTag(book), testTag(test)];
export const cambridgeNumber = (book: number, test: number) => book * 10 + test;
export const cambridgeTitle = (book: number, test: number, skill: Skill) => `Cambridge ${book} · Test ${test} · ${skill[0].toUpperCase()}${skill.slice(1)}`;

export function parseTags(tags: string[]) {
  const num = (p: string) => {
    const t = tags.find((x) => x.startsWith(p));
    const n = t ? Number(t.slice(p.length)) : NaN;
    return Number.isFinite(n) ? n : null;
  };
  return { book: num("book:"), test: num("test:") };
}

/** Test 1 of every book is open to everyone; the rest need VIP (like the rest of the bank). */
export const isFreeCambridge = (tags: string[]) => parseTags(tags).test === 1;

export type CambridgeRow = {
  id: string;
  book: number;
  test: number;
  skill: CambridgeSkill;
  title: string;
  status: string;
  hasDraft: boolean;
  questionCount: number | null;
  durationMin: number | null;
  partCount: number | null;
  types: string[];
  /** listening only: false until the admin uploads the recording */
  hasAudio: boolean;
  updatedAt: Date;
};

/** Every Cambridge test, optionally only the published ones (what students see). */
export async function cambridgeTests(opts: { published?: boolean } = {}): Promise<CambridgeRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: schema.tests.id,
      skill: schema.tests.skill,
      title: schema.tests.title,
      status: schema.tests.status,
      tags: schema.tests.tags,
      draft: sql<boolean>`${schema.tests.draft} is not null`,
      updatedAt: schema.tests.updatedAt,
      questionCount: schema.testVersions.questionCount,
      durationMin: schema.testVersions.durationMin,
      types: schema.testVersions.questionTypes,
      partCount: sql<number | null>`jsonb_array_length(${schema.testVersions.content}->'parts')`,
      hasAudio: sql<boolean>`coalesce(nullif(${schema.testVersions.content}->>'audioUrl', '') is not null or jsonb_path_exists(${schema.testVersions.content}, '$.parts[*].audioUrl ? (@ != "")'), false)`,
    })
    .from(schema.tests)
    .leftJoin(schema.testVersions, eq(schema.testVersions.id, schema.tests.currentVersionId))
    .where(
      and(
        eq(schema.tests.kind, CAMBRIDGE_KIND),
        opts.published ? eq(schema.tests.status, "published") : inArray(schema.tests.status, ["draft", "published"]),
        inArray(schema.tests.skill, [...CAMBRIDGE_SKILLS]),
      ),
    )
    .orderBy(asc(schema.tests.number), asc(schema.tests.skill));
  const out: CambridgeRow[] = [];
  for (const r of rows) {
    const { book, test } = parseTags(r.tags);
    if (book === null || test === null) continue;
    out.push({
      id: r.id,
      book,
      test,
      skill: r.skill as CambridgeSkill,
      title: r.title,
      status: r.status,
      hasDraft: Boolean(r.draft),
      questionCount: r.questionCount ?? null,
      durationMin: r.durationMin ?? null,
      partCount: r.partCount === null ? null : Number(r.partCount),
      types: r.types ?? [],
      hasAudio: Boolean(r.hasAudio),
      updatedAt: r.updatedAt,
    });
  }
  return out;
}

/** book → test → skill → row */
export function byBook(rows: CambridgeRow[]) {
  const books = new Map<number, Map<number, Partial<Record<CambridgeSkill, CambridgeRow>>>>();
  for (const r of rows) {
    const tests = books.get(r.book) ?? new Map();
    const t = tests.get(r.test) ?? {};
    t[r.skill] = r;
    tests.set(r.test, t);
    books.set(r.book, tests);
  }
  return [...books.entries()].sort((a, b) => b[0] - a[0]).map(([book, tests]) => ({ book, tests: [...tests.entries()].sort((a, b) => a[0] - b[0]).map(([test, skills]) => ({ test, skills })) }));
}

/** A listening paper can only be taken once its recording is attached. */
export function audioMissing(content: { skill: string; audioUrl?: string; parts: { audioUrl?: string }[] }) {
  return content.skill === "listening" && !content.audioUrl && !content.parts.some((p) => p.audioUrl);
}
