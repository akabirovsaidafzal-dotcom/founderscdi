import { Document, Page, Text, View } from "@react-pdf/renderer";
import { createElement as h } from "react";
import type { schema } from "@/lib/db";
import { C, Cover, Footer, Header, pdfText } from "./common";

type Item = typeof schema.libraryItems.$inferSelect;

const page = { paddingTop: 58, paddingBottom: 56, paddingHorizontal: 48, fontFamily: "Helvetica", fontSize: 10.5, color: C.ink, lineHeight: 1.45 };
const title = (t: string) => h(Text, { style: { fontSize: 9, fontFamily: "Helvetica-Bold", letterSpacing: 1.4, color: C.red, marginTop: 16, marginBottom: 8 } }, t.toUpperCase());

/** Library study sheet: text (for Founders articles), key points, timeline, vocabulary, quiz + answer key, writing task. */
export function libraryPdf(it: Item, student: { name: string; id: string }, date: string) {
  const x = it.extras ?? {};
  const kindName = it.kind === "video" ? "Video" : it.kind === "podcast" ? "Podcast" : it.kind === "essay" ? "Model essay" : "Article";
  const sections = [
    // the reading text itself (only for texts we publish)
    it.body
      ? [
          title("Text"),
          ...it.body
            .split(/\n\s*\n/)
            .filter((p) => p.trim())
            .map((p, i) => h(Text, { key: `b${i}`, style: { marginBottom: 7, textAlign: "justify" as const } }, pdfText(p.trim()))),
        ]
      : [],
    x.keyPoints?.length
      ? [
          title("Key points"),
          ...x.keyPoints.map((p, i) =>
            h(View, { key: `k${i}`, style: { flexDirection: "row", marginBottom: 4 }, wrap: false }, h(Text, { style: { width: 16, fontFamily: "Helvetica-Bold", color: C.red } }, `${i + 1}.`), h(Text, { style: { flex: 1 } }, pdfText(p))),
          ),
        ]
      : [],
    x.timeline?.length
      ? [
          title(it.kind === "video" ? "Minute-by-minute" : "Episode guide"),
          ...x.timeline.map((t, i) =>
            h(
              View,
              { key: `t${i}`, style: { flexDirection: "row", paddingVertical: 3, borderBottomWidth: 0.5, borderColor: C.line }, wrap: false },
              h(Text, { style: { width: 44, fontFamily: "Helvetica-Bold", color: C.red } }, t.t),
              h(Text, { style: { flex: 1 } }, pdfText(t.label)),
            ),
          ),
        ]
      : [],
    x.vocab?.length
      ? [
          title("C1 vocabulary"),
          ...x.vocab.map((v, i) =>
            h(
              View,
              { key: `v${i}`, style: { flexDirection: "row", padding: 6, borderRadius: 4, backgroundColor: i % 2 ? "#FFFFFF" : C.paper }, wrap: false },
              h(Text, { style: { width: 150, fontFamily: "Helvetica-Bold" } }, pdfText(v.word)),
              h(
                View,
                { style: { flex: 1 } },
                h(Text, null, pdfText(v.meaning)),
                v.example ? h(Text, { style: { fontFamily: "Helvetica-Oblique", color: C.muted, fontSize: 9.5, marginTop: 1 } }, pdfText(v.example)) : null,
              ),
            ),
          ),
        ]
      : [],
    x.quiz?.length
      ? [
          title("Check yourself"),
          ...x.quiz.map((q, i) =>
            h(
              View,
              { key: `q${i}`, style: { marginBottom: 8 }, wrap: false },
              h(Text, { style: { fontFamily: "Helvetica-Bold" } }, `${i + 1}. ${pdfText(q.q)}`),
              h(Text, { style: { marginLeft: 14, color: "#3A3B40", marginTop: 2 } }, q.options.map((o, oi) => `${String.fromCharCode(65 + oi)}  ${pdfText(o)}`).join("      ")),
            ),
          ),
        ]
      : [],
    x.writingTask
      ? [title("Writing Task 2 practice"), h(View, { key: "w", style: { borderLeftWidth: 3, borderColor: C.red, paddingLeft: 10 } }, h(Text, { style: { fontFamily: "Helvetica-Bold" } }, pdfText(x.writingTask)))]
      : [],
  ].flat();

  const key = x.quiz?.length
    ? h(
        Page,
        { key: "key", size: "A4", style: page },
        h(Header, { title: it.title, section: "Answer key" }),
        h(Text, { style: { fontSize: 16, fontFamily: "Helvetica-Bold", marginBottom: 10 } }, "Answer key"),
        ...x.quiz.map((q, i) =>
          h(
            View,
            { key: i, style: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 0.5, borderColor: C.line } },
            h(Text, { style: { width: 24, fontFamily: "Helvetica-Bold" } }, `${i + 1}.`),
            h(Text, { style: { flex: 1 } }, `${String.fromCharCode(65 + q.answer)} - ${pdfText(q.options[q.answer])}${q.why ? `  (${pdfText(q.why)})` : ""}`),
          ),
        ),
        h(Footer, { label: `Founders English School · ${it.title}` }),
      )
    : null;

  return h(
    Document,
    { title: `${it.title} - Study sheet`, author: "Founders English School" },
    h(Cover, { title: it.title, subtitle: `Library · ${kindName}${it.level ? ` · ${it.level}` : ""}`, name: student.name, studentId: student.id, score: "Study sheet", scoreLabel: "DOCUMENT", date }),
    h(
      Page,
      { size: "A4", style: page },
      h(Header, { title: it.title, section: kindName }),
      h(Text, { style: { fontSize: 18, fontFamily: "Helvetica-Bold", lineHeight: 1.2 } }, pdfText(it.title)),
      it.summary ? h(Text, { style: { color: C.muted, marginTop: 4 } }, pdfText(it.summary)) : null,
      x.source ? h(Text, { style: { fontSize: 8.5, color: C.muted, marginTop: 4 } }, `Source: ${pdfText(x.source.name)}${x.source.url ? ` - ${x.source.url}` : ""}`) : null,
      ...sections,
      h(Footer, { label: `Founders English School · ${it.title}` }),
    ),
    key,
  );
}
