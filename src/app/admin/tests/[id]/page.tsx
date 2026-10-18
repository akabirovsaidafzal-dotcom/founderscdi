import { desc, eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import type { TestContent } from "@/lib/tests/types";
import { Builder } from "./builder";

export const metadata = { title: "Test builder" };

export default async function BuilderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(["admin", "content_manager"]);
  const { id } = await params;
  const db = await getDb();
  const [t] = await db.select().from(schema.tests).where(eq(schema.tests.id, id));
  if (!t) notFound();
  const versions = await db
    .select({ id: schema.testVersions.id, version: schema.testVersions.version, createdAt: schema.testVersions.createdAt, notes: schema.testVersions.notes, content: schema.testVersions.content })
    .from(schema.testVersions)
    .where(eq(schema.testVersions.testId, id))
    .orderBy(desc(schema.testVersions.version));
  const current = versions.find((v) => v.id === t.currentVersionId);
  const content = (t.draft ?? current?.content) as TestContent;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.attempts).where(eq(schema.attempts.testId, id));
  return (
    <Builder
      testId={id}
      initial={content}
      status={t.status}
      visibility={t.visibility}
      hasDraft={Boolean(t.draft)}
      versions={versions.map((v) => ({ id: v.id, version: v.version, createdAt: v.createdAt.toISOString(), notes: v.notes }))}
      attempts={Number(n)}
      blob={Boolean(process.env.BLOB_READ_WRITE_TOKEN)}
    />
  );
}
