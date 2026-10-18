import type { Option, Part, QuestionCategory, QuestionGroup, RenderType, Skill, TestContent } from "./types";

/*
 * Spreadsheet import: one row per question (CSV or Excel).
 * Required columns: test_title, skill, part, type, question_number, question_text, answer
 * Optional: duration, passage_title, passage_text, audio_url, group, instruction, options,
 *           options_label, alternatives, word_limit, explanation, image_url, task_prompt
 * - passage_text / audio_url only need to be on the first row of each part
 * - a new question group starts when `group` changes (or when type/instruction changes)
 * - options: "A) first | B) second" or "i) heading | ii) heading"
 * - alternatives / multi answers: separate with "|"
 */

export const TABULAR_TEMPLATE_HEADERS = [
  "test_title",
  "skill",
  "duration",
  "part",
  "passage_title",
  "passage_text",
  "audio_url",
  "group",
  "type",
  "instruction",
  "options",
  "options_label",
  "question_number",
  "question_text",
  "answer",
  "alternatives",
  "word_limit",
  "explanation",
  "image_url",
];

const TYPE_MAP: Record<string, { render: RenderType; category: QuestionCategory }> = {
  TFNG: { render: "TFNG", category: "TRUE_FALSE_NOT_GIVEN" },
  YNNG: { render: "YNNG", category: "YES_NO_NOT_GIVEN" },
  MCQ: { render: "MCQ_SINGLE", category: "MULTIPLE_CHOICE" },
  MCQ_MULTI: { render: "MCQ_MULTIPLE", category: "MULTIPLE_CHOICE_MULTI" },
  HEADINGS: { render: "MATCHING", category: "MATCHING_HEADINGS" },
  MATCHING_INFO: { render: "MATCHING", category: "MATCHING_INFORMATION" },
  MATCHING_FEATURES: { render: "MATCHING", category: "MATCHING_FEATURES" },
  SENTENCE_ENDINGS: { render: "MATCHING", category: "MATCHING_SENTENCE_ENDINGS" },
  MATCHING: { render: "MATCHING", category: "MATCHING" },
  MAP: { render: "MAP_LABELING", category: "MAP_LABELING" },
  SUMMARY: { render: "COMPLETION", category: "SUMMARY_COMPLETION" },
  SENTENCE: { render: "COMPLETION", category: "SENTENCE_COMPLETION" },
  NOTE: { render: "COMPLETION", category: "NOTE_COMPLETION" },
  FORM: { render: "COMPLETION", category: "FORM_COMPLETION" },
  TABLE: { render: "COMPLETION", category: "TABLE_COMPLETION" },
  FLOWCHART: { render: "COMPLETION", category: "FLOW_CHART_COMPLETION" },
  SHORT_ANSWER: { render: "COMPLETION", category: "SHORT_ANSWER" },
};
export const TABULAR_TYPES = Object.keys(TYPE_MAP);

function parseOptions(s: string): Option[] {
  if (!s.trim()) return [];
  return s
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x, i) => {
      const m = x.match(/^([A-Za-z]{1,4}|\d+)[).:\-]\s*(.+)$/);
      return m ? { id: m[1], text: m[2] } : { id: String.fromCharCode(65 + i), text: x };
    });
}

export function tabularToContents(rows: Record<string, string>[]): { content: TestContent; errors: string[] }[] {
  const byTest = new Map<string, Record<string, string>[]>();
  for (const r of rows) {
    const k = (r["test_title"] || "Untitled test").trim();
    if (!byTest.has(k)) byTest.set(k, []);
    byTest.get(k)!.push(r);
  }
  const out: { content: TestContent; errors: string[] }[] = [];
  for (const [title, rs] of byTest) {
    const errors: string[] = [];
    const skill = (rs[0]["skill"] || "reading").toLowerCase() as Skill;
    if (!["listening", "reading", "writing"].includes(skill)) errors.push(`“${title}”: skill must be listening, reading or writing.`);
    const parts: Part[] = [];
    let gi = 0;
    let lastGroupKey = "";
    rs.forEach((r, i) => {
      const pn = Number(r["part"] || 1);
      let part = parts.find((p) => p.number === pn);
      if (!part) {
        part = { id: skill === "reading" ? `p${pn}` : skill === "writing" ? `task${pn}` : `s${pn}`, number: pn, title: `Part ${pn}`, groups: [] };
        parts.push(part);
      }
      if (r["passage_text"]) part.passage = { title: r["passage_title"] || `Passage ${pn}`, content: r["passage_text"] };
      if (r["audio_url"]) part.audioUrl = r["audio_url"];
      if (skill === "writing") {
        part.task = {
          number: (pn === 1 ? 1 : 2) as 1 | 2,
          prompt: r["question_text"] || r["task_prompt"] || "",
          instruction: r["instruction"] || (pn === 1 ? "Summarise the information… Write at least 150 words." : "Give reasons for your answer… Write at least 250 words."),
          imageUrl: r["image_url"] || undefined,
          minWords: pn === 1 ? 150 : 250,
          suggestedMinutes: pn === 1 ? 20 : 40,
        };
        return;
      }
      const typeKey = (r["type"] || "").toUpperCase().replace(/[\s/-]+/g, "_");
      const t = TYPE_MAP[typeKey];
      if (!t) {
        errors.push(`Row ${i + 2}: unknown type “${r["type"]}”. Use one of ${TABULAR_TYPES.join(", ")}.`);
        return;
      }
      const groupKey = `${pn}|${r["group"] || ""}|${typeKey}|${r["group"] ? "" : r["instruction"] ? i : ""}`;
      let g: QuestionGroup | undefined = part.groups.at(-1);
      if (!g || groupKey !== lastGroupKey || (r["instruction"] && g.instruction && r["instruction"] !== g.instruction && !r["group"])) {
        g = {
          id: `g${++gi}`,
          render: t.render,
          category: t.category,
          instruction: r["instruction"] || "",
          optionsLabel: r["options_label"] || undefined,
          imageUrl: r["image_url"] || undefined,
          options: ["MATCHING", "MAP_LABELING"].includes(t.render) ? parseOptions(r["options"] || "") : undefined,
          questions: [],
        };
        part.groups.push(g);
        lastGroupKey = groupKey;
      }
      const n = Number(r["question_number"]);
      if (!n) errors.push(`Row ${i + 2}: question_number is missing.`);
      const ans = (r["answer"] || "").split("|").map((x) => x.trim()).filter(Boolean);
      let text = r["question_text"] || "";
      if (t.render === "COMPLETION" && !text.includes("[BLANK]")) text = `${text} [BLANK]`.trim();
      g.questions.push({
        id: `q${n || i + 1}`,
        number: n || i + 1,
        text,
        answer: t.render === "MCQ_MULTIPLE" ? ans : ["TFNG", "YNNG"].includes(t.render) ? (ans[0] ?? "").toUpperCase() : ans[0] ?? "",
        ...(t.render === "MCQ_MULTIPLE" ? { numbers: ans.map((_, k) => (n || i + 1) + k) } : {}),
        ...(t.render !== "MCQ_MULTIPLE" && (r["alternatives"] || ans.length > 1) ? { alternatives: [...ans.slice(1), ...(r["alternatives"] || "").split("|").map((x) => x.trim()).filter(Boolean)] } : {}),
        ...(r["word_limit"] ? { wordLimit: Number(r["word_limit"]) } : {}),
        ...(r["explanation"] ? { explanation: r["explanation"] } : {}),
        ...(["MCQ_SINGLE", "MCQ_MULTIPLE"].includes(t.render) ? { options: parseOptions(r["options"] || "") } : {}),
      });
      if (t.render === "MCQ_MULTIPLE") g.choose = ans.length;
    });
    parts.sort((a, b) => a.number - b.number);
    out.push({
      content: {
        schema: 1,
        skill,
        title,
        durationMin: Number(rs[0]["duration"]) || (skill === "listening" ? 30 : 60),
        audioUrl: parts.find((p) => p.audioUrl)?.audioUrl,
        parts,
      },
      errors,
    });
  }
  return out;
}
