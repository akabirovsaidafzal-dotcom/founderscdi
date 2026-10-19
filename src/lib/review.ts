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
export type EvLayer = { start: number; end: number; className: string; title?: string; qid?: string; label?: string };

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
          const list = (layers[target] ??= []);
          list.push({
            start: ev.start,
            end: ev.end,
            className: allRight ? "ev" : items.every((i) => !i.given?.trim()) ? "ev-skip" : "ev-wrong",
            title: `Question ${q.number}${ev.confidence === "medium" ? " · likely location" : ""}`,
            qid: q.id,
            label: `${q.number}`,
          });
          // inside the evidence: the answer itself (underlined) and the question's key words (bold)
          const sentence = a.paras[ev.para].slice(ev.start, ev.end);
          const lower = sentence.toLowerCase();
          const answers = [q.answer, ...(q.alternatives ?? [])].flat().map(String).filter((x) => x.length > 2 && !/^(TRUE|FALSE|NOT GIVEN|YES|NO|[A-Z]|[ivx]+)$/.test(x));
          for (const ans of answers) {
            const i = lower.indexOf(ans.toLowerCase());
            if (i >= 0) {
              list.push({ start: ev.start + i, end: ev.start + i + ans.length, className: "ans", title: "Answer" });
              break;
            }
          }
          for (const kw of info?.keywords ?? []) {
            const root = kw.toLowerCase().slice(0, Math.max(4, kw.length - 2));
            const m = new RegExp(`\\b${root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[a-z]*`, "i").exec(sentence);
            if (m) list.push({ start: ev.start + m.index, end: ev.start + m.index + m[0].length, className: "kw-ev" });
          }
        }
      }
  }
  return { review, layers };
}
