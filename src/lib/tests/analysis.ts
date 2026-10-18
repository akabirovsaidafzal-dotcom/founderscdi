import type { Part, Question, QuestionGroup, TestContent } from "./types";
import { normalizeAnswer } from "./engine";

/*
 * Post-test analysis helpers. For every question we compute:
 *  - keywords: the content words of the stem (highlighted in the question and in the passage)
 *  - evidence: the passage sentence that most likely holds the answer (auto-located)
 * An admin-written `evidence` quote on the question always wins over the automatic guess.
 */

const STOP = new Set(
  "a an the and or but if then than that this these those there their they them it its is are was were be been being of in on at to for from by with as into about over after before under between during without within not no nor so such can could may might must shall should will would do does did done has have had having what which who whom whose when where why how all any both each few more most other some own same only very also just too again further once here i you he she we his her our your my me him us one two three four five six seven eight nine ten according writer text passage statement information following blank".split(
    " ",
  ),
);

export const splitParagraphs = (content: string) =>
  content
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter(Boolean);

const stem = (w: string) =>
  w
    .toLowerCase()
    .replace(/'s$/, "")
    .replace(/(ies)$/, "y")
    .replace(/(ing|ed|ly|es|s)$/, "")
    .slice(0, 7);

export function keywords(text: string): string[] {
  const clean = text.replace(/\[BLANK\]|_{3,}/g, " ").replace(/\*\*/g, "");
  const words = clean.match(/[A-Za-z][A-Za-z'-]+|\d[\d,.:%]*/g) ?? [];
  const out: string[] = [];
  for (const w of words) {
    const lw = w.toLowerCase();
    if (STOP.has(lw) || (lw.length < 4 && !/\d/.test(lw))) continue;
    if (!out.some((o) => o.toLowerCase() === lw)) out.push(w);
  }
  return out.slice(0, 8);
}

type Sentence = { para: number; start: number; end: number; text: string };

function sentences(paras: string[]): Sentence[] {
  const out: Sentence[] = [];
  paras.forEach((p, para) => {
    const re = /[^.!?]+(?:[.!?]+["”’)]*|$)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(p))) {
      const raw = m[0];
      if (!raw.trim()) {
        if (re.lastIndex >= p.length) break;
        continue;
      }
      const lead = raw.length - raw.trimStart().length;
      out.push({ para, start: m.index + lead, end: m.index + raw.trimEnd().length, text: raw.trim() });
      if (re.lastIndex >= p.length) break;
    }
  });
  return out;
}

export type Evidence = { para: number; start: number; end: number; confidence: "high" | "medium" } | null;

export function locateEvidence(paras: string[], group: QuestionGroup, q: Question): Evidence {
  const sents = sentences(paras);
  if (!sents.length) return null;

  // 1) explicit quote from the admin
  if (q.evidence) {
    const needle = q.evidence.trim().toLowerCase().slice(0, 60);
    for (let i = 0; i < paras.length; i++) {
      const at = paras[i].toLowerCase().indexOf(needle);
      if (at >= 0) return { para: i, start: at, end: at + q.evidence.trim().length, confidence: "high" };
    }
  }

  // 2) headings / "which paragraph" — the paragraph named in the stem
  const named = q.text.match(/^(?:paragraph|section)\s+([A-H])\b/i);
  if (named) {
    const letter = named[1].toUpperCase();
    const idx = paras.findIndex((p) => new RegExp(`^${letter}[\\s.)]`).test(p));
    if (idx >= 0) {
      const s = sents.find((x) => x.para === idx);
      if (s) return { para: idx, start: s.start, end: s.end, confidence: "medium" };
    }
  }

  // 3) completion answers usually appear verbatim
  const answers = [q.answer, ...(q.alternatives ?? [])].flat().map(String).filter((a) => a && a.length > 1 && !/^[A-Z]$|^(TRUE|FALSE|NOT GIVEN|YES|NO)$/.test(a));
  if (group.render === "COMPLETION" || group.render === "TABLE_COMPLETION" || group.render === "FLOW_CHART") {
    for (const a of answers) {
      const n = normalizeAnswer(a);
      const hits = sents.filter((s) => normalizeAnswer(s.text).includes(n));
      if (hits.length === 1) return { ...pick(hits[0]), confidence: "high" };
      if (hits.length > 1) {
        const best = bestByOverlap(hits, q, sents);
        if (best) return { ...pick(best), confidence: "high" };
      }
    }
  }

  // 4) keyword overlap (IDF-weighted)
  let stemText = q.text;
  if (group.render === "MCQ_SINGLE" || group.render === "MCQ_MULTIPLE") {
    const want = Array.isArray(q.answer) ? q.answer : [q.answer];
    const opts = (q.options ?? group.options ?? []).filter((o) => want.includes(o.id));
    stemText += " " + opts.map((o) => o.text).join(" ");
  } else if (group.render === "MATCHING" && group.options) {
    const opt = group.options.find((o) => o.id === q.answer);
    if (opt && !/^(paragraph|section)\s+[A-H]$/i.test(opt.text)) stemText += " " + opt.text;
  }
  const best = bestByOverlap(sents, { ...q, text: stemText }, sents);
  return best ? { ...pick(best), confidence: "medium" } : null;
}

const pick = (s: Sentence) => ({ para: s.para, start: s.start, end: s.end });

function bestByOverlap(cands: Sentence[], q: Question, all: Sentence[]) {
  const kws = [...new Set(keywords(q.text).map(stem))];
  if (!kws.length) return null;
  const df = new Map<string, number>();
  for (const s of all) {
    const set = new Set((s.text.match(/[A-Za-z]+|\d+/g) ?? []).map(stem));
    for (const k of kws) if (set.has(k)) df.set(k, (df.get(k) ?? 0) + 1);
  }
  let best: Sentence | null = null;
  let bestScore = 0;
  for (const s of cands) {
    const set = new Set((s.text.match(/[A-Za-z]+|\d+/g) ?? []).map(stem));
    let score = 0;
    for (const k of kws) if (set.has(k)) score += Math.log(1 + all.length / (df.get(k) ?? 1));
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return bestScore >= 1.2 ? best : null;
}

/** Evidence + keywords for every question of a part (reading passage or listening transcript). */
export function analysePart(part: Part) {
  const text = part.passage?.content ?? part.transcript ?? "";
  const paras = splitParagraphs(text);
  const out: Record<string, { keywords: string[]; evidence: Evidence }> = {};
  for (const g of part.groups)
    for (const q of g.questions) out[q.id] = { keywords: keywords(q.text), evidence: paras.length ? locateEvidence(paras, g, q) : null };
  return { paras, byQuestion: out };
}

export function analyseContent(c: TestContent) {
  return Object.fromEntries(c.parts.map((p) => [p.id, analysePart(p)]));
}

/** Short coaching line per category, shown next to mistakes. */
export const CATEGORY_TIP: Record<string, string> = {
  TRUE_FALSE_NOT_GIVEN: "FALSE = the text says the opposite. NOT GIVEN = the text doesn't say. Check qualifiers (all/some/only/always).",
  YES_NO_NOT_GIVEN: "These test the writer's opinion. Look for evaluative words (rightly, mistakenly, I believe) rather than facts.",
  MULTIPLE_CHOICE: "Every distractor reuses words from the text. Match the meaning of the whole option, not single words.",
  MULTIPLE_CHOICE_MULTI: "Treat each option as a True/False statement — exactly the required number will be true.",
  MATCHING_HEADINGS: "Headings describe the main idea of the WHOLE paragraph. Read first and last sentences; ignore heading-sized details.",
  MATCHING_INFORMATION: "Answers are not in order. Underline the type of information (example, reason, comparison) and scan for it.",
  MATCHING_FEATURES: "Scan for the names first, then read around each one carefully — opinions are paraphrased.",
  MATCHING_SENTENCE_ENDINGS: "Eliminate endings that don't fit grammatically, then check meaning against the text.",
  SUMMARY_COMPLETION: "Predict the word type before scanning. Copy the word exactly — spelling counts.",
  SENTENCE_COMPLETION: "Answers follow text order. Find the paraphrased sentence, then copy the missing word(s).",
  NOTE_COMPLETION: "Read the notes before the audio starts and predict: number? name? noun? Spelling must be exact.",
  FORM_COMPLETION: "Forms test names, numbers, dates and addresses. Listen for spelled-out letters and corrections.",
  TABLE_COMPLETION: "Read across the row and down the column to predict what kind of word fits.",
  FLOW_CHART_COMPLETION: "Flow charts follow the order of the process — use the arrows to keep your place.",
  MAP_LABELING: "Orient yourself first: find the starting point and listen for direction words (opposite, beside, beyond).",
  SHORT_ANSWER: "Answer exactly what is asked and respect the word limit — extra words make a correct answer wrong.",
  MATCHING: "Read the options box first; the speakers will paraphrase, not repeat, the words.",
};
