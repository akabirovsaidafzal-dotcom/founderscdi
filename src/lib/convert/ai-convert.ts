import { z } from "zod";
import { AiError, aiJson } from "@/lib/ai";
import { LEVEL_GUIDE, TEST_FORMAT_GUIDE } from "@/lib/ai-knowledge";
import { CEFR, bandToCefr } from "@/lib/cefr";
import type { Issue } from "@/lib/tests/engine";
import type { Skill, TestContent } from "@/lib/tests/types";
import { convertLegacy, type LegacyQ, type LegacyTest } from "@/lib/tests/legacy";
import { toLegacy } from "@/lib/tests/to-legacy";
import type { LibraryDraft } from "./library";

/* ───────── tests: the AI writes the classic tests.zip format, then convertLegacy reads it ───────── */

const Opt = z.object({ id: z.string(), text: z.string() });

const CLASSIC_TYPES = [
  "MCQ_SINGLE", "MCQ_MULTIPLE", "TRUE_FALSE_NOT_GIVEN", "YES_NO_NOT_GIVEN", "MATCHING", "PLAN_MAP_LABELING", "SUMMARY_COMPLETION",
  "SENTENCE_COMPLETION", "NOTE_COMPLETION", "FORM_COMPLETION", "TABLE_COMPLETION", "FLOW_CHART_COMPLETION", "SHORT_ANSWER",
] as const;
const CLASSIC_COMPLETION = new Set(["SUMMARY_COMPLETION", "SENTENCE_COMPLETION", "NOTE_COMPLETION", "FORM_COMPLETION", "TABLE_COMPLETION", "FLOW_CHART_COMPLETION", "SHORT_ANSWER"]);
const LETTER_TYPES = new Set(["MCQ_SINGLE", "MCQ_MULTIPLE", "MATCHING", "PLAN_MAP_LABELING"]);

const ClassicQ = z.object({
  number: z.number().int().describe("Question number, continuous 1…40 across the test. Writing: 1 and 2."),
  type: z.enum(CLASSIC_TYPES),
  questionText: z.string().describe("Stem. Completion types contain exactly one [BLANK]. Writing: the task prompt."),
  correctAnswer: z.array(z.string()).describe("Usually one item; several = accepted alternatives (colour, color) or, for MCQ_MULTIPLE, every correct letter. Empty if the paper has no key, and for writing."),
  passageNumber: z.number().int().describe("Reading: 1, 2 or 3. Otherwise 0."),
  wordLimit: z.number().int().describe("Completion word limit, 0 if none."),
  options: z.array(Opt).describe("MCQ: options A–D on every MCQ question. MATCHING / PLAN_MAP_LABELING: the shared list, on the group's first question only. Else empty."),
  instruction: z.string().describe("Only on the FIRST question of a group: its instruction lines. Empty on the others. Writing: the instruction incl. 'Write at least 150 words.'"),
  questionRange: z.string().describe("Only on a group's first question, e.g. '1-5'. Else empty."),
  title: z.string().describe("Only on a group's first question: the group heading (e.g. the notes title). Else empty."),
  optionsLabel: z.string().describe("Only on a matching group's first question, e.g. 'List of Headings'. Else empty."),
  tableHeaders: z.array(z.string()).describe("TABLE_COMPLETION, first question only."),
  tableRows: z.array(z.array(z.string())).describe("TABLE_COMPLETION, first question only; [BLANK] in the answer cells."),
  flowSteps: z.array(z.string()).describe("FLOW_CHART_COMPLETION, first question only; [BLANK] in the answer steps."),
});
const ClassicAi = z.object({
  title: z.string(),
  duration: z.number().int(),
  passages: z.array(z.object({ title: z.string(), content: z.string().describe("Full text; paragraphs separated by blank lines; keep paragraph letters (A, B…).") })),
  transcript: z.string().describe("Listening transcript if the paper has one, else empty."),
  questions: z.array(ClassicQ),
});

const EXAMPLE = `Example (reading, shortened) of the exact output shape:
{"title":"Reading Test 1","duration":60,"passages":[{"title":"The Story of Tea","content":"A According to legend…\\n\\nB By the eighth century…"}],"transcript":"",
"questions":[
{"number":1,"type":"TRUE_FALSE_NOT_GIVEN","questionText":"Tea was first drunk in China.","correctAnswer":["TRUE"],"passageNumber":1,"wordLimit":0,"options":[],"instruction":"Do the following statements agree with the information given in Reading Passage 1?\\nWrite TRUE, FALSE or NOT GIVEN.","questionRange":"1-2","title":"","optionsLabel":"","tableHeaders":[],"tableRows":[],"flowSteps":[]},
{"number":2,"type":"TRUE_FALSE_NOT_GIVEN","questionText":"Monks disliked tea.","correctAnswer":["NOT GIVEN"],"passageNumber":1,"wordLimit":0,"options":[],"instruction":"","questionRange":"","title":"","optionsLabel":"","tableHeaders":[],"tableRows":[],"flowSteps":[]},
{"number":3,"type":"SENTENCE_COMPLETION","questionText":"Leaves fell into the emperor’s [BLANK] water.","correctAnswer":["boiling","hot"],"passageNumber":1,"wordLimit":1,"options":[],"instruction":"Complete the sentence below.\\nChoose ONE WORD ONLY from the passage.","questionRange":"3","title":"","optionsLabel":"","tableHeaders":[],"tableRows":[],"flowSteps":[]},
{"number":4,"type":"MCQ_SINGLE","questionText":"What is the writer’s main point?","correctAnswer":["C"],"passageNumber":1,"wordLimit":0,"options":[{"id":"A","text":"…"},{"id":"B","text":"…"},{"id":"C","text":"…"},{"id":"D","text":"…"}],"instruction":"Choose the correct letter, A, B, C or D.","questionRange":"4","title":"","optionsLabel":"","tableHeaders":[],"tableRows":[],"flowSteps":[]}]}
Writing papers: two SHORT_ANSWER questions (number 1 = Task 1, number 2 = Task 2); questionText = the prompt, instruction = the rest incl. "Write at least 150/250 words.", correctAnswer empty.`;

const RULES = `${TEST_FORMAT_GUIDE}
You convert IELTS test papers into the Founders classic JSON (the tests.zip format). You are a converter, not an editor.
- Copy every passage, paragraph, question, option, instruction and answer exactly as written, word for word: do not paraphrase, summarise, shorten, reorder, correct grammar or spelling, translate, or add anything of your own.
- Nothing may be left out: every paragraph and every question in the file must appear in the output. Never invent questions, passages, options or answers. No answer key → correctAnswer [].
- The only allowed changes: the JSON structure itself, [BLANK] in place of the answer gap, and removing page furniture (headers, footers, page numbers) and joining words broken by line ends.
- One question object per numbered question (MCQ_MULTIPLE "Choose TWO" = one object with both letters, numbered with the first number).
- A new group starts wherever the instruction changes: its FIRST question carries instruction, questionRange and any shared options / table / flow chart; the rest of the group leave those empty.
- Completion stems contain exactly one [BLANK] where the student writes. True/False answers are TRUE / FALSE / NOT GIVEN; Yes/No answers YES / NO / NOT GIVEN.
- Fix obvious OCR damage (broken words, page headers, page numbers) but nothing else.
${EXAMPLE}`;

const TYPE_OF: Record<Skill, string> = { reading: "READING", listening: "LISTENING", writing: "WRITING", speaking: "SPEAKING" };
const DEFAULT_MIN: Record<Skill, number> = { reading: 60, listening: 30, writing: 60, speaking: 15 };

function defaultInstruction(type: string) {
  if (type === "TRUE_FALSE_NOT_GIVEN") return "Write TRUE, FALSE or NOT GIVEN.";
  if (type === "YES_NO_NOT_GIVEN") return "Write YES, NO or NOT GIVEN.";
  if (type === "MCQ_SINGLE") return "Choose the correct letter, A, B, C or D.";
  if (type === "MCQ_MULTIPLE") return "Choose TWO letters.";
  if (type === "MATCHING" || type === "PLAN_MAP_LABELING") return "Choose the correct letter.";
  return "Complete the text below. Write NO MORE THAN TWO WORDS for each answer.";
}

function normalizeTfng(x: string) {
  const u = x.toUpperCase().replace(/\s+/g, " ").trim();
  return u === "T" ? "TRUE" : u === "F" ? "FALSE" : u === "Y" ? "YES" : u === "N" ? "NO" : u === "NG" || u === "NOTGIVEN" ? "NOT GIVEN" : u;
}

/** Deterministic clean-up of the AI's answer, so small slips never reach validation. */
export function normalizeClassic(o: z.infer<typeof ClassicAi>, skill: Skill, title: string): LegacyTest {
  const passages = skill === "reading" ? o.passages.filter((p) => p.content.trim()).map((p, i) => ({ id: `passage-${i + 1}`, title: p.title || `Passage ${i + 1}`, content: p.content.trim() })) : [];
  const qs = o.questions.filter((q) => q.questionText.trim() || q.correctAnswer.length).sort((a, b) => a.number - b.number);
  const out: LegacyQ[] = [];
  let prevType = "";
  let prevInstr = "";
  for (const [i, q] of qs.entries()) {
    const writing = skill === "writing";
    const type = writing ? "SHORT_ANSWER" : q.type;
    let text = q.questionText.trim();
    if (!writing && CLASSIC_COMPLETION.has(type) && !text.includes("[BLANK]")) text = /_{2,}|\.{3,}|…/.test(text) ? text.replace(/_{2,}|\.{3,}|…/, "[BLANK]") : `${text} [BLANK]`;
    let ans = q.correctAnswer.map((x) => x.trim()).filter(Boolean);
    if (type === "TRUE_FALSE_NOT_GIVEN" || type === "YES_NO_NOT_GIVEN") ans = ans.map(normalizeTfng);
    if (LETTER_TYPES.has(type)) ans = ans.map((x) => (/^[a-h]$/i.test(x) ? x.toUpperCase() : x));
    // a group starts where the type or the instruction changes, and always carries an instruction
    const instr = q.instruction.trim();
    const starts = i === 0 || type !== prevType || Boolean(instr && instr !== prevInstr);
    if (starts) prevInstr = instr || defaultInstruction(type);
    prevType = type;
    const passageNo = q.passageNumber > 0 ? q.passageNumber : q.number <= 13 ? 1 : q.number <= 26 ? 2 : 3;
    const n = writing ? out.length + 1 : q.number;
    const lq: LegacyQ = {
      id: writing ? `w${n}` : `q${n}`,
      number: n,
      type,
      questionText: text,
      points: writing ? (n === 1 ? 3 : 6) : type === "MCQ_MULTIPLE" ? Math.max(1, ans.length) : 1,
      ...(writing ? {} : { correctAnswer: type === "MCQ_MULTIPLE" || ans.length > 1 ? ans : (ans[0] ?? "") }),
      ...(passages.length ? { passageId: passages[Math.min(passages.length, passageNo) - 1].id } : {}),
      ...(q.wordLimit > 0 ? { wordLimit: q.wordLimit } : {}),
      ...(q.options.length ? { options: q.options.map((x) => ({ id: x.id.trim(), text: x.text.trim() })) } : {}),
    };
    if (starts) {
      lq.instruction = prevInstr;
      if (q.questionRange.trim()) lq.questionRange = q.questionRange.trim().replace(/[–—]/g, "-");
      if (q.title.trim()) lq.title = q.title.trim();
      if (q.optionsLabel.trim()) lq.optionsLabel = q.optionsLabel.trim();
      if (q.tableHeaders.length || q.tableRows.length) lq.tableData = { headers: q.tableHeaders, rows: q.tableRows };
      if (q.flowSteps.length) lq.flowchartData = { steps: q.flowSteps.map((t) => ({ text: t })) };
    }
    out.push(lq);
  }
  // each group's range from its own numbers when the AI left it out
  for (let i = 0; i < out.length; i++) {
    if (!out[i].instruction || out[i].questionRange || skill === "writing") continue;
    let j = i;
    while (j + 1 < out.length && !out[j + 1].instruction) j++;
    out[i].questionRange = i === j ? `${out[i].number}` : `${out[i].number}-${out[j].number}`;
  }
  return {
    title: o.title || title,
    type: TYPE_OF[skill],
    duration: o.duration || DEFAULT_MIN[skill],
    description: o.title || title,
    ...(passages.length ? { passages } : {}),
    questions: out,
  };
}

async function classicFromAi(content: string, system: string, skill: Skill, title: string, pdf?: Uint8Array): Promise<TestContent> {
  const o = await aiJson({ task: "convert", system, content, schema: ClassicAi, pdf });
  const test = convertLegacy(normalizeClassic(o, skill, title));
  // a listening transcript can't be split into sections reliably, so it stays whole on Part 1
  if (skill === "listening" && o.transcript.trim() && test.parts[0]) test.parts[0].transcript = o.transcript.trim();
  return test;
}

export async function aiConvertTest(input: { text: string }, skill: Skill, title: string): Promise<TestContent> {
  if (!input.text.trim()) throw new AiError("No text found in the file. Scanned PDFs need to be typed or exported as text first.");
  return classicFromAi(`Skill: ${skill}. Title: ${title}.\n\n${input.text}`, RULES, skill, title);
}

/** Scanned pages (no text layer): the model reads the page images of a small PDF holding only this paper. */
export async function aiConvertScanned(pdf: Uint8Array, skill: Skill, title: string, note = ""): Promise<TestContent> {
  return classicFromAi(
    `Skill: ${skill}. Title: ${title}.
The attached PDF pages are the paper. Read every word on them and convert it. Skip Speaking. ${note}`.trim(),
    `${RULES}
The input is page images: transcribe the printed text exactly as printed before structuring it. Charts, maps and pictures can't be copied: leave imageUrl empty.`,
    skill,
    title,
    pdf,
  );
}

export async function aiFixTest(test: TestContent, issues: Issue[]): Promise<TestContent> {
  const list = issues.map((i) => `- [${i.level}] ${i.where}: ${i.message} (${i.fix})`).join("\n");
  return classicFromAi(
    `Problems:\n${list}\n\nTest (classic JSON):\n${JSON.stringify(toLegacy(test))}`,
    `${RULES}\nYou receive a converted test with validation problems. Return the whole test with the problems fixed; change nothing else.`,
    test.skill,
    test.title,
  );
}

/* ───────── library (articles, podcasts, videos, essays) ───────── */

const AiLibrary = z.object({
  title: z.string(),
  summary: z.string().describe("One or two sentences."),
  body: z.string().describe("The full cleaned text (article body or transcript). Paragraphs separated by blank lines."),
  url: z.string().describe("Source / audio / video link if present, else empty."),
  level: z.enum(CEFR),
  band: z.number().describe("The IELTS band a reader needs to understand this text comfortably (half bands)."),
  minutes: z.number().int(),
  skills: z.array(z.enum(["reading", "listening", "writing", "vocabulary"])),
  keyPoints: z.array(z.string()),
  timeline: z.array(z.object({ t: z.string(), label: z.string() })).describe("Video/podcast: mm:ss timestamps with a short label; empty for articles."),
  vocab: z.array(z.object({ word: z.string(), meaning: z.string(), example: z.string() })).describe("8–12 C1-level words that appear in the text."),
  quiz: z.array(z.object({ q: z.string(), options: z.array(z.string()), answer: z.number().int().describe("Index of the correct option"), why: z.string() })).describe("4–6 comprehension questions answerable from the text only."),
  writingTask: z.string(),
});

const LIBRARY_RULES = `Turn study material into a Founders library item. You are a converter, not an editor.
- "body" is the author's full text copied exactly, word for word and paragraph by paragraph: do not paraphrase, summarise, shorten, correct, translate or add anything. Remove only page furniture (headers, footers, page numbers, navigation) and join words broken by line ends.
- "title" is the material's own title. "summary" is one neutral sentence describing it (metadata only, never inserted into the text).`;
const STUDY_PACK = {
  off: `- keyPoints, timeline, vocab, quiz and writingTask: include ONLY items that already exist in the file (e.g. an exercise or glossary printed with it), copied exactly. If the file has none, return empty arrays and an empty string. Never create new ones.`,
  on: `- Also build a study pack from the text: keyPoints, vocab (words that appear in the text), quiz (answerable from the text only) and one IELTS Task 2 writingTask on the topic. These go in their own fields; the body stays exactly as written.`,
};

export async function aiConvertLibrary(input: { text: string }, kind: LibraryDraft["kind"], title: string, studyPack = false): Promise<LibraryDraft> {
  if (!input.text.trim()) throw new AiError("No text found in the file.");
  const o = await aiJson({
    task: "library",
    system: `${LIBRARY_RULES}\n${studyPack ? STUDY_PACK.on : STUDY_PACK.off}\n${LEVEL_GUIDE}\nVocabulary items: label each word with its own level. British English for anything you write yourself.`,
    content: `Kind: ${kind}. Title: ${title}.\n\n${input.text}`,
    schema: AiLibrary,
  });
  return {
    kind,
    title: o.title || title,
    summary: o.summary,
    body: o.body,
    url: o.url,
    // the level always follows the band by the official mapping
    band: Math.min(9, Math.max(3, Math.round(o.band * 2) / 2)),
    level: bandToCefr(Math.min(9, Math.max(3, Math.round(o.band * 2) / 2))),
    minutes: o.minutes,
    skills: o.skills,
    status: "draft",
    extras: {
      ...(o.keyPoints.length ? { keyPoints: o.keyPoints } : {}),
      ...(o.timeline.length ? { timeline: o.timeline } : {}),
      ...(o.vocab.length ? { vocab: o.vocab } : {}),
      ...(o.quiz.length ? { quiz: o.quiz } : {}),
      ...(o.writingTask ? { writingTask: o.writingTask } : {}),
    },
  };
}

/* ───────── did the AI keep the text? ───────── */

const words = (s: string) => s.toLowerCase().normalize("NFKC").match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) ?? [];
const counts = (list: string[]) => list.reduce((m, w) => m.set(w, (m.get(w) ?? 0) + 1), new Map<string, number>());

/**
 * Compares the words of the original file with the converted result. Page furniture makes a few
 * percent of difference normal; more than that means text was dropped (missing) or written in (added).
 */
export function fidelity(source: string, output: string) {
  const a = counts(words(source));
  const b = counts(words(output));
  const total = [...a.values()].reduce((x, y) => x + y, 0) || 1;
  let missing = 0;
  let added = 0;
  const missingWords: string[] = [];
  for (const [w, n] of a) {
    const d = n - (b.get(w) ?? 0);
    if (d > 0) {
      missing += d;
      if (missingWords.length < 8 && w.length > 3 && !b.has(w)) missingWords.push(w);
    }
  }
  for (const [w, n] of b) added += Math.max(0, n - (a.get(w) ?? 0));
  return { missing: missing / total, added: added / total, missingWords };
}
