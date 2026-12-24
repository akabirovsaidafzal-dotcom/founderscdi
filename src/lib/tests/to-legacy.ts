import type { LegacyTest } from "./legacy";
import type { QuestionGroup, TestContent } from "./types";

/*
 * TestContent → the classic founderscdi.uz JSON (the tests.zip format), so any test can be opened in the
 * Classic editor and exported. convertLegacy() turns it back; the pair round-trips.
 */

type LQ = LegacyTest["questions"][number];

const CLASSIC_TYPE = (g: QuestionGroup): string => {
  switch (g.render) {
    case "TFNG":
      return "TRUE_FALSE_NOT_GIVEN";
    case "YNNG":
      return "YES_NO_NOT_GIVEN";
    case "MCQ_SINGLE":
      return "MCQ_SINGLE";
    case "MCQ_MULTIPLE":
      return "MCQ_MULTIPLE";
    case "MATCHING":
      return "MATCHING";
    case "MAP_LABELING":
      return "PLAN_MAP_LABELING";
    case "TABLE_COMPLETION":
      return "TABLE_COMPLETION";
    case "FLOW_CHART":
      return "FLOW_CHART_COMPLETION";
  }
  switch (g.category) {
    case "SUMMARY_COMPLETION":
    case "SENTENCE_COMPLETION":
    case "NOTE_COMPLETION":
    case "FORM_COMPLETION":
    case "SHORT_ANSWER":
    case "TABLE_COMPLETION":
    case "FLOW_CHART_COMPLETION":
      return g.category;
    default:
      return "SUMMARY_COMPLETION";
  }
};

export function toLegacy(c: TestContent): LegacyTest {
  const type = c.skill.toUpperCase();
  if (c.skill === "writing")
    return {
      title: c.title,
      type,
      duration: c.durationMin,
      description: c.description ?? "",
      questions: c.parts.map((p, i) => ({
        id: p.id || `task${i + 1}`,
        type: "SHORT_ANSWER",
        questionText: p.task?.prompt ?? "",
        instruction: p.task?.instruction ?? "",
        ...(p.task?.imageUrl ? { imageUrl: p.task.imageUrl } : {}),
        points: 1,
      })),
    };
  if (c.skill === "speaking")
    return {
      title: c.title,
      type,
      duration: c.durationMin,
      description: c.description ?? "",
      questions: c.parts.map((p, i) => ({ id: p.id || `sp${i + 1}`, type: "SHORT_ANSWER", questionText: p.speaking?.prompt ?? p.title, instruction: p.speaking?.instruction ?? "", points: 1 })),
    };

  const passages = c.skill === "reading" ? c.parts.map((p, i) => ({ id: p.id || `passage-${i + 1}`, title: p.passage?.title ?? p.title, content: p.passage?.content ?? "" })) : undefined;
  const questions: LQ[] = [];
  for (const [pi, p] of c.parts.entries()) {
    let firstOfPart = true;
    for (const g of p.groups) {
      const t = CLASSIC_TYPE(g);
      const nums = g.questions.flatMap((q) => q.numbers ?? [q.number]);
      const range = nums.length ? `${Math.min(...nums)}-${Math.max(...nums)}` : "";
      g.questions.forEach((q, qi) => {
        const first = qi === 0;
        const alts = q.alternatives ?? [];
        const lq: LQ = {
          id: q.id,
          number: q.number,
          type: t,
          questionText: q.text,
          points: q.numbers?.length ?? 1,
          correctAnswer: Array.isArray(q.answer) ? q.answer : alts.length ? [q.answer, ...alts] : q.answer,
          ...(c.skill === "reading" ? { passageId: passages![pi].id } : {}),
          ...(q.wordLimit ? { wordLimit: q.wordLimit } : {}),
          ...(q.sameLine ? { isInSameLine: true } : {}),
          ...(q.options?.length ? { options: q.options } : {}),
        };
        if (first) {
          lq.instruction = g.instruction || "Answer the questions.";
          if (range) lq.questionRange = range;
          if (g.title) lq.title = g.title;
          if (g.imageUrl) lq.imageUrl = g.imageUrl;
          if (g.options?.length && !lq.options) lq.options = g.options;
          if (g.optionsLabel) lq.optionsLabel = g.optionsLabel;
          if (g.questionsLabel) lq.questionsLabel = g.questionsLabel;
          if (g.table) lq.tableData = g.table;
          if (g.flowchart) lq.flowchartData = g.flowchart;
          if (firstOfPart && p.audioUrl) lq.partAudioUrl = p.audioUrl;
          if (firstOfPart && typeof p.audioStartSec === "number") lq.partAudioStartSec = p.audioStartSec;
          firstOfPart = false;
        }
        questions.push(lq);
      });
    }
  }
  return {
    title: c.title,
    type,
    duration: c.durationMin,
    description: c.description ?? "",
    ...(c.audioUrl ? { audioUrl: c.audioUrl } : {}),
    ...(passages ? { passages } : {}),
    questions,
  };
}
