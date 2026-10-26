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
import { LEVEL_GUIDE } from "@/lib/ai-knowledge";
import { CEFR, bandToCefr, checkedWordLevel } from "@/lib/cefr";
import { describeLevels } from "@/lib/levels";
import { VOCAB_ICON_NAMES } from "@/components/vocab/icon";
import { redirect } from "next/navigation";

const staff = () => requireUser(["admin", "content_manager"]);
type Fail = { ok: false; error: string };

const GenWord = z.object({
  word: z.string(),
  ipa: z.string().describe("British IPA between slashes, e.g. /səˈsteɪnəbl/"),
  pos: z.enum(["noun", "verb", "adjective", "adverb", "phrase", "phrasal verb", "collocation"]),
  level: z.enum(CEFR).describe("This word's own CEFR level, judged word by word with the level guide."),
  definition: z.string().describe("Learner-friendly English definition, one sentence."),
  uz: z.string().describe("Uzbek translation (Latin script)."),
  ru: z.string().describe("Russian translation."),
  example: z.string().describe("IELTS-style example sentence using the word."),
  context: z.string().describe("A 2–3 sentence mini text that uses the word naturally, for a guess-the-meaning question."),
  collocations: z.array(z.string()),
  topicFit: z.number().int().describe("1–5: how typical this word is for the topic. 5 = a teacher would list it for this topic; 3 = loosely related; 1 = unrelated."),
});
export type GeneratedWord = z.infer<typeof GenWord>;

/** AI: new words for a topic, with definitions, translations and IPA. Nothing is saved yet. */
export async function generateWords(input: { topic: string; count: number; level: string; unitId?: string }): Promise<{ ok: true; words: GeneratedWord[] } | Fail> {
  const u = await staff();
  const topic = input.topic.trim().slice(0, 120);
  if (!topic) return { ok: false, error: "Type a topic." };
  if (!aiEnabled()) return { ok: false, error: "AI isn't connected yet. Add OPENAI_API_KEY in the server settings." };
  const count = Math.min(30, Math.max(3, Math.round(input.count) || 10));
  const levels = describeLevels(input.level);
  const db = await getDb();
  const existing = input.unitId ? (await db.select({ w: schema.vocabWords.word }).from(schema.vocabWords).where(eq(schema.vocabWords.unitId, input.unitId))).map((r) => r.w) : [];
  try {
    const out = await aiJson({
      task: "vocab",
      system: `IELTS vocabulary editor for Uzbek learners. Give words that clearly belong to the topic — words an IELTS teacher would put on a vocabulary list for it and that students need to speak and write about it (e.g. "Leisure time" → hobby, pastime, unwind, socialise, recreational, sedentary). Never add words just to reach a level: if the topic has few C2 words, give fewer C2 words. Label every word with its OWN true level.
${LEVEL_GUIDE}
Standard British spelling, checked letter by letter. British IPA. Accurate, natural uz (Latin script) / ru translations. Skip words listed as existing.`,
      content: `Topic: ${topic}\nWanted levels: ${levels}\nNumber of words: ${count + 4} (the least fitting will be dropped)\nAlready in the unit (skip these): ${existing.join(", ") || "none"}`,
      schema: z.object({ words: z.array(GenWord) }),
    });
    const seen = new Set(existing.map((w) => w.toLowerCase()));
    // only words that clearly belong to the topic, best fitting first
    const raw = out.words
      .filter((w) => w.word.trim() && !seen.has(w.word.toLowerCase().trim()) && w.topicFit >= 4)
      .sort((a, b) => b.topicFit - a.topicFit)
      .slice(0, count);
    // every level is re-checked against word frequency, and the IPA comes from the dictionary when it has the word
    const words = await mapLimit(raw, 5, async (w) => {
      const [lvl, pron] = await Promise.all([checkedWordLevel(w.word.trim(), w.level), lookupPron(w.word.trim())]);
      return { ...w, level: lvl, ipa: pron.ipa || w.ipa };
    });
    await audit(u.id, "vocab.ai_generate", "vocab_unit", input.unitId ?? null, { topic, count: words.length });
    return { ok: true, words };
  } catch (e) {
    return { ok: false, error: aiError(e) };
  }
}

/** A one-line description and a fitting icon for a topic, from its title. */
export async function suggestUnitDetails(title: string): Promise<{ ok: true; description: string; icon: string } | Fail> {
  await staff();
  const t = title.trim().slice(0, 120);
  if (!t) return { ok: false, error: "Type the title first." };
  if (!aiEnabled()) return { ok: false, error: "AI isn't connected yet." };
  try {
    const o = await aiJson({
      task: "vocab",
      system: "You describe IELTS vocabulary topics for students. One short, friendly line (max 14 words) saying what the words help them talk and write about. British English. Pick the single best icon from the list.",
      content: `Topic: ${t}`,
      schema: z.object({ description: z.string(), icon: z.enum(VOCAB_ICON_NAMES as [string, ...string[]]) }),
    });
    return { ok: true, description: o.description.trim(), icon: o.icon };
  } catch (e) {
    return { ok: false, error: aiError(e) };
  }
}

/** One step: a new topic unit, its words generated by AI (definitions, translations, examples, IPA, levels) and saved. */
export async function createTopicWithAi(form: FormData) {
  const u = await staff();
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  const count = Number(form.get("count") ?? 15);
  const level = String(form.get("level") ?? "mixed");
  if (!title) throw new Error("Type a topic.");
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.vocabUnits);
  const id = newId("vu");
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "topic"}-${id.slice(-4)}`;
  const d = await suggestUnitDetails(title);
  await db.insert(schema.vocabUnits).values({ id, slug, title, topic: title, description: d.ok ? d.description : `${title}: IELTS vocabulary`, icon: d.ok ? d.icon : "BookOpen", sort: Number(n), status: "draft" });
  await audit(u.id, "vocab.unit_create_ai", "vocab_unit", id, { title, count });
  const g = await generateWords({ topic: title, count, level, unitId: id });
  if (g.ok) await addWords(id, g.words);
  redirect(`/admin/vocabulary?unit=${id}${g.ok ? "" : `&ai_error=${encodeURIComponent(g.error)}`}`);
}

/** Re-checks the level of every word (and every library item) against the official rules. */
export async function recheckLevels(): Promise<{ ok: true; words: number; changed: number; library: number } | Fail> {
  const u = await staff();
  const db = await getDb();
  const rows = await db.select({ id: schema.vocabWords.id, word: schema.vocabWords.word, level: schema.vocabWords.level }).from(schema.vocabWords);
  const checked = await mapLimit(rows, 6, async (r) => ({ ...r, next: await checkedWordLevel(r.word, r.level) }));
  let changed = 0;
  for (const c of checked) {
    if (c.next === c.level) continue;
    await db.update(schema.vocabWords).set({ level: c.next }).where(eq(schema.vocabWords.id, c.id));
    changed++;
  }
  // library items: the CEFR level must match the band (C1 = 7–8, B2 = 5.5–6.5 …)
  const items = await db.select({ id: schema.libraryItems.id, band: schema.libraryItems.band, level: schema.libraryItems.level }).from(schema.libraryItems);
  let library = 0;
  for (const it of items) {
    if (typeof it.band !== "number") continue;
    const want = bandToCefr(it.band);
    if (it.level === want) continue;
    await db.update(schema.libraryItems).set({ level: want }).where(eq(schema.libraryItems.id, it.id));
    library++;
  }
  await audit(u.id, "levels.recheck", "vocab_unit", null, { words: rows.length, changed, library });
  revalidatePath("/admin/vocabulary");
  return { ok: true, words: rows.length, changed, library };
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
        task: "spell",
        system: "You proofread IELTS vocabulary entries in British English. Report only real spelling or typing mistakes, not style. For each problem give the corrected text.",
        content: rows.map((r) => `${r.id}\t${r.word}\t${r.definition}\t${r.example}`).join("\n"),
        schema: z.object({ problems: z.array(z.object({ id: z.string(), field: z.enum(["word", "definition", "example"]), wrong: z.string(), correct: z.string() })) }),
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
export async function fillPronunciation(unitId?: string): Promise<{ ok: true; filled: number; missing: number; total: number } | Fail> {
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
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.vocabWords).where(unitId ? eq(schema.vocabWords.unitId, unitId) : sql`true`);
  return { ok: true, filled, missing: rows.length - filled, total: Number(n) };
}
