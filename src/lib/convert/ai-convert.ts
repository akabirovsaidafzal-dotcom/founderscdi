import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { aiJson } from "@/lib/ai";
import type { Issue } from "@/lib/tests/engine";
import type { Part, QuestionGroup, Skill, TestContent } from "@/lib/tests/types";
import type { LibraryDraft } from "./library";

/* ───────── shapes the AI must return ───────── */

const RENDERS = ["TFNG", "YNNG", "MCQ_SINGLE", "MCQ_MULTIPLE", "MATCHING", "MAP_LABELING", "COMPLETION", "TABLE_COMPLETION", "FLOW_CHART"] as const;
const CATEGORIES = [
  "TRUE_FALSE_NOT_GIVEN", "YES_NO_NOT_GIVEN", "MULTIPLE_CHOICE", "MULTIPLE_CHOICE_MULTI", "MATCHING_HEADINGS", "MATCHING_INFORMATION",
  "MATCHING_FEATURES", "MATCHING_SENTENCE_ENDINGS", "SUMMARY_COMPLETION", "SENTENCE_COMPLETION", "NOTE_COMPLETION", "FORM_COMPLETION",
  "TABLE_COMPLETION", "FLOW_CHART_COMPLETION", "MAP_LABELING", "SHORT_ANSWER", "MATCHING",
] as const;

const Opt = z.object({ id: z.string(), text: z.string() });
const AiQuestion = z.object({
  number: z.number().int(),
  numbers: z.array(z.number().int()).describe("Only for MCQ_MULTIPLE: every number this item covers, e.g. [19, 20]. Otherwise empty."),
  text: z.string().describe("Question stem. COMPLETION stems contain exactly one [BLANK]."),
  answer: z.string().describe("Correct answer. TFNG: TRUE/FALSE/NOT GIVEN. Letters for MCQ/matching. MCQ_MULTIPLE: letters joined by commas, e.g. A,C. Empty if the file has no key."),
  alternatives: z.array(z.string()),
  wordLimit: z.number().int().describe("Max words for COMPLETION, 0 if none."),
  options: z.array(Opt).describe("MCQ options for this question; empty otherwise."),
  explanation: z.string(),
});
const AiGroup = z.object({
  render: z.enum(RENDERS),
  category: z.enum(CATEGORIES),
  instruction: z.string(),
  title: z.string(),
  options: z.array(Opt).describe("Shared option list for MATCHING / MAP_LABELING (A–H or i–x); empty otherwise."),
  optionsLabel: z.string(),
  choose: z.number().int().describe("MCQ_MULTIPLE: how many letters to choose; 0 otherwise."),
  tableHeaders: z.array(z.string()),
  tableRows: z.array(z.array(z.string())).describe("TABLE_COMPLETION rows; put [BLANK] where each answer goes."),
  questions: z.array(AiQuestion),
});
const AiPart = z.object({
  title: z.string(),
  passageTitle: z.string(),
  passage: z.string().describe("Reading: full passage text, paragraphs separated by blank lines, paragraph letters kept (A, B…). Empty for other skills."),
  transcript: z.string(),
  writingPrompt: z.string(),
  writingInstruction: z.string(),
  groups: z.array(AiGroup),
});
const AiTest = z.object({ title: z.string(), durationMin: z.number().int(), parts: z.array(AiPart) });

const RULES = `You convert IELTS test papers into Founders CDI JSON.
- Keep the original wording exactly. Never invent questions, passages or answers. If the answer key is missing, leave "answer" empty.
- Reading: one part per passage. Listening: one part per section. Writing: one part per task (writingPrompt + writingInstruction).
- Question numbers must be continuous and unique across the whole test.
- COMPLETION / SHORT_ANSWER stems contain exactly one [BLANK] where the student writes.
- MATCHING_HEADINGS: options are the roman-numeral headings (ids i, ii, iii…); questions are the paragraphs.
- MCQ_SINGLE: options live on the question. MCQ_MULTIPLE: one item, "numbers" lists every number it covers.
- TFNG answers are TRUE/FALSE/NOT GIVEN; YNNG answers are YES/NO/NOT GIVEN.
- Fix obvious OCR damage (broken words, page headers, page numbers) but nothing else.`;

/* ───────── tests ───────── */

export async function aiConvertTest(input: { text: string; pdf?: Uint8Array }, skill: Skill, title: string): Promise<TestContent> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (input.pdf) content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(input.pdf).toString("base64") } });
  content.push({ type: "text", text: `Skill: ${skill}. Working title: ${title}.\n${input.pdf ? "The paper is the attached PDF." : `Paper text:\n\n${input.text}`}` });
  const out = await aiJson({ system: RULES, content, schema: AiTest, effort: "medium" });
  return fromAi(out, skill, title);
}

export async function aiFixTest(test: TestContent, issues: Issue[]): Promise<TestContent> {
  const list = issues.map((i) => `- [${i.level}] ${i.where}: ${i.message} (${i.fix})`).join("\n");
  const out = await aiJson({
    system: RULES + "\nYou receive a converted test with validation problems. Return the whole test with the problems fixed; change nothing else.",
    content: `Problems:\n${list}\n\nTest JSON:\n${JSON.stringify(test)}`,
    schema: AiTest,
    effort: "medium",
  });
  return fromAi(out, test.skill, test.title);
}

function fromAi(t: z.infer<typeof AiTest>, skill: Skill, title: string): TestContent {
  let n = 0;
  const uid = (p: string) => `${p}${(++n).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const parts: Part[] = t.parts.map((p, i) => {
    const part: Part = {
      id: uid("p"),
      number: i + 1,
      title: p.title || `Part ${i + 1}`,
      groups: p.groups.map((g): QuestionGroup => ({
        id: uid("g"),
        render: g.render,
        category: g.category,
        instruction: g.instruction,
        ...(g.title ? { title: g.title } : {}),
        ...(g.options.length ? { options: g.options } : {}),
        ...(g.optionsLabel ? { optionsLabel: g.optionsLabel } : {}),
        ...(g.choose ? { choose: g.choose } : {}),
        ...(g.tableRows.length ? { table: { headers: g.tableHeaders, rows: g.tableRows } } : {}),
        questions: g.questions.map((q) => ({
          id: uid("q"),
          number: q.number,
          ...(q.numbers.length > 1 ? { numbers: q.numbers } : {}),
          text: q.text,
          answer: g.render === "MCQ_MULTIPLE" ? q.answer.split(/[,\s]+/).filter(Boolean) : q.answer,
          ...(q.alternatives.length ? { alternatives: q.alternatives } : {}),
          ...(q.wordLimit ? { wordLimit: q.wordLimit } : {}),
          ...(q.options.length ? { options: q.options } : {}),
          ...(q.explanation ? { explanation: q.explanation } : {}),
        })),
      })),
    };
    if (skill === "reading") part.passage = { title: p.passageTitle || part.title, content: p.passage };
    if (p.transcript) part.transcript = p.transcript;
    if (skill === "writing") {
      const num = (i === 0 && t.parts.length > 1 ? 1 : /1/.test(p.title) ? 1 : 2) as 1 | 2;
      part.task = { number: num, prompt: p.writingPrompt, instruction: p.writingInstruction, minWords: num === 1 ? 150 : 250, suggestedMinutes: num === 1 ? 20 : 40 };
    }
    return part;
  });
  return { schema: 1, skill, title: t.title || title, durationMin: t.durationMin || ({ reading: 60, listening: 30, writing: 60, speaking: 15 } as const)[skill], parts };
}

/* ───────── library (articles, podcasts, videos, essays) ───────── */

const AiLibrary = z.object({
  title: z.string(),
  summary: z.string().describe("One or two sentences."),
  body: z.string().describe("The full cleaned text (article body or transcript). Paragraphs separated by blank lines."),
  url: z.string().describe("Source / audio / video link if present, else empty."),
  level: z.enum(["B1", "B2", "C1", "C2"]),
  band: z.number(),
  minutes: z.number().int(),
  skills: z.array(z.enum(["reading", "listening", "writing", "speaking"])),
  keyPoints: z.array(z.string()),
  timeline: z.array(z.object({ t: z.string(), label: z.string() })).describe("Video/podcast: mm:ss timestamps with a short label; empty for articles."),
  vocab: z.array(z.object({ word: z.string(), meaning: z.string(), example: z.string() })).describe("8–12 C1-level words that appear in the text."),
  quiz: z.array(z.object({ q: z.string(), options: z.array(z.string()), answer: z.number().int().describe("Index of the correct option"), why: z.string() })).describe("4–6 comprehension questions answerable from the text only."),
  writingTask: z.string(),
});

export async function aiConvertLibrary(input: { text: string; pdf?: Uint8Array }, kind: LibraryDraft["kind"], title: string): Promise<LibraryDraft> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (input.pdf) content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(input.pdf).toString("base64") } });
  content.push({ type: "text", text: `Kind: ${kind}. Working title: ${title}.\n${input.pdf ? "The source is the attached PDF." : `Source text:\n\n${input.text}`}` });
  const o = await aiJson({
    system:
      "You turn IELTS study material (articles, podcast or video transcripts, model essays) into a Founders library item. Keep the author's text; only remove page furniture. Every quiz answer and vocabulary word must come from the text. Write in clear British English.",
    content,
    schema: AiLibrary,
    effort: "medium",
  });
  return {
    kind,
    title: o.title || title,
    summary: o.summary,
    body: o.body,
    url: o.url,
    level: o.level,
    band: o.band,
    minutes: o.minutes,
    skills: o.skills,
    status: "draft",
    extras: { keyPoints: o.keyPoints, timeline: o.timeline, vocab: o.vocab, quiz: o.quiz, ...(o.writingTask ? { writingTask: o.writingTask } : {}) },
  };
}
