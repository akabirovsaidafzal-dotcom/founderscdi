import { Document, Page, Text, View } from "@react-pdf/renderer";
import type { AttemptResult, Part, QuestionGroup, TestContent } from "../tests/types";
import { CATEGORY_LABEL } from "../tests/engine";
import type { EvLayer, ReviewItem } from "../review";
import { C, Cover, Footer, Header, pdfText, s } from "./common";

/*
 * Test PDFs.
 *  - "clean": a practice paper laid out like an exam booklet (passage, then question blocks with
 *    numbered boxes and answer lines), plus an answer key on the last page.
 *  - "analysis": the same paper with evidence marked in the passage and a result card under every question.
 */

type Props = {
  mode: "clean" | "analysis";
  content: TestContent;
  title: string;
  scopeName: string;
  student: { name: string; id: string };
  band: number | null;
  raw: number | null;
  max: number | null;
  date: string;
  answers: Record<string, unknown>;
  result: AttemptResult | null;
  review: Record<string, ReviewItem>;
  layers: Record<string, EvLayer[]>;
  explain: { lines: { tone: string; text: string }[]; next: string } | null;
  writing?: { task: number; band: number | null; source: string | null; criteria: Record<string, number> | null; feedback: string | null }[];
};

const paras = (t: string) => t.split(/\n\s*\n|\n/).filter((x) => x.trim());
const strip = (t: string) => pdfText(t.replace(/\*\*/g, ""));
const BLANK = "_____________";

export function AttemptPdf(p: Props) {
  const analysis = p.mode === "analysis";
  const skillName = p.content.skill[0].toUpperCase() + p.content.skill.slice(1);
  const score = analysis ? (p.band !== null ? p.band.toFixed(1) : p.raw !== null && p.max ? `${p.raw}/${p.max}` : "Pending") : "Practice paper";
  return (
    <Document title={`${p.title} - ${analysis ? "Analysis report" : "Practice paper"}`} author="Founders English School" creator="Founders CDI">
      <Cover
        title={p.title}
        subtitle={`IELTS ${skillName} · ${p.scopeName}`}
        name={p.student.name}
        studentId={p.student.id}
        score={score}
        scoreLabel={analysis ? (p.band !== null ? "BAND" : "SCORE") : "DOCUMENT"}
        date={p.date}
      />

      {analysis && p.result && p.content.skill !== "writing" ? <Summary {...p} /> : null}

      {p.content.parts.map((part) => (
        <PartPages key={part.id} part={part} {...p} analysis={analysis} />
      ))}

      {!analysis && p.content.skill !== "writing" ? <AnswerKey {...p} /> : null}
    </Document>
  );
}

/* ───────── summary ───────── */

function Summary(p: Props) {
  const result = p.result!;
  return (
    <Page size="A4" style={s.page}>
      <Header title={p.title} section="Result summary" />
      <Text style={s.h1}>Result summary</Text>
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 18, marginTop: 4 }}>
        <Stat label={result.projected ? "Estimated band" : "Band"} value={p.band?.toFixed(1) ?? "-"} accent />
        <Stat label="Correct answers" value={`${p.raw ?? 0} / ${p.max ?? 0}`} />
        <Stat label="Left blank" value={String(result.items.filter((i) => !i.given?.trim()).length)} />
      </View>

      <SectionTitle>Accuracy by question type</SectionTitle>
      {Object.entries(result.byCategory).map(([k, v]) => {
        const pct = Math.round((v.correct / Math.max(1, v.total)) * 100);
        const tone = pct >= 80 ? C.green : pct >= 60 ? C.amber : C.red;
        return (
          <View key={k} style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
              <Text style={{ fontSize: 10 }}>{pdfText(CATEGORY_LABEL[k] ?? k)}</Text>
              <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", color: tone }}>
                {v.correct}/{v.total} · {pct}%
              </Text>
            </View>
            <View style={{ height: 6, backgroundColor: C.paper, borderRadius: 3 }}>
              <View style={{ height: 6, width: `${Math.max(2, pct)}%`, backgroundColor: tone, borderRadius: 3 }} />
            </View>
          </View>
        );
      })}

      {p.explain ? (
        <View style={{ marginTop: 14, padding: 12, backgroundColor: C.paper, borderRadius: 6 }}>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11, marginBottom: 6 }}>Why this score</Text>
          {p.explain.lines.map((l, i) => (
            <View key={i} style={{ flexDirection: "row", marginBottom: 3 }}>
              <Text style={{ width: 12, fontFamily: "Helvetica-Bold", color: l.tone === "good" ? C.green : l.tone === "bad" ? C.red : C.muted }}>
                {l.tone === "good" ? "+" : l.tone === "bad" ? "-" : "·"}
              </Text>
              <Text style={{ flex: 1 }}>{pdfText(l.text)}</Text>
            </View>
          ))}
          <Text style={{ marginTop: 6, fontFamily: "Helvetica-Bold" }}>Next step: {pdfText(p.explain.next)}</Text>
        </View>
      ) : null}

      <View style={{ marginTop: 16, flexDirection: "row", gap: 14 }}>
        <KeyItem color={C.greenBg} border={C.green} text="Where a correct answer is in the passage" />
        <KeyItem color={C.redBg} border={C.red} text="Where the answer to a missed question is" />
      </View>
      <Text style={[s.small, { marginTop: 10 }]}>Bands for single parts are projected estimates, not official IELTS results.</Text>
      <Footer label={`${p.title} · ${p.student.name}`} />
    </Page>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1, borderWidth: 1, borderColor: accent ? C.red : C.line, borderRadius: 8, padding: 12, backgroundColor: accent ? "#FFF6F5" : "#FFFFFF" }}>
      <Text style={{ fontSize: 8, color: C.muted, letterSpacing: 1 }}>{label.toUpperCase()}</Text>
      <Text style={{ fontSize: 22, fontFamily: "Helvetica-Bold", marginTop: 3, color: accent ? C.red : C.ink }}>{value}</Text>
    </View>
  );
}

function KeyItem({ color, border, text }: { color: string; border: string; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
      <View style={{ width: 22, height: 10, backgroundColor: color, borderBottomWidth: 1.5, borderColor: border, marginRight: 6 }} />
      <Text style={{ fontSize: 8.5, color: C.muted, flex: 1 }}>{text}</Text>
    </View>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold", letterSpacing: 1.4, color: C.red, marginBottom: 8 }}>{typeof children === "string" ? children.toUpperCase() : children}</Text>;
}

/* ───────── parts ───────── */

function PartPages({ part, analysis, ...p }: Props & { part: Part; analysis: boolean }) {
  const label = `${p.title} · ${p.student.name}`;
  const section = p.content.skill === "reading" ? `Passage ${part.number}` : p.content.skill === "writing" ? `Task ${part.task?.number ?? part.number}` : `Part ${part.number}`;
  if (part.task) {
    const essay = String(p.answers[`task${part.task.number}`] ?? "");
    const w = p.writing?.find((x) => x.task === part.task!.number);
    const words = essay.trim().split(/\s+/).filter(Boolean).length;
    return (
      <Page size="A4" style={s.page}>
        <Header title={p.title} section={section} />
        <Text style={s.h1}>Writing Task {part.task.number}</Text>
        <View style={{ borderLeftWidth: 3, borderColor: C.red, paddingLeft: 10, marginBottom: 12 }}>
          <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 4 }}>{strip(part.task.prompt)}</Text>
          <Text style={{ fontSize: 9.5, color: C.muted }}>{strip(part.task.instruction)}</Text>
        </View>
        {analysis ? (
          <>
            <SectionTitle>{`Your answer · ${words} words`}</SectionTitle>
            {paras(essay).map((t, i) => (
              <Text key={i} style={{ marginBottom: 7, fontFamily: "Times-Roman", fontSize: 11.5, lineHeight: 1.55 }}>
                {pdfText(t)}
              </Text>
            ))}
            {w?.criteria ? (
              <View style={{ marginTop: 10, padding: 12, borderRadius: 6, backgroundColor: C.paper }} wrap={false}>
                <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11 }}>
                  Band {w.band?.toFixed(1)} <Text style={{ fontFamily: "Helvetica", color: C.muted, fontSize: 9 }}>({w.source === "official" ? "official" : w.source === "teacher" ? "teacher-approved" : "AI estimate"})</Text>
                </Text>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                  {[
                    ["Task", w.criteria.ta],
                    ["Coherence", w.criteria.cc],
                    ["Vocabulary", w.criteria.lr],
                    ["Grammar", w.criteria.gra],
                  ].map(([k, v]) => (
                    <View key={String(k)} style={{ flex: 1, backgroundColor: "#FFFFFF", borderRadius: 5, padding: 7 }}>
                      <Text style={{ fontSize: 7.5, color: C.muted }}>{String(k).toUpperCase()}</Text>
                      <Text style={{ fontSize: 14, fontFamily: "Helvetica-Bold" }}>{String(v)}</Text>
                    </View>
                  ))}
                </View>
                {w.feedback ? <Text style={{ marginTop: 8 }}>{pdfText(w.feedback)}</Text> : null}
              </View>
            ) : (
              <Text style={[s.small, { marginTop: 8 }]}>Not assessed yet.</Text>
            )}
          </>
        ) : (
          <>
            <Text style={[s.small, { marginBottom: 4 }]}>Write at least {part.task.minWords ?? (part.task.number === 1 ? 150 : 250)} words.</Text>
            {Array.from({ length: 24 }).map((_, i) => (
              <View key={i} style={{ borderBottomWidth: 0.6, borderColor: "#D9D6D2", height: 25 }} />
            ))}
          </>
        )}
        <Footer label={label} />
      </Page>
    );
  }
  return (
    <Page size="A4" style={s.page}>
      <Header title={p.title} section={section} />
      <Text style={{ fontSize: 8.5, fontFamily: "Helvetica-Bold", letterSpacing: 1.6, color: C.red, marginBottom: 3 }}>{section.toUpperCase()}</Text>
      {part.passage ? (
        <>
          <Text style={{ fontSize: 17, fontFamily: "Helvetica-Bold", marginBottom: 10, lineHeight: 1.25 }}>{pdfText(part.passage.title)}</Text>
          {paras(part.passage.content).map((t, i) => (
            <Para key={i} text={t.trim()} layers={analysis ? p.layers[`${part.id}:p:${i}`] ?? [] : []} />
          ))}
        </>
      ) : null}
      {part.groups.map((g) => (
        <GroupBlock key={g.id} g={g} analysis={analysis} answers={p.answers} review={p.review} />
      ))}
      <Footer label={label} />
    </Page>
  );
}

function Para({ text, layers }: { text: string; layers: EvLayer[] }) {
  const base = { marginBottom: 8, textAlign: "justify" as const };
  if (!layers.length) return <Text style={base}>{pdfText(text)}</Text>;
  const evs = layers.filter((l) => l.className === "ev" || l.className === "ev-wrong");
  const cuts = new Set([0, text.length, ...evs.flatMap((l) => [l.start, Math.min(text.length, l.end)])]);
  const pts = [...cuts].sort((a, b) => a - b);
  return (
    <Text style={base}>
      {pts.slice(0, -1).map((a, i) => {
        const b = pts[i + 1];
        const l = evs.find((x) => x.start <= a && x.end >= b);
        const ok = l?.className === "ev";
        return (
          <Text key={i} style={l ? { backgroundColor: ok ? C.greenBg : C.redBg } : {}}>
            {l && a === l.start ? <Text style={{ fontSize: 7, fontFamily: "Helvetica-Bold", color: ok ? C.green : C.red }}>{`[${l.label ?? ""}] `}</Text> : null}
            {pdfText(text.slice(a, b))}
          </Text>
        );
      })}
    </Text>
  );
}

function NumBox({ n }: { n: string }) {
  return (
    <View style={{ minWidth: 20, height: 16, paddingHorizontal: 3, borderWidth: 1, borderColor: C.ink, borderRadius: 2, alignItems: "center", justifyContent: "center", marginRight: 7 }}>
      <Text style={{ fontSize: 8.5, fontFamily: "Helvetica-Bold", lineHeight: 1 }}>{n}</Text>
    </View>
  );
}

function GroupBlock({ g, analysis, answers, review }: { g: QuestionGroup; analysis: boolean; answers: Record<string, unknown>; review: Record<string, ReviewItem> }) {
  const nums = g.questions.flatMap((q) => q.numbers ?? [q.number]);
  const choiceRow = g.render === "TFNG" ? ["TRUE", "FALSE", "NOT GIVEN"] : g.render === "YNNG" ? ["YES", "NO", "NOT GIVEN"] : null;
  return (
    <View style={{ marginTop: 16 }}>
      <View style={{ backgroundColor: C.paper, borderRadius: 5, paddingVertical: 7, paddingHorizontal: 10, marginBottom: 10 }} wrap={false}>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11.5 }}>
          Questions {Math.min(...nums)}
          {nums.length > 1 ? `-${Math.max(...nums)}` : ""}
        </Text>
        {g.instruction ? <Text style={{ fontSize: 9.5, color: "#3A3B40", marginTop: 2 }}>{strip(g.instruction).replace(/\n\s*\n+/g, "\n").trim()}</Text> : null}
        {choiceRow && !/NOT GIVEN/i.test(g.instruction ?? "") ? <Text style={{ fontSize: 9, color: C.muted, marginTop: 3 }}>{`${choiceRow[0]} / ${choiceRow[1]} / ${choiceRow[2]}`}</Text> : null}
      </View>
      {g.title ? <Text style={{ fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 6 }}>{pdfText(g.title)}</Text> : null}
      {g.options?.length ? (
        <View style={{ borderWidth: 1, borderColor: C.line, padding: 9, marginBottom: 10, borderRadius: 5 }} wrap={false}>
          {g.optionsLabel ? <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 4 }}>{pdfText(g.optionsLabel)}</Text> : null}
          {g.options.map((o) => (
            <View key={o.id} style={{ flexDirection: "row", marginBottom: 2 }}>
              <Text style={{ width: 18, fontFamily: "Helvetica-Bold" }}>{o.id}</Text>
              <Text style={{ flex: 1 }}>{pdfText(o.text)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {g.table ? (
        <View style={{ marginBottom: 10, borderWidth: 0.8, borderColor: "#BDBAB5" }} wrap={false}>
          {[g.table.headers, ...g.table.rows].map((row, ri) => (
            <View key={ri} style={{ flexDirection: "row", borderTopWidth: ri ? 0.8 : 0, borderColor: "#BDBAB5", backgroundColor: ri === 0 ? C.paper : "#FFFFFF" }}>
              {row.map((c, ci) => (
                <Text key={ci} style={{ flex: 1, padding: 4, fontSize: 9, borderLeftWidth: ci ? 0.8 : 0, borderColor: "#BDBAB5", fontFamily: ri === 0 ? "Helvetica-Bold" : "Helvetica" }}>
                  {strip(c).replace(/\[BLANK\]/g, BLANK)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      ) : null}
      {g.flowchart
        ? g.flowchart.steps.map((st, i) => (
            <View key={i} style={{ alignItems: "center" }} wrap={false}>
              <Text style={{ textAlign: "center", borderWidth: 0.8, borderColor: "#BDBAB5", borderRadius: 4, padding: 5, width: "80%", fontSize: 9.5 }}>
                {strip(st.text).replace(/\[BLANK\]/g, BLANK)}
              </Text>
              {i < g.flowchart!.steps.length - 1 ? <Text style={{ color: C.muted, fontSize: 9 }}>v</Text> : null}
            </View>
          ))
        : null}
      {g.questions.map((q) => {
        const r = review[q.id];
        const given = answers[q.id];
        const givenText = Array.isArray(given) ? given.join(", ") : String(given ?? "");
        const n = (q.numbers ?? [q.number]).join("-");
        const stem = strip(q.text).replace(/\[BLANK\]/g, BLANK);
        const inline = !!(g.table || g.flowchart);
        return (
          <View key={q.id} style={{ marginBottom: analysis ? 9 : 7 }} wrap={false}>
            <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
              <NumBox n={n} />
              <View style={{ flex: 1 }}>
                {inline ? <Text style={{ color: C.muted, fontSize: 9.5 }}>(gap {n} above)</Text> : <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10.5 }}>{stem}</Text>}
                {(q.options ?? []).map((o) => (
                  <View key={o.id} style={{ flexDirection: "row", marginTop: 2 }}>
                    <Text style={{ width: 16, fontFamily: "Helvetica-Bold" }}>{o.id}</Text>
                    <Text style={{ flex: 1 }}>{pdfText(o.text)}</Text>
                  </View>
                ))}
                {!analysis ? <Text style={{ marginTop: 3, color: "#9A9894", fontSize: 9 }}>Answer: ________________________</Text> : null}
              </View>
            </View>
            {analysis && r ? <ResultCard r={r} given={givenText} /> : null}
          </View>
        );
      })}
    </View>
  );
}

function ResultCard({ r, given }: { r: ReviewItem; given: string }) {
  const tone = r.isCorrect ? C.green : C.red;
  return (
    <View style={{ marginLeft: 27, marginTop: 4, borderLeftWidth: 3, borderColor: tone, backgroundColor: r.isCorrect ? "#F2FAF6" : "#FEF5F4", borderRadius: 3, paddingVertical: 5, paddingHorizontal: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold", color: tone, letterSpacing: 0.8, width: 70 }}>{r.isCorrect ? "CORRECT" : given ? "INCORRECT" : "NO ANSWER"}</Text>
        <Text style={{ fontSize: 9.5, flex: 1 }}>
          <Text style={{ color: C.muted }}>Your answer: </Text>
          <Text style={{ fontFamily: "Helvetica-Bold" }}>{pdfText(given) || "-"}</Text>
          {r.isCorrect ? null : (
            <>
              <Text style={{ color: C.muted }}>{"     Correct: "}</Text>
              <Text style={{ fontFamily: "Helvetica-Bold", color: C.green }}>{pdfText(r.correct)}</Text>
            </>
          )}
        </Text>
      </View>
      {r.keywords?.length ? <Text style={{ fontSize: 8.5, color: C.muted, marginTop: 2 }}>Key words: {pdfText(r.keywords.join(" · "))}</Text> : null}
      {!r.isCorrect && r.explanation ? <Text style={{ fontSize: 9, marginTop: 2, color: "#3A3B40" }}>{strip(r.explanation)}</Text> : null}
    </View>
  );
}

/* ───────── answer key (practice papers) ───────── */

function AnswerKey(p: Props) {
  const rows = p.content.parts.flatMap((part) =>
    part.groups.flatMap((g) => g.questions.map((q) => ({ n: (q.numbers ?? [q.number]).join("-"), a: Array.isArray(q.answer) ? q.answer.join(", ") : [String(q.answer ?? ""), ...(q.alternatives ?? [])].join(" / ") }))),
  );
  if (!rows.length) return null;
  const half = Math.ceil(rows.length / 2);
  const cols = [rows.slice(0, half), rows.slice(half)];
  return (
    <Page size="A4" style={s.page}>
      <Header title={p.title} section="Answer key" />
      <Text style={s.h1}>Answer key</Text>
      <Text style={[s.small, { marginBottom: 12 }]}>Check your answers only after you finish the whole paper. Alternative answers are separated by a slash.</Text>
      <View style={{ flexDirection: "row", gap: 20 }}>
        {cols.map((c, ci) => (
          <View key={ci} style={{ flex: 1 }}>
            {c.map((r) => (
              <View key={r.n} style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 0.6, borderColor: C.line, paddingVertical: 4 }}>
                <NumBox n={r.n} />
                <Text style={{ flex: 1, fontFamily: "Helvetica-Bold", fontSize: 10 }}>{pdfText(r.a)}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
      <Footer label={`${p.title} · answer key`} />
    </Page>
  );
}
