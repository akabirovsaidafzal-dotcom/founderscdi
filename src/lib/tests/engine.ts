import type {
  Answers,
  AttemptResult,
  Part,
  Question,
  QuestionCategory,
  QuestionGroup,
  QuestionResult,
  TestContent,
} from "./types";

export type Scope =
  | { kind: "full" }
  | { kind: "part"; part: number }
  | { kind: "task"; task: number }
  | { kind: "questions"; questionIds: string[]; label?: string };

export const scopeKey = (s: Scope) =>
  s.kind === "full" ? "full" : s.kind === "part" ? `part:${s.part}` : s.kind === "task" ? `task:${s.task}` : `qs:${s.questionIds.join(",")}`;

export function scopeLabel(content: Pick<TestContent, "skill">, s: Scope) {
  if (s.kind === "full") return "Full test";
  if (s.kind === "task") return `Task ${s.task}`;
  if (s.kind === "part") return content.skill === "reading" ? `Passage ${s.part}` : `Part ${s.part}`;
  return s.label ?? "Focused practice";
}

/** Narrow a test to the parts / questions the attempt covers. */
export function applyScope(content: TestContent, s: Scope): TestContent {
  if (s.kind === "full") return content;
  if (s.kind === "part" || s.kind === "task") {
    const n = s.kind === "part" ? s.part : s.task;
    return { ...content, parts: content.parts.filter((p) => p.number === n) };
  }
  const ids = new Set(s.questionIds);
  const parts = content.parts
    .map((p) => ({
      ...p,
      groups: p.groups
        .map((g) => ({ ...g, questions: g.questions.filter((q) => ids.has(q.id)) }))
        .filter((g) => g.questions.length),
    }))
    .filter((p) => p.groups.length);
  return { ...content, parts };
}

/** Recommended duration for a scoped attempt, in minutes. */
export function scopeDuration(content: TestContent, s: Scope): number {
  if (s.kind === "full") return content.durationMin;
  if (content.skill === "reading") return s.kind === "questions" ? Math.max(8, Math.round(countQuestions(applyScope(content, s)) * 1.5)) : 20;
  if (content.skill === "listening") return s.kind === "questions" ? 12 : 10;
  if (content.skill === "writing") {
    const n = s.kind === "task" ? s.task : 2;
    return n === 1 ? 20 : 40;
  }
  return content.durationMin;
}

export function* iterQuestions(content: TestContent): Generator<{ part: Part; group: QuestionGroup; q: Question }> {
  for (const part of content.parts) for (const group of part.groups) for (const q of group.questions) yield { part, group, q };
}

export const qNumbers = (q: Question) => q.numbers ?? [q.number];

export function countQuestions(content: TestContent) {
  let n = 0;
  for (const { q } of iterQuestions(content)) n += qNumbers(q).length;
  return n;
}

export function questionTypes(content: TestContent): QuestionCategory[] {
  const s = new Set<QuestionCategory>();
  for (const p of content.parts) for (const g of p.groups) s.add(g.category);
  return [...s];
}

/* ---------------- scoring ---------------- */

export function normalizeAnswer(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/(\d),(\d{3})/g, "$1$2")
    .replace(/[£$€%]/g, "")
    .replace(/^[\s.,;:!?"'()]+|[\s.,;:!?"'()]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

function accepted(q: Question): string[] {
  const list = [q.answer as string, ...(q.alternatives ?? [])];
  const out = new Set<string>();
  for (const a of list) {
    if (!a) continue;
    // "word / other word" and "(the) word" notations both mean alternatives
    for (const alt of String(a).split(/\s*\/\s*|\s+\bOR\b\s+|\s*\|\s*/)) {
      out.add(normalizeAnswer(alt));
      if (/\(.+?\)/.test(alt)) {
        out.add(normalizeAnswer(alt.replace(/\(.*?\)/g, "")));
        out.add(normalizeAnswer(alt.replace(/[()]/g, "")));
      }
    }
  }
  return [...out].filter(Boolean);
}

export const answerText = (q: Question) =>
  Array.isArray(q.answer) ? q.answer.join(", ") : [q.answer, ...(q.alternatives ?? [])].filter(Boolean).join(" / ");

// Academic band tables (raw /40 → band)
const LISTENING: [number, number][] = [
  [39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1],
];
const READING: [number, number][] = [
  [39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1],
];

export function bandFromRaw(skill: "listening" | "reading", raw: number, max = 40): number {
  const scaled = max === 40 ? raw : Math.round((raw / Math.max(1, max)) * 40);
  const table = skill === "listening" ? LISTENING : READING;
  for (const [min, band] of table) if (scaled >= min) return band;
  return 0;
}

export function roundBand(x: number) {
  return Math.round(x * 2) / 2;
}

/** IELTS overall rounding: .25 → up to .5, .75 → up to next whole. */
export function overallBand(bands: number[]) {
  if (!bands.length) return null;
  const avg = bands.reduce((a, b) => a + b, 0) / bands.length;
  const floor = Math.floor(avg);
  const frac = avg - floor;
  return frac < 0.25 ? floor : frac < 0.75 ? floor + 0.5 : floor + 1;
}

export function scoreAttempt(content: TestContent, answers: Answers): AttemptResult {
  const items: QuestionResult[] = [];
  const byCategory: AttemptResult["byCategory"] = {};
  const byPart: AttemptResult["byPart"] = {};

  const add = (r: QuestionResult) => {
    items.push(r);
    (byCategory[r.category] ??= { correct: 0, total: 0 }).total++;
    (byPart[r.partNumber] ??= { correct: 0, total: 0 }).total++;
    if (r.isCorrect) {
      byCategory[r.category].correct++;
      byPart[r.partNumber].correct++;
    }
  };

  if (content.skill === "writing") {
    const writing = content.parts.map((p) => {
      const text = String(answers[`task${p.task?.number}`] ?? "");
      return { task: p.task?.number ?? p.number, words: wordCount(text), minWords: p.task?.minWords ?? 150 };
    });
    return { items, raw: 0, max: 0, band: null, projected: false, byCategory, byPart, writing };
  }

  for (const { part, group, q } of iterQuestions(content)) {
    const given = answers[q.id];
    if (group.render === "MCQ_MULTIPLE") {
      const want = (Array.isArray(q.answer) ? q.answer : [q.answer]).map((x) => x.toUpperCase());
      const got = (Array.isArray(given) ? given : given ? [given] : []).map((x) => String(x).toUpperCase());
      // each correct letter earns one mark, in the order the student chose them
      const hits = got.filter((g) => want.includes(g));
      const misses = want.filter((w) => !got.includes(w));
      if (qNumbers(q).length < want.length) {
        // one mark for the whole set of letters
        add({
          questionId: q.id,
          number: q.number,
          partNumber: part.number,
          groupId: group.id,
          category: group.category,
          given: got.join(", "),
          correct: want.join(", "),
          isCorrect: misses.length === 0 && got.length === want.length,
        });
        continue;
      }
      qNumbers(q).forEach((num, i) => {
        add({
          questionId: q.id,
          number: num,
          partNumber: part.number,
          groupId: group.id,
          category: group.category,
          given: got[i] ?? "",
          correct: hits[i] ?? misses[i - hits.length] ?? want[i] ?? "",
          isCorrect: i < hits.length,
        });
      });
      continue;
    }
    const g = typeof given === "string" ? given : Array.isArray(given) ? given.join(" ") : "";
    let ok = false;
    let note: string | undefined;
    if (g.trim()) {
      if (group.render === "COMPLETION" || group.render === "TABLE_COMPLETION" || (group.render === "FLOW_CHART" && !group.options?.length)) {
        const n = normalizeAnswer(g);
        ok = accepted(q).includes(n);
        if (ok && q.wordLimit && wordCount(g) > q.wordLimit + (/\d/.test(g) ? 1 : 0)) {
          ok = false;
          note = `Over the word limit (${q.wordLimit} word${q.wordLimit > 1 ? "s" : ""} max)`;
        }
      } else {
        ok = normalizeAnswer(g) === normalizeAnswer(String(q.answer)) || accepted(q).includes(normalizeAnswer(g));
      }
    }
    add({
      questionId: q.id,
      number: q.number,
      partNumber: part.number,
      groupId: group.id,
      category: group.category,
      given: g,
      correct: answerText(q),
      isCorrect: ok,
      note,
    });
  }

  items.sort((a, b) => a.number - b.number);
  const raw = items.filter((i) => i.isCorrect).length;
  const max = items.length;
  const band = content.skill === "listening" || content.skill === "reading" ? bandFromRaw(content.skill, raw, max) : null;
  return { items, raw, max, band, projected: max !== 40, byCategory, byPart };
}

/* ---------------- validation (admin builder) ---------------- */

export type Issue = { level: "error" | "warning"; where: string; message: string; fix: string };

export function validateContent(c: TestContent): Issue[] {
  const issues: Issue[] = [];
  const push = (level: Issue["level"], where: string, message: string, fix: string) => issues.push({ level, where, message, fix });
  if (!c.title?.trim()) push("error", "Test", "The test has no title.", "Type a title in the Details panel.");
  if (!c.durationMin || c.durationMin < 1) push("error", "Test", "Duration is missing.", "Set the time limit in minutes.");
  if (!c.parts.length) push("error", "Test", "The test has no parts.", "Add at least one part / passage / task.");

  if (c.skill === "writing") {
    c.parts.forEach((p) => {
      if (!p.task?.prompt?.trim()) push("error", p.title, "Task prompt is empty.", "Paste the task question into the Prompt box.");
    });
    return issues;
  }
  if (c.skill === "listening" && !c.audioUrl && !c.parts.some((p) => p.audioUrl))
    push("error", "Audio", "No audio file is attached.", "Upload an MP3 or paste its link in the Audio field.");

  const seen = new Map<number, string>();
  const ids = new Set<string>();
  for (const p of c.parts) {
    if (c.skill === "reading" && !p.passage?.content?.trim()) push("error", p.title, "Passage text is empty.", "Paste the reading passage.");
    if (!p.groups.length) push("warning", p.title, "This part has no questions.", "Add a question group or remove the part.");
    for (const g of p.groups) {
      const where = `${p.title} · ${g.instruction?.split("\n")[0]?.slice(0, 40) || g.render}`;
      if (!g.instruction?.trim()) push("warning", where, "Group has no instructions.", "Add the IELTS instruction line (e.g. “Write NO MORE THAN TWO WORDS”).");
      if (["MATCHING", "MAP_LABELING"].includes(g.render) && !g.options?.length)
        push("error", where, "Matching group has no options to choose from.", "Add the list of options (A, B, C…).");
      if (g.render === "TABLE_COMPLETION") {
        const blanks = (g.table?.rows.flat() ?? []).join(" ").match(/\[BLANK\]/g)?.length ?? 0;
        if (blanks !== g.questions.length)
          push("error", where, `Table has ${blanks} gaps but ${g.questions.length} questions.`, "Each [BLANK] in the table needs exactly one question.");
      }
      for (const q of g.questions) {
        if (ids.has(q.id)) push("error", where, `Duplicate question id “${q.id}”.`, "Use the ↻ button to give the question a new id.");
        ids.add(q.id);
        for (const n of qNumbers(q)) {
          if (seen.has(n)) push("error", where, `Question number ${n} is used twice.`, `Renumber one of them (also used in ${seen.get(n)}).`);
          seen.set(n, where);
        }
        const empty = Array.isArray(q.answer) ? !q.answer.length : !String(q.answer ?? "").trim();
        if (empty) push("error", `${where} · Q${q.number}`, "Answer key is missing.", "Type the correct answer.");
        if (g.render === "COMPLETION" && !q.text.includes("[BLANK]"))
          push("warning", `${where} · Q${q.number}`, "No [BLANK] marker in the question text.", "Put [BLANK] where the student writes the answer.");
        if ((g.render === "TFNG" || g.render === "YNNG") && !Array.isArray(q.answer)) {
          const allowed = g.render === "TFNG" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"];
          if (q.answer && !allowed.includes(String(q.answer).toUpperCase()))
            push("error", `${where} · Q${q.number}`, `Answer “${q.answer}” is not valid here.`, `Use one of: ${allowed.join(", ")}.`);
        }
        const opts = q.options ?? g.options;
        if (opts?.length && ["MATCHING", "MAP_LABELING", "MCQ_SINGLE", "MCQ_MULTIPLE"].includes(g.render)) {
          const letters = new Set(opts.map((o) => o.id.toUpperCase()));
          for (const a of Array.isArray(q.answer) ? q.answer : [q.answer])
            if (a && !letters.has(String(a).toUpperCase()))
              push("error", `${where} · Q${q.number}`, `Answer “${a}” is not one of the options.`, `Pick one of: ${[...letters].join(", ")}.`);
        }
      }
    }
  }
  const nums = [...seen.keys()].sort((a, b) => a - b);
  for (let i = 1; i < nums.length; i++)
    if (nums[i] !== nums[i - 1] + 1) push("warning", "Numbering", `Question numbers jump from ${nums[i - 1]} to ${nums[i]}.`, "Check that no question is missing.");
  return issues;
}

export const CATEGORY_LABEL: Record<string, string> = {
  TRUE_FALSE_NOT_GIVEN: "True / False / Not Given",
  YES_NO_NOT_GIVEN: "Yes / No / Not Given",
  MULTIPLE_CHOICE: "Multiple choice",
  MULTIPLE_CHOICE_MULTI: "Multiple choice (2+ answers)",
  MATCHING_HEADINGS: "Matching headings",
  MATCHING_INFORMATION: "Matching information",
  MATCHING_FEATURES: "Matching features",
  MATCHING_SENTENCE_ENDINGS: "Sentence endings",
  SUMMARY_COMPLETION: "Summary completion",
  SENTENCE_COMPLETION: "Sentence completion",
  NOTE_COMPLETION: "Note completion",
  FORM_COMPLETION: "Form completion",
  TABLE_COMPLETION: "Table completion",
  FLOW_CHART_COMPLETION: "Flow-chart completion",
  MAP_LABELING: "Map / plan labelling",
  SHORT_ANSWER: "Short answer",
  MATCHING: "Matching",
};

export function parseScope(s: string | null | undefined): Scope {
  if (!s || s === "full") return { kind: "full" };
  const [k, v] = s.split(":");
  if (k === "part" && Number(v) > 0) return { kind: "part", part: Number(v) };
  if (k === "task" && Number(v) > 0) return { kind: "task", task: Number(v) };
  return { kind: "full" };
}
