"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { aiEnabled, aiError, aiJson } from "@/lib/ai";
import { lookupPron, mapLimit, spellCheck } from "@/lib/pronounce";

const staff = () => requireUser(["admin", "content_manager"]);
type Fail = { ok: false; error: string };

const GenWord = z.object({
  word: z.string(),
  ipa: z.string().describe("British IPA between slashes, e.g. /səˈsteɪnəbl/"),
  pos: z.enum(["noun", "verb", "adjective", "adverb", "phrase", "phrasal verb", "collocation"]),
  level: z.enum(["B1", "B2", "C1", "C2"]),
  definition: z.string().describe("Learner-friendly English definition, one sentence."),
  uz: z.string().describe("Uzbek translation (Latin script)."),
  ru: z.string().describe("Russian translation."),
  example: z.string().describe("IELTS-style example sentence using the word."),
  context: z.string().describe("A 2–3 sentence mini text that uses the word naturally, for a guess-the-meaning question."),
  collocations: z.array(z.string()),
});
export type GeneratedWord = z.infer<typeof GenWord>;

/** AI: new words for a topic, with definitions, translations and IPA. Nothing is saved yet. */
export async function generateWords(input: { topic: string; count: number; level: string; unitId?: string }): Promise<{ ok: true; words: GeneratedWord[] } | Fail> {
  const u = await staff();
  const topic = input.topic.trim().slice(0, 120);
  if (!topic) return { ok: false, error: "Type a topic." };
  if (!aiEnabled()) return { ok: false, error: "AI isn't connected yet. Add ANTHROPIC_API_KEY in the server settings." };
  const count = Math.min(30, Math.max(3, Math.round(input.count) || 10));
  const level = ["B1", "B2", "C1", "C2"].includes(input.level) ? input.level : "C1";
  const db = await getDb();
  const existing = input.unitId ? (await db.select({ w: schema.vocabWords.word }).from(schema.vocabWords).where(eq(schema.vocabWords.unitId, input.unitId))).map((r) => r.w) : [];
  try {
    const out = await aiJson({
      system:
        "You are an IELTS vocabulary editor for Uzbek learners. Produce useful, high-frequency academic words for the topic. Spelling must be standard British English and double-checked letter by letter. Translations must be accurate and natural. Never repeat a word the user lists as existing.",
      content: `Topic: ${topic}\nLevel: around ${level}\nNumber of words: ${count}\nAlready in the unit (skip these): ${existing.join(", ") || "none"}`,
      schema: z.object({ words: z.array(GenWord) }),
      effort: "medium",
      maxTokens: 16000,
    });
    const seen = new Set(existing.map((w) => w.toLowerCase()));
    const words = out.words.filter((w) => w.word.trim() && !seen.has(w.word.toLowerCase().trim())).slice(0, count);
    await audit(u.id, "vocab.ai_generate", "vocab_unit", input.unitId ?? null, { topic, count: words.length });
    return { ok: true, words };
  } catch (e) {
    return { ok: false, error: aiError(e) };
  }
}

/** Saves the generated words the creator kept. */
export async function addWords(unitId: string, words: GeneratedWord[]): Promise<{ ok: true; added: number } | Fail> {
  const u = await staff();
  const parsed = z.array(GenWord).max(40).safeParse(words);
  if (!parsed.success) return { ok: false, error: "The word list is not valid." };
  const db = await getDb();
  const [unit] = await db.select({ id: schema.vocabUnits.id }).from(schema.vocabUnits).where(eq(schema.vocabUnits.id, unitId));
  if (!unit) return { ok: false, error: "Unit not found." };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.vocabWords).where(eq(schema.vocabWords.unitId, unitId));
  let i = 0;
  for (const w of parsed.data) {
    await db.insert(schema.vocabWords).values({
      id: newId("vw"),
      unitId,
      word: w.word.trim(),
      ipa: w.ipa.trim(),
      pos: w.pos,
      level: w.level,
      definition: w.definition,
      uz: w.uz,
      ru: w.ru,
      example: w.example,
      context: w.context || w.example,
      collocations: w.collocations.slice(0, 8),
      forms: [],
      sort: Number(n) + i++,
    });
  }
  await audit(u.id, "vocab.ai_add", "vocab_unit", unitId, { count: i });
  revalidatePath("/admin/vocabulary");
  return { ok: true, added: i };
}

export type SpellNote = { id: string; word: string; suggestions: string[]; note?: string };

/** Dictionary check of every word in the unit; with AI connected, also a proofread of definitions and examples. */
export async function checkSpelling(unitId: string): Promise<{ ok: true; notes: SpellNote[]; ai: boolean } | Fail> {
  await staff();
  const db = await getDb();
  const rows = await db.select().from(schema.vocabWords).where(eq(schema.vocabWords.unitId, unitId));
  const notes: SpellNote[] = [];
  const dict = await mapLimit(rows, 5, async (w) => ({ w, sug: await spellCheck(w.word) }));
  for (const { w, sug } of dict) if (sug) notes.push({ id: w.id, word: w.word, suggestions: sug, note: sug.length ? undefined : "Not found in the dictionary" });

  if (aiEnabled() && rows.length) {
    try {
      const out = await aiJson({
        system: "You proofread IELTS vocabulary entries in British English. Report only real spelling or typing mistakes, not style. For each problem give the corrected text.",
        content: JSON.stringify(rows.map((r) => ({ id: r.id, word: r.word, definition: r.definition, example: r.example }))),
        schema: z.object({ problems: z.array(z.object({ id: z.string(), field: z.enum(["word", "definition", "example"]), wrong: z.string(), correct: z.string() })) }),
        effort: "low",
        maxTokens: 8000,
      });
      for (const p of out.problems) {
        const w = rows.find((r) => r.id === p.id);
        if (!w) continue;
        const existing = notes.find((n) => n.id === p.id);
        const msg = `${p.field}: “${p.wrong}” → “${p.correct}”`;
        if (existing) existing.note = existing.note ? `${existing.note} · ${msg}` : msg;
        else notes.push({ id: w.id, word: w.word, suggestions: p.field === "word" ? [p.correct] : [], note: msg });
      }
    } catch {
      // dictionary results still stand
    }
  }
  return { ok: true, notes, ai: aiEnabled() };
}

/** Fills missing pronunciations (IPA) from the dictionary. `unitId` omitted = every unit. */
export async function fillPronunciation(unitId?: string): Promise<{ ok: true; filled: number; missing: number } | Fail> {
  const u = await staff();
  const db = await getDb();
  const rows = await db
    .select({ id: schema.vocabWords.id, word: schema.vocabWords.word })
    .from(schema.vocabWords)
    .where(unitId ? and(eq(schema.vocabWords.unitId, unitId), eq(schema.vocabWords.ipa, "")) : eq(schema.vocabWords.ipa, ""));
  const found = await mapLimit(rows.slice(0, 300), 5, async (r) => ({ id: r.id, ipa: (await lookupPron(r.word)).ipa }));
  let filled = 0;
  for (const f of found) {
    if (!f.ipa) continue;
    await db.update(schema.vocabWords).set({ ipa: f.ipa }).where(inArray(schema.vocabWords.id, [f.id]));
    filled++;
  }
  await audit(u.id, "vocab.fill_ipa", "vocab_unit", unitId ?? null, { filled });
  revalidatePath("/admin/vocabulary");
  return { ok: true, filled, missing: rows.length - filled };
}
