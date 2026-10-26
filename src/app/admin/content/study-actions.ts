"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { aiEnabled, aiError, aiJson } from "@/lib/ai";
import { LEVEL_GUIDE } from "@/lib/ai-knowledge";
import { checkedWordLevel } from "@/lib/cefr";
import { mapLimit } from "@/lib/pronounce";

export type QuizQ = { q: string; options: string[]; answer: number; why?: string };
export type VocabItem = { word: string; meaning: string; example?: string; level?: string };

const Quiz = z.object({
  questions: z.array(
    z.object({
      q: z.string(),
      options: z.array(z.string()).describe("3 or 4 options; True/False/Not Given style uses exactly those 3."),
      answer: z.number().int().describe("Index of the correct option."),
      why: z.string().describe("One sentence quoting or pointing to the line in the text that proves the answer."),
    }),
  ),
});
const Vocab = z.object({
  words: z.array(z.object({ word: z.string().describe("Exactly as it appears in the text."), meaning: z.string(), example: z.string().describe("The sentence from the text that uses it."), level: z.string() })),
});

/** More quiz questions or vocabulary for a library text: only from the text, never repeating what is there. */
export async function generateStudyItems(input: {
  kind: "quiz" | "vocab";
  count: number;
  title: string;
  body: string;
  existing: string[];
}): Promise<{ ok: true; quiz?: QuizQ[]; vocab?: VocabItem[] } | { ok: false; error: string }> {
  await requireUser(["admin", "content_manager"]);
  if (!aiEnabled()) return { ok: false, error: "AI isn't connected yet." };
  const body = input.body.trim();
  if (body.split(/\s+/).length < 60) return { ok: false, error: "Add the text first (at least a paragraph), so the AI has something to ask about." };
  const count = Math.min(15, Math.max(1, Math.round(input.count) || 5));
  try {
    if (input.kind === "quiz") {
      const o = await aiJson({
        task: "library",
        system: `You write IELTS-style comprehension questions for a reading text. Every answer must be provable from the text alone; mix question types (multiple choice, True/False/Not Given, detail, main idea, vocabulary in context). Do not repeat or rephrase the existing questions. British English. Never change the text.`,
        content: `Title: ${input.title}\nWrite ${count} new questions.\nExisting questions (do not repeat):\n${input.existing.join("\n") || "none"}\n\nText:\n${body.slice(0, 20000)}`,
        schema: Quiz,
      });
      const quiz = o.questions
        .filter((q) => q.q.trim() && q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length)
        .slice(0, count)
        .map((q) => ({ q: q.q.trim(), options: q.options.map((x) => x.trim()), answer: q.answer, why: q.why.trim() }));
      return { ok: true, quiz };
    }
    const o = await aiJson({
      task: "library",
      system: `You pick useful IELTS vocabulary from a text. Only words or phrases that appear in the text, copied exactly; skip the existing ones. Give a learner-friendly meaning and the sentence from the text.
${LEVEL_GUIDE}`,
      content: `Title: ${input.title}\nPick ${count} new items.\nAlready listed (skip): ${input.existing.join(", ") || "none"}\n\nText:\n${body.slice(0, 20000)}`,
      schema: Vocab,
    });
    const lower = body.toLowerCase();
    const picked = o.words.filter((w) => w.word.trim() && lower.includes(w.word.trim().toLowerCase())).slice(0, count);
    const vocab = await mapLimit(picked, 5, async (w) => ({ word: w.word.trim(), meaning: w.meaning.trim(), example: w.example.trim(), level: await checkedWordLevel(w.word.trim(), w.level) }));
    return { ok: true, vocab };
  } catch (e) {
    return { ok: false, error: aiError(e) };
  }
}
