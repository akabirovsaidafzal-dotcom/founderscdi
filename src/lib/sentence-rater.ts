/*
 * Rule-based IELTS-style rating of a single sentence that uses a target word.
 * An estimate for practice — swap for the AI endpoint later (same return shape).
 */

const SUBORDINATORS = ["although", "though", "which", "who", "whom", "whose", "whereas", "because", "if", "while", "despite", "unless", "since", "that", "when", "where", "so that", "in order to", "not only", "provided"];
const BASIC = new Set(["good", "bad", "big", "small", "very", "thing", "things", "nice", "a lot", "lots", "get", "got", "do", "make"]);

export function formsOf(word: string): string[] {
  const w = word.toLowerCase();
  if (w.includes(" ")) return [w, w + "s"];
  const out = new Set([w, w + "s", w + "es", w + "ed", w + "d", w + "ing", w + "ly", w + "er"]);
  if (w.endsWith("e")) {
    out.add(w.slice(0, -1) + "ing");
    out.add(w.slice(0, -1) + "ion");
  }
  if (w.endsWith("y")) {
    out.add(w.slice(0, -1) + "ies");
    out.add(w.slice(0, -1) + "ied");
  }
  if (/[^aeiou][aeiou][^aeiouwy]$/.test(w)) {
    out.add(w + w.slice(-1) + "ed");
    out.add(w + w.slice(-1) + "ing");
  }
  out.add(w + "ation");
  out.add(w + "ment");
  return [...out];
}

export function rateSentence(sentence: string, word: string, collocations: string[] = []) {
  const s = sentence.trim().replace(/\s+/g, " ");
  const lower = s.toLowerCase();
  const words = s.match(/[A-Za-z'-]+/g) ?? [];
  const n = words.length;
  const feedback: string[] = [];
  const used = word.includes(" ") ? lower.includes(word.toLowerCase()) : words.some((w) => formsOf(word).includes(w.toLowerCase()));

  if (!used) return { band: 4, feedback: [`The sentence doesn’t use “${word}”. Include the word (or one of its forms).`] };
  if (n < 4) return { band: 4.5, feedback: ["Too short to show the word’s meaning. Write a full sentence with some context."] };

  let band = n < 8 ? 5.5 : n <= 14 ? 6 : n <= 24 ? 6.5 : 6.5;
  if (n < 8) feedback.push("Add context (who, why, when) so the meaning of the word is clear.");

  const sub = SUBORDINATORS.filter((x) => new RegExp(`\\b${x}\\b`).test(lower));
  if (sub.length && n >= 10) {
    band += 0.5;
    feedback.push(`Good complex structure (${sub.slice(0, 2).join(", ")}).`);
  } else if (n >= 8) feedback.push("Try a complex sentence — e.g. add a clause with “which”, “although” or “because”.");

  if (n >= 10 && /\b(is|are|was|were|be|been|being)\s+\w+(ed|en)\b/.test(lower)) {
    band += 0.25;
    feedback.push("Passive voice used accurately.");
  }
  const avgLen = words.reduce((a, w) => a + w.length, 0) / n;
  if (avgLen >= 5.3) {
    band += 0.5;
    feedback.push("Wide, precise vocabulary.");
  }
  const col = collocations.find((c) => lower.includes(c.toLowerCase().split(" ").filter((x) => x.length > 3).join(" ")) || lower.includes(c.toLowerCase()));
  if (col) {
    band += 0.5;
    feedback.push(`Natural collocation: “${col}”.`);
  } else if (collocations.length) feedback.push(`Try a natural collocation, e.g. “${collocations[0]}”.`);

  const basic = words.filter((w) => BASIC.has(w.toLowerCase()));
  if (basic.length >= 2) {
    band -= 0.5;
    feedback.push(`Replace basic words (${[...new Set(basic.map((b) => b.toLowerCase()))].join(", ")}) with more precise ones.`);
  }
  if (!/^[A-Z"“]/.test(s)) {
    band -= 0.5;
    feedback.push("Start with a capital letter.");
  }
  if (!/[.!?]["”]?$/.test(s)) {
    band -= 0.25;
    feedback.push("End the sentence with a full stop.");
  }
  if (/\bi\b/.test(s)) {
    band -= 0.5;
    feedback.push("“I” is always a capital letter.");
  }
  const rep = words.map((w) => w.toLowerCase()).filter((w, i, a) => w.length > 3 && a.indexOf(w) !== i);
  if (rep.length >= 2) {
    band -= 0.25;
    feedback.push("Avoid repeating the same words.");
  }
  band = Math.max(4, Math.min(8, Math.round(band * 2) / 2));
  return { band, feedback };
}
