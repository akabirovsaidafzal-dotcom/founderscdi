"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { parseCsv } from "@/lib/csv";
import { slugify } from "@/lib/testbank";
import { lookupPron } from "@/lib/pronounce";

const staff = () => requireUser(["admin", "content_manager"]);

export async function saveUnit(form: FormData) {
  const u = await staff();
  const db = await getDb();
  const id = String(form.get("id") ?? "");
  const title = String(form.get("title") ?? "").trim();
  if (!title) throw new Error("Title required");
  const values = {
    title,
    topic: String(form.get("topic") ?? title).trim(),
    description: String(form.get("description") ?? "").trim(),
    icon: String(form.get("icon") ?? "BookOpen"),
    status: (form.get("status") === "draft" ? "draft" : "published") as "draft" | "published",
  };
  if (id) await db.update(schema.vocabUnits).set(values).where(eq(schema.vocabUnits.id, id));
  else {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.vocabUnits);
    const nid = newId("vu");
    await db.insert(schema.vocabUnits).values({ id: nid, slug: `${slugify(title)}-${nid.slice(-4)}`, sort: Number(n), ...values });
    await audit(u.id, "vocab.unit_create", "vocab_unit", nid);
    redirect(`/admin/vocabulary?unit=${nid}`);
  }
  await audit(u.id, "vocab.unit_update", "vocab_unit", id);
  revalidatePath("/admin/vocabulary");
}

export async function saveWord(form: FormData) {
  const u = await staff();
  const db = await getDb();
  const id = String(form.get("id") ?? "");
  const unitId = String(form.get("unitId"));
  const v = {
    word: String(form.get("word") ?? "").trim(),
    ipa: String(form.get("ipa") ?? "").trim().slice(0, 80),
    pos: String(form.get("pos") ?? "").trim() || "noun",
    definition: String(form.get("definition") ?? "").trim(),
    uz: String(form.get("uz") ?? "").trim(),
    ru: String(form.get("ru") ?? "").trim(),
    example: String(form.get("example") ?? "").trim(),
    context: String(form.get("context") ?? "").trim(),
    collocations: String(form.get("collocations") ?? "").split(/[;,]/).map((s) => s.trim()).filter(Boolean),
    level: String(form.get("level") ?? "B2"),
  };
  if (!v.word || !v.definition) throw new Error("Word and definition are required");
  if (!v.ipa) v.ipa = (await lookupPron(v.word)).ipa;
  if (id) await db.update(schema.vocabWords).set(v).where(eq(schema.vocabWords.id, id));
  else {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.vocabWords).where(eq(schema.vocabWords.unitId, unitId));
    await db.insert(schema.vocabWords).values({ id: newId("vw"), unitId, sort: Number(n), forms: [], ...v, context: v.context || v.example });
  }
  await audit(u.id, id ? "vocab.word_update" : "vocab.word_add", "vocab_word", id || null, { word: v.word });
  revalidatePath("/admin/vocabulary");
}

export async function deleteWord(form: FormData) {
  const u = await staff();
  const db = await getDb();
  const id = String(form.get("id"));
  await db.delete(schema.vocabProgress).where(eq(schema.vocabProgress.wordId, id));
  await db.delete(schema.vocabWords).where(eq(schema.vocabWords.id, id));
  await audit(u.id, "vocab.word_delete", "vocab_word", id);
  revalidatePath("/admin/vocabulary");
}

/** CSV columns: word, pos, definition, uz, ru, example, context, collocations, level */
export async function importWords(form: FormData) {
  const u = await staff();
  const unitId = String(form.get("unitId"));
  const file = form.get("file") as File | null;
  if (!file?.size) throw new Error("Choose a CSV file");
  const rows = parseCsv(await file.text());
  const db = await getDb();
  let n = 0;
  for (const r of rows) {
    if (!r.word || !r.definition) continue;
    await db.insert(schema.vocabWords).values({
      id: newId("vw"),
      unitId,
      word: r.word,
      pos: r.pos || "noun",
      definition: r.definition,
      uz: r.uz ?? "",
      ru: r.ru ?? "",
      example: r.example ?? "",
      context: r.context || r.example || "",
      collocations: (r.collocations ?? "").split(/[;,]/).map((s) => s.trim()).filter(Boolean),
      level: r.level || "B2",
      sort: 100 + n,
      forms: [],
    });
    n++;
  }
  await audit(u.id, "vocab.import", "vocab_unit", unitId, { count: n });
  revalidatePath("/admin/vocabulary");
}

export async function saveTypingText(form: FormData) {
  const u = await staff();
  const db = await getDb();
  const id = String(form.get("id") ?? "");
  const v = {
    band: Number(form.get("band")) || 7,
    title: String(form.get("title") ?? "").trim(),
    taskType: String(form.get("taskType") ?? "Task 2"),
    prompt: String(form.get("prompt") ?? "").trim(),
    body: String(form.get("body") ?? "").trim(),
    status: (form.get("status") === "draft" ? "draft" : "published") as "draft" | "published",
  };
  if (!v.title || !v.body) throw new Error("Title and text are required");
  if (id) await db.update(schema.typingTexts).set(v).where(eq(schema.typingTexts.id, id));
  else await db.insert(schema.typingTexts).values({ id: newId("tt"), sort: 100, ...v });
  await audit(u.id, id ? "typing.update" : "typing.create", "typing_text", id || null);
  redirect("/admin/vocabulary?tab=typing");
}
