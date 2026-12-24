import type {
  Option,
  Part,
  Question,
  QuestionCategory,
  QuestionGroup,
  RenderType,
  Skill,
  TestContent,
} from "./types";

/*
 * Converter for the old founderscdi.uz JSON export format
 * ({ title, type: "READING", duration, passages, questions[] }).
 * Used by the seed script and by the admin bulk importer, so any test exported
 * from the old platform can be dropped straight into the new one.
 */

export type LegacyQ = {
  id: string;
  number?: number;
  type: string;
  questionText?: string;
  correctAnswer?: unknown;
  points?: number;
  passageId?: string;
  wordLimit?: number;
  instruction?: string;
  options?: Option[];
  questionRange?: string;
  title?: string;
  questionsLabel?: string;
  optionsLabel?: string;
  imageUrl?: string;
  isInSameLine?: boolean;
  tableData?: { headers: string[]; rows: string[][] };
  flowchartData?: { title?: string; steps: { text: string; isQuestion?: boolean }[] };
  partAudioUrl?: string;
  /** where this part begins in the shared recording, in seconds */
  partAudioStartSec?: number;
};

export type LegacyTest = {
  title: string;
  type: string;
  duration: number;
  description?: string;
  audioUrl?: string;
  passages?: { id: string; title: string; content: string }[];
  questions: LegacyQ[];
};

const ROMAN = /^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)$/i;

/** Repair the U+FFFD characters left by a bad encoding round-trip in the old export. */
export function fixMojibake(s: string | undefined | null): string {
  if (!s) return "";
  if (!s.includes("�")) return s;
  return s.replace(/(\S*?)�(\S*)/g, (_m, left: string, right: string) => {
    const l = left.replace(/[^\p{L}\p{N}]/gu, "");
    const r = right.replace(/[^\p{L}\p{N}[]/gu, "");
    const short = (x: string) => /^\d+$/.test(x) || /^[A-Za-z]$/.test(x) || ROMAN.test(x);
    let rep = "–";
    if (l && r && short(l) && short(r)) rep = "–";
    else if (/^\p{L}{2,}$/u.test(l) && /^(s|t|re|ve|ll|d|m)\b/i.test(right)) rep = "’";
    else if (!l && /^[\d[]/.test(right)) rep = "£";
    else if (/\p{L}$/u.test(left) && /^\p{L}/u.test(right)) rep = "’";
    else if (!l && !r) rep = "–";
    return `${left}${rep}${right}`;
  });
}

const tfngNorm = (a: string) => {
  const s = a.trim().toUpperCase().replace(/\s+/g, " ");
  if (s === "NG") return "NOT GIVEN";
  if (s === "T") return "TRUE";
  if (s === "F") return "FALSE";
  if (s === "Y") return "YES";
  if (s === "N") return "NO";
  return s;
};

function unwrapAnswer(q: LegacyQ): { answer: string | string[]; alternatives?: string[] } {
  let a = q.correctAnswer as unknown;
  if (a && typeof a === "object" && !Array.isArray(a)) {
    const vals = Object.values(a as Record<string, unknown>);
    a = vals.length === 1 ? vals[0] : vals;
  }
  if (q.type === "MCQ_MULTIPLE") {
    const arr = Array.isArray(a) ? a : String(a ?? "").split(/[,\s]+/);
    return { answer: arr.map((x) => String(x).trim().toUpperCase()).filter(Boolean) };
  }
  if (Array.isArray(a)) {
    const list = a.map((x) => fixMojibake(String(x)).trim()).filter(Boolean);
    return { answer: list[0] ?? "", alternatives: list.slice(1) };
  }
  let s = fixMojibake(String(a ?? "")).trim();
  if (q.type === "TRUE_FALSE_NOT_GIVEN" || q.type === "YES_NO_NOT_GIVEN") s = tfngNorm(s);
  return { answer: s };
}

function categoryFor(q: LegacyQ, instruction: string, skill: Skill): QuestionCategory {
  const ins = instruction.toLowerCase();
  switch (q.type) {
    case "TRUE_FALSE_NOT_GIVEN":
      return "TRUE_FALSE_NOT_GIVEN";
    case "YES_NO_NOT_GIVEN":
      return "YES_NO_NOT_GIVEN";
    case "MCQ_SINGLE":
      return "MULTIPLE_CHOICE";
    case "MCQ_MULTIPLE":
      return "MULTIPLE_CHOICE_MULTI";
    case "PLAN_MAP_LABELING":
      return "MAP_LABELING";
    case "FLOW_CHART_COMPLETION":
      return "FLOW_CHART_COMPLETION";
    case "TABLE_COMPLETION":
      return "TABLE_COMPLETION";
    case "MATCHING":
      if (ins.includes("heading")) return "MATCHING_HEADINGS";
      if (ins.includes("ending")) return "MATCHING_SENTENCE_ENDINGS";
      if (/which (paragraph|section)|paragraphs?,? [a-h]|contains? the following information|sections?,? [a-h]/.test(ins))
        return "MATCHING_INFORMATION";
      return skill === "reading" ? "MATCHING_FEATURES" : "MATCHING";
  }
  if (ins.includes("table")) return "TABLE_COMPLETION";
  if (ins.includes("flow")) return "FLOW_CHART_COMPLETION";
  if (ins.includes("summary")) return "SUMMARY_COMPLETION";
  if (ins.includes("form")) return "FORM_COMPLETION";
  if (ins.includes("note")) return "NOTE_COMPLETION";
  if (ins.includes("sentence")) return "SENTENCE_COMPLETION";
  if (ins.includes("answer the question") || q.type === "SHORT_ANSWER") return "SHORT_ANSWER";
  if (q.type === "FORM_COMPLETION") return "FORM_COMPLETION";
  if (q.type === "NOTE_COMPLETION") return "NOTE_COMPLETION";
  if (q.type === "SENTENCE_COMPLETION") return "SENTENCE_COMPLETION";
  return skill === "listening" ? "NOTE_COMPLETION" : "SUMMARY_COMPLETION";
}

function renderFor(q: LegacyQ, first: LegacyQ): RenderType {
  switch (q.type) {
    case "TRUE_FALSE_NOT_GIVEN":
      return "TFNG";
    case "YES_NO_NOT_GIVEN":
      return "YNNG";
    case "MCQ_SINGLE":
      return "MCQ_SINGLE";
    case "MCQ_MULTIPLE":
      return "MCQ_MULTIPLE";
    case "MATCHING":
      return "MATCHING";
    case "PLAN_MAP_LABELING":
      return first.options?.length ? "MAP_LABELING" : "COMPLETION";
    case "FLOW_CHART_COMPLETION":
      return first.flowchartData?.steps?.length ? "FLOW_CHART" : "COMPLETION";
    case "TABLE_COMPLETION":
      return first.tableData?.rows?.length ? "TABLE_COMPLETION" : "COMPLETION";
    default:
      return "COMPLETION";
  }
}

const countBlanks = (s: string) => (s.match(/\[BLANK\]/g) ?? []).length;

export function convertLegacy(raw: LegacyTest): TestContent {
  const skill = raw.type.toLowerCase() as Skill;
  const parts: Part[] = [];

  if (skill === "writing") {
    raw.questions.forEach((q, i) => {
      const n = (i === 0 ? 1 : 2) as 1 | 2;
      parts.push({
        id: `task${n}`,
        number: n,
        title: `Writing Task ${n}`,
        task: {
          number: n,
          prompt: fixMojibake(q.questionText),
          instruction: fixMojibake(q.instruction),
          imageUrl: q.imageUrl,
          minWords: n === 1 ? 150 : 250,
          suggestedMinutes: n === 1 ? 20 : 40,
        },
        groups: [],
      });
    });
    return { schema: 1, skill, title: raw.title, description: raw.description, durationMin: raw.duration || 60, parts };
  }

  if (skill === "speaking") {
    raw.questions.forEach((q, i) => {
      parts.push({
        id: `sp${i + 1}`,
        number: i + 1,
        title: fixMojibake(q.questionText).replace(/\.$/, ""),
        speaking: { prompt: fixMojibake(q.questionText), instruction: fixMojibake(q.instruction) },
        groups: [],
      });
    });
    return { schema: 1, skill, title: raw.title, description: raw.description, durationMin: raw.duration || 15, parts };
  }

  // ---------- listening / reading ----------
  const partKey = (q: LegacyQ) =>
    skill === "reading" ? q.passageId ?? "p1" : `s${Math.min(4, Math.floor(((q.number ?? 1) - 1) / 10) + 1)}`;

  if (skill === "reading") {
    (raw.passages ?? []).forEach((p, i) =>
      parts.push({
        id: p.id,
        number: i + 1,
        title: `Part ${i + 1}`,
        passage: { title: fixMojibake(p.title), content: fixMojibake(p.content).replace(/\r\n/g, "\n") },
        groups: [],
      }),
    );
  } else {
    for (let i = 1; i <= 4; i++) parts.push({ id: `s${i}`, number: i, title: `Part ${i}`, groups: [] });
  }

  let current: { group: QuestionGroup; first: LegacyQ; partId: string } | null = null;
  let gi = 0;

  for (const q of raw.questions) {
    const pid = partKey(q);
    const startsGroup =
      !current ||
      current.partId !== pid ||
      Boolean(q.instruction) ||
      (q.type !== current.first.type && !(q.type.endsWith("COMPLETION") && current.first.type.endsWith("COMPLETION")));

    if (startsGroup) {
      const instruction = fixMojibake(q.instruction ?? current?.group.instruction ?? "");
      const render = renderFor(q, q);
      const group: QuestionGroup = {
        id: `g${++gi}`,
        render,
        category: categoryFor(q, instruction, skill),
        instruction,
        title: q.title ? fixMojibake(q.title) : undefined,
        imageUrl: q.imageUrl,
        options: render === "MCQ_SINGLE" || render === "MCQ_MULTIPLE" ? undefined : q.options?.map(fixOpt),
        optionsLabel: q.optionsLabel ? fixMojibake(q.optionsLabel) : undefined,
        questionsLabel: q.questionsLabel ? fixMojibake(q.questionsLabel) : undefined,
        table: render === "TABLE_COMPLETION" ? cleanTable(q.tableData!) : undefined,
        flowchart:
          render === "FLOW_CHART"
            ? {
                title: q.flowchartData?.title ? fixMojibake(q.flowchartData.title) : undefined,
                steps: q.flowchartData!.steps.map((s) => ({ text: fixMojibake(s.text) })),
              }
            : undefined,
        questions: [],
      };
      let part = parts.find((p) => p.id === pid);
      if (!part) {
        part = { id: pid, number: parts.length + 1, title: `Part ${parts.length + 1}`, groups: [] };
        parts.push(part);
      }
      if (skill === "listening" && q.partAudioUrl && q.partAudioUrl !== raw.audioUrl) part.audioUrl = q.partAudioUrl;
      if (skill === "listening" && typeof q.partAudioStartSec === "number") part.audioStartSec = q.partAudioStartSec;
      part.groups.push(group);
      current = { group, first: q, partId: pid };
    }

    const g = current!.group;
    const { answer, alternatives } = unwrapAnswer(q);
    let text = fixMojibake(q.questionText ?? "").replace(/\r\n/g, "\n");
    if (g.render === "COMPLETION" && countBlanks(text) === 0) text = `${text} [BLANK]`.trim();
    if (g.render === "MATCHING" || g.render === "MAP_LABELING") text = text.replace(/\s*\[BLANK\]\s*/g, " ").trim();
    if (g.render === "COMPLETION" && countBlanks(text) > 1) {
      // keep the first blank as the answer slot; render the others as a plain gap
      let seen = 0;
      text = text.replace(/\[BLANK\]/g, () => (seen++ === 0 ? "[BLANK]" : "______"));
    }

    const number = q.number ?? 0;
    const question: Question = {
      id: q.id,
      number,
      text,
      answer,
      ...(alternatives?.length ? { alternatives } : {}),
      ...(q.wordLimit ? { wordLimit: q.wordLimit } : {}),
      ...(q.isInSameLine ? { sameLine: true } : {}),
    };
    if (g.render === "MCQ_MULTIPLE") {
      const k = Array.isArray(answer) ? answer.length : 1;
      question.numbers = Array.from({ length: k }, (_, i) => number + i);
      question.options = (q.options ?? current!.first.options ?? []).map(fixOpt);
      g.choose = k;
      if (!question.text) question.text = g.instruction.split("\n").slice(1).join(" ").trim() || g.instruction;
    }
    if (g.render === "MCQ_SINGLE") question.options = (q.options ?? current!.first.options ?? []).map(fixOpt);
    g.questions.push(question);
  }

  // Table / flow-chart groups whose blanks don't line up with their questions fall back to inline completion.
  for (const p of parts)
    for (const g of p.groups) {
      if (g.render === "TABLE_COMPLETION" && g.table) {
        const blanks = g.table.rows.flat().reduce((n, c) => n + countBlanks(c), 0);
        if (blanks !== g.questions.length) {
          g.render = "COMPLETION";
          g.table = undefined;
        }
      }
      if (g.render === "FLOW_CHART" && g.flowchart) {
        const blanks = g.flowchart.steps.reduce((n, s) => n + countBlanks(s.text), 0);
        if (blanks !== g.questions.length) {
          g.render = "COMPLETION";
          g.flowchart = undefined;
        }
      }
    }

  // A "choose TWO" item whose extra numbers collide with the next question is scored as one mark.
  const singleNums = new Set<number>();
  for (const p of parts) for (const g of p.groups) for (const q of g.questions) if (!q.numbers) singleNums.add(q.number);
  for (const p of parts)
    for (const g of p.groups)
      for (const q of g.questions)
        if (q.numbers && q.numbers.slice(1).some((n) => singleNums.has(n))) q.numbers = [q.number];

  return {
    schema: 1,
    skill,
    title: raw.title,
    description: raw.description,
    durationMin: raw.duration || (skill === "listening" ? 30 : 60),
    audioUrl: raw.audioUrl,
    parts: parts.filter((p) => p.groups.length || p.passage),
  };
}

function fixOpt(o: Option): Option {
  return { id: String(o.id).trim(), text: fixMojibake(o.text) };
}

function cleanTable(t: { headers: string[]; rows: string[][] }) {
  return { headers: t.headers.map(fixMojibake), rows: t.rows.map((r) => r.map(fixMojibake)) };
}
