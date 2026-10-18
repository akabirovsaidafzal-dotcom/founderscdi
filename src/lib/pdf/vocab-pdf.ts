import { Document, Page, Text, View } from "@react-pdf/renderer";
import { createElement as h, type ReactNode } from "react";
import { schema } from "@/lib/db";
import { C, Cover, Footer, Header, pdfText, uniText } from "@/lib/pdf/common";
import { fmtDate } from "@/lib/dates";


/*
 * Vocabulary study sheets: one card per word — the word, part of speech and level, a plain definition,
 * an example with the word in bold, collocations, and the Uzbek / Russian translations
 * (Geist font, so Cyrillic and the Uzbek letters render correctly).
 */

const page = { paddingTop: 58, paddingBottom: 56, paddingHorizontal: 44, fontFamily: "Helvetica", fontSize: 10, color: C.ink, lineHeight: 1.45 };

/** The example sentence with every form of the word in bold red. */
function example(text: string, word: string, forms: string[]): ReactNode[] {
  const stems = [word, ...forms]
    .map((w) => w.trim())
    .filter(Boolean)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`\\b(${stems.join("|")})[a-z]*`, "gi");
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of pdfText(text).matchAll(re)) {
    if (m.index! > last) out.push(pdfText(text).slice(last, m.index));
    out.push(h(Text, { key: m.index, style: { fontFamily: "Helvetica-Bold", color: C.red } }, m[0]));
    last = m.index! + m[0].length;
  }
  out.push(pdfText(text).slice(last));
  return out;
}

type Unit = typeof schema.vocabUnits.$inferSelect;
type Word = typeof schema.vocabWords.$inferSelect;

export function vocabPdf({ units, words, allUnits, title, u }: { units: Unit[]; words: Word[]; allUnits: { id: string }[]; title: string; u: { fullName: string; publicId: string } }) {
  return h(
    Document,
    { title: `${title} - Study sheet`, author: "Founders English School" },
    h(Cover, { title, subtitle: "IELTS Vocabulary", name: u.fullName, studentId: u.publicId, score: "Study sheet", scoreLabel: "DOCUMENT", date: fmtDate(new Date()) }),
    ...units.map((unit) => {
      const list = words.filter((w) => w.unitId === unit.id);
      const no = allUnits.findIndex((x) => x.id === unit.id) + 1;
      return h(
        Page,
        { key: unit.id, size: "A4", style: page },
        h(Header, { title: `Vocabulary · ${unit.title}`, section: `Unit ${no}` }),
        // unit heading
        h(
          View,
          { style: { flexDirection: "row", alignItems: "center", marginBottom: 14 } },
          h(View, { style: { width: 44, height: 44, borderRadius: 8, backgroundColor: C.red, alignItems: "center", justifyContent: "center", marginRight: 12 } }, h(Text, { style: { color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 18 } }, String(no))),
          h(
            View,
            { style: { flex: 1 } },
            h(Text, { style: { fontSize: 19, fontFamily: "Helvetica-Bold", lineHeight: 1.2 } }, pdfText(unit.title)),
            h(Text, { style: { fontSize: 9.5, color: C.muted, marginTop: 4 } }, `${pdfText(unit.description)}  ·  ${list.length} words`),
          ),
        ),
        // word cards
        ...list.map((w, i) =>
          h(
            View,
            { key: w.id, wrap: false, style: { flexDirection: "row", borderRadius: 6, backgroundColor: i % 2 ? "#FFFFFF" : C.paper, padding: 9, marginBottom: 6 } },
            h(
              View,
              { style: { width: 128, paddingRight: 8 } },
              h(Text, { style: { fontSize: 12.5, fontFamily: "Helvetica-Bold", color: C.ink } }, pdfText(w.word)),
              h(
                View,
                { style: { flexDirection: "row", marginTop: 3, gap: 4 } },
                h(Text, { style: { fontSize: 7.5, color: C.muted, borderWidth: 0.6, borderColor: C.line, borderRadius: 3, paddingHorizontal: 3, paddingVertical: 1 } }, pdfText(w.pos)),
                h(Text, { style: { fontSize: 7.5, color: "#FFFFFF", backgroundColor: w.level === "C1" || w.level === "C2" ? C.red : C.ink, borderRadius: 3, paddingHorizontal: 3, paddingVertical: 1 } }, w.level),
              ),
            ),
            h(
              View,
              { style: { flex: 1, paddingRight: 8 } },
              h(Text, { style: { fontSize: 10 } }, pdfText(w.definition)),
              h(Text, { style: { fontSize: 9.5, color: "#3A3B40", marginTop: 3, fontFamily: "Helvetica-Oblique" } }, ...example(w.example, w.word, w.forms)),
              w.collocations.length
                ? h(Text, { style: { fontSize: 8.5, color: C.muted, marginTop: 3 } }, h(Text, { style: { fontFamily: "Helvetica-Bold", color: C.ink } }, "Collocations: "), pdfText(w.collocations.join(" · ")))
                : null,
            ),
            h(
              View,
              { style: { width: 118, borderLeftWidth: 0.8, borderColor: C.line, paddingLeft: 8 } },
              h(Text, { style: { fontSize: 7, color: C.muted, letterSpacing: 1 } }, "UZ"),
              h(Text, { style: { fontFamily: "Geist", fontSize: 9.5 } }, uniText(w.uz)),
              h(Text, { style: { fontSize: 7, color: C.muted, letterSpacing: 1, marginTop: 3 } }, "RU"),
              h(Text, { style: { fontFamily: "Geist", fontSize: 9.5 } }, uniText(w.ru)),
            ),
          ),
        ),
        h(Footer, { label: `Founders English School · Vocabulary · ${unit.title}` }),
      );
    }),
  );
}
