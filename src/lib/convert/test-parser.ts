import type { Option, Part, Question, QuestionCategory, QuestionGroup, RenderType, Skill, TestContent } from "@/lib/tests/types";

/*
 * Rule-based converter: plain text of an IELTS paper → TestContent.
 * Understands the usual Cambridge layout ("READING PASSAGE 1", "Questions 1–5", numbered items,
 * A–H options, roman-numeral headings, an answer key at the end). Anything it can't place is left
 * for the validator to report, and the AI pass can repair it.
 */

const DURATION: Record<Skill, number> = { reading: 60, listening: 30, writing: 60, speaking: 15 };
let seq = 0;
const id = (p: string) => `${p}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function parseTestText(text: string, skill: Skill, title: string): TestContent {
  seq = 0;
  const { body, key } = splitAnswerKey(text);
  if (skill === "writing") return writing(body, title);

  const sections = splitSections(body, skill);
  const parts: Part[] = sections.map((s, i) => {
    const groups: QuestionGroup[] = [];
    const chunks = splitGroups(s.text);
    for (const c of chunks.groups) groups.push(group(c.from, c.to, c.text, key));
    const part: Part = { id: id("p"), number: i + 1, title: s.title || (skill === "reading" ? `Passage ${i + 1}` : `Part ${i + 1}`), groups };
    if (skill === "reading") {
      const lines = chunks.before.split("\n").filter(Boolean);
      const heading = lines[0] && lines[0].length < 90 && !/[.!?]$/.test(lines[0]) ? lines.shift()! : part.title;
      part.passage = { title: heading, content: lines.join("\n").replace(/\n(?=[a-z])/g, " ").trim() };
    }
    return part;
  });

  return { schema: 1, skill, title, durationMin: DURATION[skill], parts: parts.length ? parts : [{ id: id("p"), number: 1, title: "Part 1", groups: [] }] };
}

/* ───────── answer key ───────── */

function splitAnswerKey(text: string) {
  const m = /\n\s*(answer key|answers|key)\s*:?\s*\n/i.exec(text);
  const key = new Map<number, string>();
  if (!m) return { body: text, key };
  const keyText = text.slice(m.index + m[0].length);
  for (const line of keyText.split("\n")) {
    // "1 TRUE", "1. TRUE", "1) iv", several per line: "1 A  2 C  3 B"
    const re = /(?:^|\s)(\d{1,2})\s*[.):-]?\s+(.+?)(?=\s+\d{1,2}\s*[.):-]?\s+\S|$)/g;
    let r: RegExpExecArray | null;
    while ((r = re.exec(line.trim()))) key.set(Number(r[1]), r[2].trim());
  }
  return { body: text.slice(0, m.index), key };
}

/* ───────── sections ───────── */

function splitSections(text: string, skill: Skill) {
  const re = skill === "reading" ? /^\s*(reading passage\s*\d+|passage\s*\d+)\b.*$/gim : /^\s*((?:part|section)\s*\d+)\b.*$/gim;
  const marks = [...text.matchAll(re)];
  if (!marks.length) return [{ title: "", text }];
  return marks.map((m, i) => ({
    title: m[1].replace(/\s+/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()),
    text: text.slice(m.index! + m[0].length, i + 1 < marks.length ? marks[i + 1].index : undefined).trim(),
  }));
}

function splitGroups(text: string) {
  const re = /^\s*questions?\s+(\d{1,2})\s*(?:[-–—]|to|and)\s*(\d{1,2})\b.*$/gim;
  const marks = [...text.matchAll(re)];
  if (!marks.length) return { before: text, groups: [] as { from: number; to: number; text: string }[] };
  // a passage can also come after its questions; keep whichever text isn't question material
  const groups = marks.map((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index : undefined;
    return { from: Number(m[1]), to: Number(m[2]), text: text.slice(m.index! + m[0].length, end).trim() };
  });
  return { before: text.slice(0, marks[0].index).trim(), groups };
}

/* ───────── one question group ───────── */

const ROMAN = /^(x{0,1}(?:ix|iv|v?i{0,3}))[.)]?\s+(.+)$/;
const LETTER = /^([A-L])[.)]?\s+(.+)$/;
const NUMBERED = /^(\d{1,2})[.)]?\s+(.+)$/;

function detect(instr: string): { render: RenderType; category: QuestionCategory; choose?: number } {
  const t = instr.toUpperCase();
  if (/TRUE[\s\S]*FALSE[\s\S]*NOT GIVEN/.test(t)) return { render: "TFNG", category: "TRUE_FALSE_NOT_GIVEN" };
  if (/YES[\s\S]*NO[\s\S]*NOT GIVEN/.test(t)) return { render: "YNNG", category: "YES_NO_NOT_GIVEN" };
  if (/LIST OF HEADINGS|CORRECT HEADING/.test(t)) return { render: "MATCHING", category: "MATCHING_HEADINGS" };
  const many = /CHOOSE (TWO|THREE|FOUR) (LETTERS|ANSWERS)/.exec(t);
  if (many) return { render: "MCQ_MULTIPLE", category: "MULTIPLE_CHOICE_MULTI", choose: { TWO: 2, THREE: 3, FOUR: 4 }[many[1]] };
  if (/CHOOSE THE CORRECT LETTER/.test(t)) return { render: "MCQ_SINGLE", category: "MULTIPLE_CHOICE" };
  if (/WHICH PARAGRAPH|WHICH SECTION/.test(t)) return { render: "MATCHING", category: "MATCHING_INFORMATION" };
  if (/COMPLETE EACH SENTENCE WITH THE CORRECT ENDING/.test(t)) return { render: "MATCHING", category: "MATCHING_SENTENCE_ENDINGS" };
  if (/MATCH|LOOK AT THE FOLLOWING/.test(t)) return { render: "MATCHING", category: "MATCHING_FEATURES" };
  if (/LABEL THE (MAP|PLAN|DIAGRAM)/.test(t)) return { render: "MAP_LABELING", category: "MAP_LABELING" };
  if (/SUMMARY/.test(t)) return { render: "COMPLETION", category: "SUMMARY_COMPLETION" };
  if (/COMPLETE THE (NOTES)/.test(t)) return { render: "COMPLETION", category: "NOTE_COMPLETION" };
  if (/COMPLETE THE FORM/.test(t)) return { render: "COMPLETION", category: "FORM_COMPLETION" };
  if (/COMPLETE THE TABLE/.test(t)) return { render: "COMPLETION", category: "TABLE_COMPLETION" };
  if (/FLOW.?CHART/.test(t)) return { render: "COMPLETION", category: "FLOW_CHART_COMPLETION" };
  if (/COMPLETE THE SENTENCES?/.test(t)) return { render: "COMPLETION", category: "SENTENCE_COMPLETION" };
  if (/ANSWER THE QUESTIONS/.test(t)) return { render: "COMPLETION", category: "SHORT_ANSWER" };
  return { render: "COMPLETION", category: "SENTENCE_COMPLETION" };
}

function wordLimit(instr: string) {
  const m = /NO MORE THAN (ONE|TWO|THREE|FOUR)|(ONE|TWO|THREE) WORDS?/i.exec(instr);
  const w = (m?.[1] ?? m?.[2] ?? "").toUpperCase();
  return { ONE: 1, TWO: 2, THREE: 3, FOUR: 4 }[w as "ONE"];
}

function group(from: number, to: number, text: string, key: Map<number, string>): QuestionGroup {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const firstQ = lines.findIndex((l) => {
    const m = NUMBERED.exec(l);
    return m && Number(m[1]) >= from && Number(m[1]) <= to;
  });
  const head = firstQ === -1 ? lines : lines.slice(0, firstQ);
  const rest = firstQ === -1 ? [] : lines.slice(firstQ);
  const instrLines: string[] = [];
  const shared: Option[] = [];
  let optionsLabel: string | undefined;
  for (const l of head) {
    const ro = ROMAN.exec(l);
    const le = LETTER.exec(l);
    if (ro && ro[1]) shared.push({ id: ro[1].toLowerCase(), text: ro[2] });
    else if (le) shared.push({ id: le[1], text: le[2] });
    else if (/^list of /i.test(l)) optionsLabel = l;
    else instrLines.push(l);
  }
  const instruction = instrLines.join("\n");
  const kind = detect(instruction + "\n" + (optionsLabel ?? ""));
  const limit = wordLimit(instruction);

  const questions: Question[] = [];
  let cur: Question | null = null;
  for (const l of rest) {
    const n = NUMBERED.exec(l);
    const le = LETTER.exec(l);
    const ro = ROMAN.exec(l);
    if (n && Number(n[1]) >= from && Number(n[1]) <= to) {
      cur = { id: id("q"), number: Number(n[1]), text: n[2], answer: "" };
      questions.push(cur);
    } else if (cur && le && ["MCQ_SINGLE", "MCQ_MULTIPLE"].includes(kind.render)) {
      (cur.options ??= []).push({ id: le[1], text: le[2] });
    } else if (kind.render === "MATCHING" && (le || (ro && ro[1]))) {
      shared.push(le ? { id: le[1], text: le[2] } : { id: ro![1].toLowerCase(), text: ro![2] });
    } else if (cur) cur.text += " " + l;
  }

  // MCQ with several answers covers several numbers (e.g. 19–20) in one item
  if (kind.render === "MCQ_MULTIPLE" && questions.length) {
    const q = questions[0];
    q.numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    q.answer = q.numbers.map((n) => key.get(n) ?? "").filter(Boolean).map((a) => a.toUpperCase());
    questions.splice(1);
  } else {
    // numbers present in the range but missing from the text still get a slot
    for (let n = from; n <= to; n++) if (!questions.some((q) => q.number === n)) questions.push({ id: id("q"), number: n, text: "", answer: "" });
    questions.sort((a, b) => a.number - b.number);
    for (const q of questions) {
      const raw = key.get(q.number) ?? "";
      const [main, ...alts] = raw.split(/\s*(?:\/|\bOR\b)\s*/i).filter(Boolean);
      q.answer = kind.render === "TFNG" || kind.render === "YNNG" ? normaliseTf(main ?? "") : (main ?? "");
      if (alts.length) q.alternatives = alts;
      if (kind.render === "COMPLETION") {
        q.text = q.text.replace(/(?:_{2,}|\.{3,}|…+)(?:\s*(?:_{2,}|\.{3,}|…+))*/, "[BLANK]");
        if (!q.text.includes("[BLANK]")) q.text = (q.text + " [BLANK]").trim();
        if (limit) q.wordLimit = limit;
      }
    }
  }

  return {
    id: id("g"),
    render: kind.render,
    category: kind.category,
    instruction,
    ...(shared.length ? { options: shared, optionsLabel: optionsLabel ?? (kind.category === "MATCHING_HEADINGS" ? "List of Headings" : undefined) } : {}),
    ...(kind.choose ? { choose: kind.choose } : {}),
    questions,
  };
}

function normaliseTf(a: string) {
  const t = a.toUpperCase().replace(/\s+/g, " ").trim();
  return t === "T" ? "TRUE" : t === "F" ? "FALSE" : t === "NG" ? "NOT GIVEN" : t === "Y" ? "YES" : t === "N" ? "NO" : t;
}

/* ───────── writing ───────── */

function writing(text: string, title: string): TestContent {
  const marks = [...text.matchAll(/^\s*writing task\s*([12])\b.*$/gim)];
  const blocks = marks.length ? marks.map((m, i) => ({ n: Number(m[1]) as 1 | 2, text: text.slice(m.index! + m[0].length, marks[i + 1]?.index).trim() })) : [{ n: 2 as const, text }];
  return {
    schema: 1,
    skill: "writing",
    title,
    durationMin: 60,
    parts: blocks.map((b, i) => {
      const lines = b.text.split("\n").filter(Boolean);
      const instr = lines.filter((l) => /you should spend|write at least|minutes on this task/i.test(l));
      const prompt = lines.filter((l) => !instr.includes(l)).join("\n");
      return {
        id: id("p"),
        number: i + 1,
        title: `Task ${b.n}`,
        task: { number: b.n, prompt, instruction: instr.join("\n") || (b.n === 1 ? "You should spend about 20 minutes on this task. Write at least 150 words." : "You should spend about 40 minutes on this task. Write at least 250 words."), minWords: b.n === 1 ? 150 : 250, suggestedMinutes: b.n === 1 ? 20 : 40 },
        groups: [],
      };
    }),
  };
}
