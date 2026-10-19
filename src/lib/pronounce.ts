/*
 * Pronunciation (IPA) and spelling help for vocabulary.
 * IPA comes from Wiktionary (Wikimedia API, no key; British/RP pronunciation preferred);
 * spelling suggestions from Datamuse (no key). Results are cached by Next for 30 days.
 * AI proofreading is layered on top in the admin actions when a key is connected.
 */

const MONTH = 60 * 60 * 24 * 30;
const UA = { "user-agent": "FoundersCDI/1.0 (https://founderscdi.vercel.app; vocabulary pronunciation)" };

export type Pron = { ipa: string; found: boolean; misspellingOf?: string };

const cleanWord = (w: string) => w.trim().replace(/[^A-Za-z' -]/g, "").replace(/\s+/g, " ").slice(0, 60);

async function wiktionary(title: string): Promise<Pron> {
  try {
    const url = `https://en.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json&formatversion=2&redirects=1`;
    const r = await fetch(url, { headers: UA, next: { revalidate: MONTH }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) return { ipa: "", found: false };
    const j = (await r.json()) as { parse?: { wikitext?: string } };
    const text = j.parse?.wikitext ?? "";
    const start = text.indexOf("==English==");
    if (start < 0) return { ipa: "", found: false };
    const rest = text.slice(start + 11);
    const end = rest.search(/\n==[^=]/);
    const en = end < 0 ? rest : rest.slice(0, end);
    const miss = /\{\{(?:misspelling of|common misspelling of)\|en\|([^}|]+)/i.exec(en);
    if (miss) return { ipa: "", found: false, misspellingOf: miss[1] };
    const lines = en.split("\n").filter((l) => l.includes("{{IPA|en|"));
    const pick = lines.find((l) => /\{\{(?:a|accent)\|[^}]*\b(UK|RP|GB|Received Pronunciation|British)\b/i.test(l)) ?? lines.find((l) => !/\{\{(?:a|accent)\|[^}]*\b(US|GA|General American)\b/i.test(l)) ?? lines[0];
    const ipa = pick ? (/\{\{IPA\|en\|([^}]*)\}\}/.exec(pick)?.[1].split("|").find((x) => /^[/[]/.test(x.trim())) ?? "") : "";
    return { ipa: ipa ? `/${ipa.trim().replace(/^[/[]|[/\]]$/g, "")}/` : "", found: true };
  } catch {
    return { ipa: "", found: false };
  }
}

/** IPA for a word or short phrase (phrases fall back to joining each word's IPA). */
export async function lookupPron(word: string): Promise<Pron> {
  const w = cleanWord(word);
  if (!w) return { ipa: "", found: false };
  let p = await wiktionary(w);
  if (!p.found && !p.misspellingOf && w !== w.toLowerCase()) p = await wiktionary(w.toLowerCase());
  if (p.ipa || !w.includes(" ")) return p;
  const parts = await Promise.all(w.toLowerCase().split(" ").slice(0, 4).map(wiktionary));
  if (parts.some((x) => !x.ipa)) return { ipa: "", found: p.found || parts.every((x) => x.found) };
  return { ipa: `/${parts.map((x) => x.ipa.replace(/^\/|\/$/g, "")).join(" ")}/`, found: true };
}

/** null = spelled correctly; otherwise the closest real words (may be empty). */
export async function spellCheck(word: string): Promise<string[] | null> {
  const w = cleanWord(word);
  if (!w) return null;
  const p = await lookupPron(w);
  if (p.found) return null;
  const out = new Set<string>(p.misspellingOf ? [p.misspellingOf] : []);
  try {
    const s = await fetch(`https://api.datamuse.com/sug?s=${encodeURIComponent(w.toLowerCase())}&max=5`, { next: { revalidate: MONTH }, signal: AbortSignal.timeout(6000) });
    if (s.ok) for (const x of (await s.json()) as { word: string }[]) if (x.word !== w.toLowerCase()) out.add(x.word);
  } catch {}
  return [...out].slice(0, 4);
}

/** Runs `fn` over items with a small concurrency limit (polite to the free APIs). */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}
