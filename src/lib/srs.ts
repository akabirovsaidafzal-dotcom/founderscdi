/*
 * Vocabulary spaced repetition (Leitner boxes 0–5). A correct answer moves the word up one box,
 * a wrong one sends it back to box 0. The box decides when the word is due again.
 */
export const INTERVAL_DAYS = [0, 1, 2, 4, 7, 14] as const;
export const MAX_BOX = INTERVAL_DAYS.length - 1;

export function nextReview(box: number | null | undefined, correct: boolean, now = new Date()) {
  const next = correct ? Math.min(MAX_BOX, (box ?? 0) + 1) : 0;
  return { box: next, dueAt: new Date(now.getTime() + INTERVAL_DAYS[next] * 86_400_000) };
}

export function isDue(dueAt: Date, now = new Date()) {
  return dueAt.getTime() <= now.getTime();
}
