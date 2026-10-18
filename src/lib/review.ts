import type { AttemptResult, TestContent } from "./tests/types";
import { analysePart, CATEGORY_TIP } from "./tests/analysis";
import { CATEGORY_LABEL } from "./tests/engine";

export type ReviewItem = {
  isCorrect: boolean;
  correct: string;
  given: string;
  note?: string;
  explanation?: string;
  keywords?: string[];
  hasEvidence?: boolean;
};
export type EvLayer = { start: number; end: number; className: string; title?: string; qid?: string };

/** Everything the analysis screen highlights: per-question verdicts, keywords, and evidence marks in the passage. */
export function buildReview(content: TestContent, result: AttemptResult | null) {
  const review: Record<string, ReviewItem> = {};
  const layers: Record<string, EvLayer[]> = {};
  if (!result) return { review, layers };

  for (const part of content.parts) {
    const a = analysePart(part);
    for (const g of part.groups)
      for (const q of g.questions) {
        const items = result.items.filter((i) => i.questionId === q.id);
        if (!items.length) continue;
        const allRight = items.every((i) => i.isCorrect);
        const info = a.byQuestion[q.id];
        const ev = info?.evidence;
        const tip = !allRight ? CATEGORY_TIP[g.category] : undefined;
        review[q.id] = {
          isCorrect: allRight,
          correct: items.length > 1 ? (Array.isArray(q.answer) ? q.answer.join(", ") : items.map((i) => i.correct).join(", ")) : items[0].correct,
          given: items.map((i) => i.given).filter(Boolean).join(", "),
          note: items.find((i) => i.note)?.note,
          explanation: q.explanation ?? (tip ? `${CATEGORY_LABEL[g.category]}: ${tip}` : undefined),
          keywords: info?.keywords,
          hasEvidence: !!ev,
        };
        if (ev && (part.passage || part.transcript)) {
          const target = `${part.id}:p:${ev.para}`;
          (layers[target] ??= []).push({
            start: ev.start,
            end: ev.end,
            className: allRight ? "ev" : "ev-wrong",
            title: `Q${q.number}${ev.confidence === "medium" ? " (likely location)" : ""}`,
            qid: q.id,
          });
        }
      }
  }
  return { review, layers };
}
