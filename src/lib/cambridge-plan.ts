type CambridgeSkill = "listening" | "reading" | "writing";

/* ───────── splitting an uploaded book PDF into its papers ───────── */

export type SectionPlan = {
  test: number;
  skill: CambridgeSkill;
  /** 1-based, inclusive */
  from: number;
  to: number;
  /** answer-key pages for this test and skill (Listening / Reading) */
  keys: number[];
};

const top = (t: string) => t.slice(0, 260);

/**
 * Finds the Listening, Reading and Writing papers of each test from the page texts, using the
 * headings every Cambridge book prints in capitals (LISTENING … PART 1, READING PASSAGE 1,
 * WRITING TASK 1). Running headers ("Listening", "Test 2") are title case and are ignored.
 * Scanned books have no text, so the plan comes back empty and the admin types the page ranges.
 */
export function planBook(pages: string[]): SectionPlan[] {
  type Mark = { page: number; kind: CambridgeSkill | "speaking" | "end"; test?: number };
  const marks: Mark[] = [];
  let test = 0;
  pages.forEach((raw, i) => {
    const t = raw.replace(/\s+/g, " ");
    const head = top(t);
    const page = i + 1;
    if (/\bAudioscripts?\b/.test(head) || /answer keys?/i.test(head) || /Sample (Writing )?answers/i.test(head)) {
      marks.push({ page, kind: "end" });
      return;
    }
    if (/\bLISTENING\b/.test(head) && /\bPART 1\b/.test(t)) {
      const m = /\bTest\s*(\d)\b/.exec(head);
      test = m ? Number(m[1]) : test + 1;
      marks.push({ page, kind: "listening", test });
    } else if (/READING PASSAGE 1\b/.test(t.replace(/\s+/g, " ")) && /\bREADING\b/.test(head)) marks.push({ page, kind: "reading", test });
    else if (/\bWRITING\b/.test(head) && /\bTASK 1\b/.test(t)) marks.push({ page, kind: "writing", test });
    else if (/\bSPEAKING\b/.test(head) && /\bPART 1\b/.test(t)) marks.push({ page, kind: "speaking", test });
  });
  const plan: SectionPlan[] = [];
  marks.forEach((m, i) => {
    if (m.kind === "end" || m.kind === "speaking" || !m.test) return;
    const next = marks.slice(i + 1).find((x) => x.page > m.page);
    plan.push({ test: m.test, skill: m.kind, from: m.page, to: (next?.page ?? pages.length + 1) - 1, keys: [] });
  });
  // answer keys: "TEST 2 … LISTENING" / "READING" on the key pages
  pages.forEach((raw, i) => {
    const t = raw.replace(/\s+/g, " ");
    if (!/answer keys?/i.test(top(t))) return;
    const m = /\bTEST\s*(\d)\b/i.exec(t);
    if (!m) return;
    const n = Number(m[1]);
    for (const skill of ["listening", "reading"] as const) {
      if (!new RegExp(`\\b${skill.toUpperCase()}\\b`).test(t)) continue;
      const p = plan.find((x) => x.test === n && x.skill === skill);
      if (p && !p.keys.includes(i + 1)) p.keys.push(i + 1);
    }
  });
  return plan.filter((p) => p.to >= p.from);
}

/** "11-16, 118" → [11,12,13,14,15,16,118] (1-based, deduplicated, at most 60 pages). */
export function parsePages(s: string, max: number) {
  const out: number[] = [];
  for (const part of s.split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let p = Math.min(a, b); p <= Math.max(a, b) && out.length < 60; p++) if (p >= 1 && p <= max && !out.includes(p)) out.push(p);
  }
  return out;
}
