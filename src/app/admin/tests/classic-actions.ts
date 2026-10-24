"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { createTest, publishVersion } from "@/lib/testbank";
import { convertLegacy, type LegacyTest } from "@/lib/tests/legacy";
import { validateContent, type Issue } from "@/lib/tests/engine";

/* Saves a test written in the Classic editor (the founderscdi.uz / tests.zip JSON format). */

const Classic = z.object({
  title: z.string().trim().min(1, "Add a title.").max(200),
  type: z.enum(["READING", "LISTENING", "WRITING", "SPEAKING"]),
  duration: z.number().int().min(1).max(240),
  description: z.string().max(2000).optional(),
  audioUrl: z.string().max(2000).optional(),
  passages: z.array(z.object({ id: z.string(), title: z.string(), content: z.string() })).max(6).optional(),
  questions: z.array(z.looseObject({ id: z.string(), type: z.string() })).max(80),
});

export type ClassicSave = { ok: true; id: string; published: boolean; issues: Issue[] } | { ok: false; error: string; issues?: Issue[] };

export async function saveClassic(input: { testId?: string; raw: LegacyTest; publish: boolean }): Promise<ClassicSave> {
  const u = await requireUser(["admin", "content_manager"]);
  const parsed = Classic.safeParse(input.raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "The test isn't complete." };
  const content = convertLegacy(parsed.data as LegacyTest);
  const issues = validateContent(content);
  const errors = issues.filter((i) => i.level === "error");
  const db = await getDb();

  if (!input.testId) {
    const publish = input.publish && !errors.length;
    const id = await createTest(db, { content, publish, userId: u.id });
    await audit(u.id, "test.create_classic", "test", id, { publish });
    revalidatePath("/admin/tests");
    if (input.publish && errors.length) return { ok: false, error: `Saved as a draft. Fix ${errors.length} problem(s) to publish.`, issues };
    return { ok: true, id, published: publish, issues };
  }

  const [t] = await db.select({ id: schema.tests.id }).from(schema.tests).where(eq(schema.tests.id, input.testId));
  if (!t) return { ok: false, error: "Test not found." };
  await db.update(schema.tests).set({ draft: content, title: content.title, updatedAt: new Date() }).where(eq(schema.tests.id, t.id));
  if (input.publish) {
    if (errors.length) return { ok: false, error: `Draft saved. Fix ${errors.length} problem(s) to publish.`, issues };
    await publishVersion(db, t.id, content, u.id, "Classic editor");
    await audit(u.id, "test.publish", "test", t.id, { editor: "classic" });
  }
  revalidatePath("/admin/tests");
  return { ok: true, id: t.id, published: input.publish, issues };
}
