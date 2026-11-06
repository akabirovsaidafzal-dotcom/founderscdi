import { and, eq, sql } from "drizzle-orm";
import type { DB } from "./db";
import { schema } from "./db";
import { newId } from "./ids";
import { countQuestions, questionTypes, validateContent } from "./tests/engine";
import type { TestContent } from "./tests/types";

/*
 * Test bank. Publishing never edits a version in place: it appends a new test_versions row
 * and moves tests.current_version_id. Old attempts keep pointing at the version they were
 * taken on, so historical results stay exactly as they were.
 */

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export async function publishVersion(db: DB, testId: string, content: TestContent, userId: string | null, notes?: string, opts: { allowMissingAudio?: boolean } = {}) {
  // Cambridge listening papers go live before the admin uploads the recording; students see "audio coming soon"
  const errors = validateContent(content).filter((i) => i.level === "error" && !(opts.allowMissingAudio && i.where === "Audio"));
  if (errors.length) throw new Error(`Cannot publish: ${errors.length} problem(s). First: ${errors[0].where} — ${errors[0].message}`);
  const [{ v }] = await db
    .select({ v: sql<number>`coalesce(max(${schema.testVersions.version}), 0)::int` })
    .from(schema.testVersions)
    .where(eq(schema.testVersions.testId, testId));
  const versionId = newId("tv");
  await db.insert(schema.testVersions).values({
    id: versionId,
    testId,
    version: Number(v) + 1,
    content,
    durationMin: content.durationMin,
    questionCount: countQuestions(content),
    questionTypes: questionTypes(content),
    notes,
    createdBy: userId,
  });
  await db
    .update(schema.tests)
    .set({ currentVersionId: versionId, status: "published", title: content.title, draft: null, updatedAt: new Date() })
    .where(eq(schema.tests.id, testId));
  return versionId;
}

export async function createTest(
  db: DB,
  input: {
    content: TestContent;
    number?: number;
    kind?: "test" | "drill" | "cambridge";
    visibility?: "practice" | "mock_only";
    tags?: string[];
    publish?: boolean;
    userId?: string | null;
    slug?: string;
    allowMissingAudio?: boolean;
  },
) {
  const { content } = input;
  let number = input.number;
  if (!number) {
    const [{ n }] = await db
      .select({ n: sql<number>`coalesce(max(${schema.tests.number}), 0)::int` })
      .from(schema.tests)
      .where(and(eq(schema.tests.skill, content.skill), eq(schema.tests.kind, input.kind ?? "test")));
    number = Number(n) + 1;
  }
  const id = newId("tst");
  let slug = input.slug ?? `${content.skill}-${number}-${slugify(content.title)}`;
  const [clash] = await db.select({ id: schema.tests.id }).from(schema.tests).where(eq(schema.tests.slug, slug));
  if (clash) slug = `${slug}-${id.slice(-5)}`;
  await db.insert(schema.tests).values({
    id,
    slug,
    skill: content.skill,
    kind: input.kind ?? "test",
    number,
    title: content.title,
    status: "draft",
    visibility: input.visibility ?? "practice",
    tags: input.tags ?? [],
    draft: input.publish ? null : content,
    createdBy: input.userId ?? null,
  });
  if (input.publish) await publishVersion(db, id, content, input.userId ?? null, "Initial version", { allowMissingAudio: input.allowMissingAudio });
  return id;
}
