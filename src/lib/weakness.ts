/*
 * Question-type and criterion options for the questionnaire. Reading/Listening ids are the
 * existing test-engine categories (CATEGORY_LABEL), so drills, analysis and the plan share one taxonomy.
 */
export const READING_TYPES = [
  "MATCHING_HEADINGS",
  "MATCHING_INFORMATION",
  "MATCHING_FEATURES",
  "MATCHING_SENTENCE_ENDINGS",
  "TRUE_FALSE_NOT_GIVEN",
  "YES_NO_NOT_GIVEN",
  "MULTIPLE_CHOICE",
  "SENTENCE_COMPLETION",
  "SUMMARY_COMPLETION",
  "NOTE_COMPLETION",
  "TABLE_COMPLETION",
  "FLOW_CHART_COMPLETION",
  "SHORT_ANSWER",
] as const;

export const LISTENING_TYPES = [
  "MULTIPLE_CHOICE",
  "MATCHING",
  "MAP_LABELING",
  "FORM_COMPLETION",
  "NOTE_COMPLETION",
  "TABLE_COMPLETION",
  "FLOW_CHART_COMPLETION",
  "SENTENCE_COMPLETION",
  "SHORT_ANSWER",
] as const;

export const WRITING_FOCUS: Record<string, string> = {
  TASK1: "Task 1 (graphs, maps, processes)",
  TASK2: "Task 2 essays",
  TA: "Answering the question fully (Task Achievement / Response)",
  CC: "Organising ideas (Coherence & Cohesion)",
  LR: "Vocabulary (Lexical Resource)",
  GRA: "Grammar (Range & Accuracy)",
};

export const SPEAKING_FOCUS: Record<string, string> = {
  PART1: "Part 1 — everyday questions",
  PART2: "Part 2 — the 2-minute talk",
  PART3: "Part 3 — discussion",
  FLUENCY: "Fluency (speaking without long pauses)",
  VOCABULARY: "Vocabulary",
  GRAMMAR: "Grammar",
  PRONUNCIATION: "Pronunciation",
  COHERENCE: "Organising answers",
};
