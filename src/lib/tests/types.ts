/*
 * Structured test content. Every test (60 today, 300+ later) is data in this shape —
 * nothing is a hand-built page. The admin builder, the importer, the exam runner,
 * the scorer and the analysis engine all speak this one format.
 */

export type Skill = "listening" | "reading" | "writing" | "speaking";

/** How a group is rendered in the exam UI. */
export type RenderType =
  | "TFNG"
  | "YNNG"
  | "MCQ_SINGLE"
  | "MCQ_MULTIPLE"
  | "MATCHING"
  | "MAP_LABELING"
  | "COMPLETION" // notes / form / summary / sentence / short answer — inline inputs
  | "TABLE_COMPLETION"
  | "FLOW_CHART";

/** Analytics category — what the progress tracker and remedial drills reason about. */
export type QuestionCategory =
  | "TRUE_FALSE_NOT_GIVEN"
  | "YES_NO_NOT_GIVEN"
  | "MULTIPLE_CHOICE"
  | "MULTIPLE_CHOICE_MULTI"
  | "MATCHING_HEADINGS"
  | "MATCHING_INFORMATION"
  | "MATCHING_FEATURES"
  | "MATCHING_SENTENCE_ENDINGS"
  | "SUMMARY_COMPLETION"
  | "SENTENCE_COMPLETION"
  | "NOTE_COMPLETION"
  | "FORM_COMPLETION"
  | "TABLE_COMPLETION"
  | "FLOW_CHART_COMPLETION"
  | "MAP_LABELING"
  | "SHORT_ANSWER"
  | "MATCHING";

export type Option = { id: string; text: string };

export type Question = {
  id: string;
  /** First question number this item covers. */
  number: number;
  /** MCQ_MULTIPLE items cover several numbers (e.g. 19–20). Defaults to [number]. */
  numbers?: number[];
  /** Stem. Completion stems contain one "[BLANK]". */
  text: string;
  /** Single answer: string. Accepted alternatives go in `alternatives`. MCQ_MULTIPLE: letters. */
  answer: string | string[];
  alternatives?: string[];
  wordLimit?: number;
  /** Optional per-question extras (admin builder). */
  explanation?: string;
  evidence?: string; // exact quote from the passage / transcript
  /** Listening: second in the audio where the answer is heard (used by "Listen" in the analysis). */
  audioSec?: number;
  options?: Option[]; // MCQ_SINGLE / MCQ_MULTIPLE options live on the question
  /** Render this item on the same line as the previous one (legacy forms). */
  sameLine?: boolean;
};

export type QuestionGroup = {
  id: string;
  render: RenderType;
  category: QuestionCategory;
  instruction: string;
  title?: string;
  imageUrl?: string;
  options?: Option[]; // shared option box (matching, map, flow chart)
  optionsLabel?: string;
  questionsLabel?: string;
  table?: { headers: string[]; rows: string[][] };
  flowchart?: { title?: string; steps: { text: string }[] };
  /** For MCQ_MULTIPLE: how many letters to choose. */
  choose?: number;
  questions: Question[];
};

export type WritingTask = {
  number: 1 | 2;
  prompt: string;
  instruction: string;
  imageUrl?: string;
  minWords: number;
  suggestedMinutes: number;
};

export type Part = {
  id: string;
  number: number;
  title: string;
  /** Reading */
  passage?: { title: string; subtitle?: string; content: string };
  /** Listening: per-part audio or a start offset in the shared audio */
  audioUrl?: string;
  audioStartSec?: number;
  transcript?: string;
  /** Writing / speaking */
  task?: WritingTask;
  speaking?: { prompt: string; instruction: string };
  groups: QuestionGroup[];
};

export type TestContent = {
  schema: 1;
  skill: Skill;
  title: string;
  description?: string;
  durationMin: number;
  audioUrl?: string;
  parts: Part[];
};

/* ---------- answers & results ---------- */

/** answers[questionId] = string (inputs/radios/selects) | string[] (MCQ multiple) */
export type Answers = Record<string, string | string[] | undefined>;

export type QuestionResult = {
  questionId: string;
  number: number;
  partNumber: number;
  groupId: string;
  category: QuestionCategory;
  given: string;
  correct: string;
  isCorrect: boolean;
  /** extra info, e.g. "Over the word limit (2 words max)" */
  note?: string;
};

export type AttemptResult = {
  items: QuestionResult[];
  raw: number;
  max: number;
  band: number | null;
  /** band projected to a full 40-question test when the attempt is a part */
  projected: boolean;
  byCategory: Record<string, { correct: number; total: number }>;
  byPart: Record<string, { correct: number; total: number }>;
  writing?: { task: number; words: number; minWords: number }[];
};

export type Annotation = {
  id: string;
  /** data-annot-id of the container (e.g. "p1:para:3" or "q:q12") */
  target: string;
  start: number;
  end: number;
  kind: "highlight" | "note";
  note?: string;
  color?: string;
};
