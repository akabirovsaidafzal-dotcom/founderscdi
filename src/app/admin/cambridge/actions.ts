"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getDb, schema } from "@/lib/db";
import { publishVersion } from "@/lib/testbank";
import { validateContent } from "@/lib/tests/engine";
import type { TestContent } from "@/lib/tests/types";
import { CAMBRIDGE_KIND, bookTag } from "@/lib/cambridge";

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function cambridgeTest(id: string) {
  const db = await getDb();
  const [t] = await db.select().from(schema.tests).where(and(eq(schema.tests.id, id), eq(schema.tests.kind, CAMBRIDGE_KIND)));
  return { db, t };
}

const done = () => {
  revalidatePath("/admin/cambridge");
  revalidatePath("/student/cambridge");
};

/** Publishes the draft (a new version), or puts an unpublished test back online. */
export async function publishCambridge(id: string): Promise<Result> {
  const u = await requireUser(["admin", "content_manager"]);
  const { db, t } = await cambridgeTest(id);
  if (!t) return { ok: false, error: "Test not found." };
  if (t.draft) {
    const content = t.draft as TestContent;
    const errors = validateContent(content).filter((i) => i.level === "error" && i.where !== "Audio");
    if (errors.length) return { ok: false, error: `Fix ${errors.length} problem(s) in the editor first. First: ${errors[0].where} — ${errors[0].message}` };
    try {
      await publishVersion(db, t.id, content, u.id, "Cambridge", { allowMissingAudio: true });
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Couldn't publish." };
    }
  } else if (t.currentVersionId) {
    await db.update(schema.tests).set({ status: "published", updatedAt: new Date() }).where(eq(schema.tests.id, t.id));
  } else return { ok: false, error: "Nothing to publish yet." };
  await audit(u.id, "cambridge.publish", "test", t.id);
  done();
  return { ok: true };
}

/** Hides a test from students without losing it (attempts and versions stay). */
export async function unpublishCambridge(id: string): Promise<Result> {
  const u = await requireUser(["admin", "content_manager"]);
  const { db, t } = await cambridgeTest(id);
  if (!t) return { ok: false, error: "Test not found." };
  await db.update(schema.tests).set({ status: "draft", updatedAt: new Date() }).where(eq(schema.tests.id, t.id));
  await audit(u.id, "cambridge.unpublish", "test", t.id);
  done();
  return { ok: true };
}

/** Throws away an unpublished draft; a test students have taken is archived instead of deleted. */
export async function removeCambridge(id: string): Promise<Result> {
  const u = await requireUser(["admin", "content_manager"]);
  const { db, t } = await cambridgeTest(id);
  if (!t) return { ok: false, error: "Test not found." };
  if (t.currentVersionId && t.draft) {
    await db.update(schema.tests).set({ draft: null, updatedAt: new Date() }).where(eq(schema.tests.id, t.id));
    await audit(u.id, "cambridge.discard_draft", "test", t.id);
    done();
    return { ok: true, message: "Draft discarded. The published version stays." };
  }
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.attempts).where(eq(schema.attempts.testId, t.id));
  if (Number(n)) await db.update(schema.tests).set({ status: "archived", updatedAt: new Date() }).where(eq(schema.tests.id, t.id));
  else {
    await db.delete(schema.testVersions).where(eq(schema.testVersions.testId, t.id));
    await db.delete(schema.tests).where(eq(schema.tests.id, t.id));
  }
  await audit(u.id, "cambridge.remove", "test", t.id);
  done();
  return { ok: true };
}

/** Publishes every paper of a book that is ready; reports the ones that still need fixing. */
export async function publishBook(book: number): Promise<Result> {
  await requireUser(["admin", "content_manager"]);
  const db = await getDb();
  const rows = await db
    .select({ id: schema.tests.id, title: schema.tests.title })
    .from(schema.tests)
    .where(and(eq(schema.tests.kind, CAMBRIDGE_KIND), sql`${schema.tests.tags} @> ${JSON.stringify([bookTag(book)])}::jsonb`, sql`${schema.tests.status} <> 'archived'`));
  const failed: string[] = [];
  for (const r of rows) {
    const res = await publishCambridge(r.id);
    if (!res.ok) failed.push(r.title);
  }
  done();
  return failed.length ? { ok: false, error: `Published ${rows.length - failed.length}. Still to fix: ${failed.join(", ")}` } : { ok: true, message: `Published ${rows.length} papers.` };
}
