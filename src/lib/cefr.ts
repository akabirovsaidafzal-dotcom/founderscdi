import { isCoreWord } from "./core-words";

/*
 * Levels by the official rules (IDP "IELTS and CEFR levels", ielts.org "IELTS scoring in detail"),
 * plus a list of everyday words so a basic word can never come out as C1.
 */

export const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Cefr = (typeof CEFR)[number];

/** IELTS band → CEFR: C2 8.5–9, C1 7–8, B2 5.5–6.5, B1 4–5, A2 3–3.5, A1 below. */
export function bandToCefr(band: number): Cefr {
  if (band >= 8.5) return "C2";
  if (band >= 7) return "C1";
  if (band >= 5.5) return "B2";
  if (band >= 4) return "B1";
  if (band >= 3) return "A2";
  return "A1";
}

/** Middle of each CEFR level's band range, for when only a level is known. */
export const CEFR_BAND: Record<Cefr, number> = { A1: 2.5, A2: 3.5, B1: 4.5, B2: 6, C1: 7.5, C2: 8.5 };

export const isCefr = (x: string): x is Cefr => (CEFR as readonly string[]).includes(x);

const STOP = new Set("a an the of to in on at for by with and or but up out off down over into from as be is are was were it its this that than".split(" "));

/**
 * CEFR level from word frequency (occurrences per million words, Datamuse / Google Books Ngram).
 * Thresholds follow how the English Vocabulary Profile spreads frequent vs rare words; phrases are
 * judged by their rarest content word.
 */
export function levelFromFrequency(perMillion: number): Cefr {
  if (perMillion >= 90) return "A1";
  if (perMillion >= 32) return "A2";
  if (perMillion >= 10) return "B1";
  if (perMillion >= 3) return "B2";
  if (perMillion >= 0.7) return "C1";
  return "C2";
}

async function frequency(word: string): Promise<number | null> {
  try {
    const r = await fetch(`https://api.datamuse.com/words?sp=${encodeURIComponent(word)}&md=f&max=1`, { signal: AbortSignal.timeout(6000), next: { revalidate: 60 * 60 * 24 * 30 } });
    if (!r.ok) return null;
    const j = (await r.json()) as { word: string; tags?: string[] }[];
    const hit = j.find((x) => x.word.toLowerCase() === word.toLowerCase());
    const f = hit?.tags?.find((t) => t.startsWith("f:"));
    return f ? Number(f.slice(2)) : 0;
  } catch {
    return null;
  }
}

/**
 * The level to store for a word.
 *  - Everyday A1–A2 words (core list) are never above A2; phrases made only of them never above B1.
 *  - Any other word keeps the editor's / AI's level (the AI is given the official level guide).
 *  - With no level given, word frequency gives a first estimate.
 */
export async function checkedWordLevel(word: string, given?: string): Promise<Cefr> {
  const g = given && isCefr(given) ? given : null;
  const parts = word.toLowerCase().split(/[\s-]+/).filter((w) => w && !STOP.has(w));
  const words = parts.length ? parts : [word.toLowerCase()];
  if (words.every(isCoreWord)) {
    const cap = words.length > 1 ? 2 : 1;
    return CEFR[Math.min(g ? CEFR.indexOf(g) : cap, cap)];
  }
  if (g) return g;
  const freqs = (await Promise.all(words.map(frequency))).filter((x): x is number => x !== null);
  if (!freqs.length) return "B2";
  return CEFR[Math.min(5, CEFR.indexOf(levelFromFrequency(Math.min(...freqs))) + (words.length > 1 ? 1 : 0))];
}
