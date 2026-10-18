import { Document, Page, Text, View } from "@react-pdf/renderer";
import type { AttemptResult, Part, QuestionGroup, TestContent } from "../tests/types";
import { CATEGORY_LABEL } from "../tests/engine";
import type { EvLayer, ReviewItem } from "../review";
import { C, Cover, Footer, pdfText, s } from "./common";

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

export function AttemptPdf(p: Props) {
  const analysis = p.mode === "analysis";
  const skillName = p.content.skill[0].toUpperCase() + p.content.skill.slice(1);
  const score = analysis ? (p.band !== null ? p.band.toFixed(1) : p.raw !== null && p.max ? `${p.raw}/${p.max}` : "Pending") : "Clean";
  return (
    <Document title={`${p.title} - ${p.student.name}`} author="Founders English School" creator="Founders CDI">
      <Cover title={`${p.title}`} subtitle={`IELTS ${skillName} · ${p.scopeName}`} name={p.student.name} studentId={p.student.id} score={score} date={p.date} />

      {analysis && p.result && p.content.skill !== "writing" ? (
        <Page size="A4" style={s.page}>
          <Text style={s.h1}>Result summary</Text>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 14 }}>
            <Box label={p.result.projected ? "Estimated band" : "Band"} value={p.band?.toFixed(1) ?? "-"} />
            <Box label="Correct" value={`${p.raw ?? 0} / ${p.max ?? 0}`} />
            <Box label="Blank" value={String(p.result.items.filter((i) => !i.given?.trim()).length)} />
          </View>
          <Text style={s.h2}>Accuracy by question type</Text>
          {Object.entries(p.result.byCategory).map(([k, v]) => {
            const pct = Math.round((v.correct / Math.max(1, v.total)) * 100);
            return (
              <View key={k} style={{ marginBottom: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text>{pdfText(CATEGORY_LABEL[k] ?? k)}</Text>
                  <Text style={{ fontFamily: "Helvetica-Bold", color: pct >= 80 ? C.green : pct >= 60 ? C.amber : C.red }}>
                    {v.correct}/{v.total} ({pct}%)
                  </Text>
                </View>
                <View style={{ height: 5, backgroundColor: C.paper, borderRadius: 3, marginTop: 2 }}>
                  <View style={{ height: 5, width: `${pct}%`, backgroundColor: pct >= 80 ? C.green : pct >= 60 ? C.amber : C.red, borderRadius: 3 }} />
                </View>
              </View>
            );
          })}
          {p.explain ? (
            <>
              <Text style={s.h2}>Why this score</Text>
              {p.explain.lines.map((l, i) => (
                <Text key={i} style={{ marginBottom: 3 }}>
                  {l.tone === "good" ? "+ " : l.tone === "bad" ? "- " : "• "}
                  {pdfText(l.text)}
                </Text>
              ))}
              <Text style={{ marginTop: 6, fontFamily: "Helvetica-Bold" }}>{pdfText(p.explain.next)}</Text>
            </>
          ) : null}
          <Text style={[s.small, { marginTop: 14 }]}>
            Key: in the passages, sentences highlighted green contain answers you got right; red marks the evidence for questions you missed. Bands from part tests are projected estimates, not official IELTS results.
          </Text>
          <Footer label={`${p.title} · ${p.student.name}`} />
        </Page>
      ) : null}

      {p.content.parts.map((part) => (
        <PartPages key={part.id} part={part} {...p} analysis={analysis} />
      ))}
    </Document>
  );
}

function Box({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 10 }}>
      <Text style={s.small}>{label}</Text>
      <Text style={{ fontSize: 20, fontFamily: "Helvetica-Bold", marginTop: 2 }}>{value}</Text>
    </View>
  );
}

function PartPages({ part, analysis, ...p }: Props & { part: Part; analysis: boolean }) {
  const label = `${p.title} · ${p.student.name}`;
  if (part.task) {
    const essay = String(p.answers[`task${part.task.number}`] ?? "");
    const w = p.writing?.find((x) => x.task === part.task!.number);
    return (
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>Writing Task {part.task.number}</Text>
        <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 6 }}>{strip(part.task.prompt)}</Text>
        <Text style={[s.small, { marginBottom: 10 }]}>{strip(part.task.instruction)}</Text>
        {analysis ? (
          <>
            <Text style={s.h2}>Answer ({essay.trim().split(/\s+/).filter(Boolean).length} words)</Text>
            {paras(essay).map((t, i) => (
              <Text key={i} style={{ marginBottom: 6, fontFamily: "Times-Roman", fontSize: 11.5 }}>
                {pdfText(t)}
              </Text>
            ))}
            {w?.criteria ? (
              <>
                <Text style={s.h2}>
                  Assessment: {w.band?.toFixed(1)} ({w.source === "official" ? "official" : w.source === "teacher" ? "teacher-approved" : "AI estimate"})
                </Text>
                <Text>
                  Task: {w.criteria.ta} · Coherence: {w.criteria.cc} · Lexical: {w.criteria.lr} · Grammar: {w.criteria.gra}
                </Text>
                {w.feedback ? <Text style={{ marginTop: 6 }}>{pdfText(w.feedback)}</Text> : null}
              </>
            ) : (
              <Text style={[s.small, { marginTop: 8 }]}>Not assessed yet.</Text>
            )}
          </>
        ) : (
          Array.from({ length: 22 }).map((_, i) => <View key={i} style={{ borderBottomWidth: 0.6, borderColor: C.line, height: 24 }} />)
        )}
        <Footer label={label} />
      </Page>
    );
  }
  return (
    <Page size="A4" style={s.page}>
      <Text style={[s.small, { letterSpacing: 1.5, marginBottom: 2 }]}>PART {part.number}</Text>
      {part.passage ? (
        <>
          <Text style={s.h1}>{pdfText(part.passage.title)}</Text>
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
  if (!layers.length) return <Text style={{ marginBottom: 6, textAlign: "justify" }}>{pdfText(text)}</Text>;
  const cuts = new Set([0, text.length, ...layers.flatMap((l) => [l.start, Math.min(text.length, l.end)])]);
  const pts = [...cuts].sort((a, b) => a - b);
  return (
    <Text style={{ marginBottom: 6, textAlign: "justify" }}>
      {pts.slice(0, -1).map((a, i) => {
        const b = pts[i + 1];
        const l = layers.find((x) => x.start <= a && x.end >= b);
        return (
          <Text key={i} style={l ? { backgroundColor: l.className === "ev" ? C.greenBg : C.redBg } : {}}>
            {pdfText(text.slice(a, b))}
            {l && b === l.end ? <Text style={{ fontSize: 7, color: l.className === "ev" ? C.green : C.red, fontFamily: "Helvetica-Bold" }}> [{l.title?.split(" ")[0]}]</Text> : null}
          </Text>
        );
      })}
    </Text>
  );
}

function GroupBlock({ g, analysis, answers, review }: { g: QuestionGroup; analysis: boolean; answers: Record<string, unknown>; review: Record<string, ReviewItem> }) {
  const nums = g.questions.flatMap((q) => q.numbers ?? [q.number]);
  return (
    <View style={{ marginTop: 12 }} wrap>
      <Text style={s.h2}>
        Questions {Math.min(...nums)}
        {nums.length > 1 ? `-${Math.max(...nums)}` : ""}
      </Text>
      <Text style={{ marginBottom: 6, color: C.muted }}>{strip(g.instruction)}</Text>
      {g.options?.length ? (
        <View style={{ borderWidth: 1, borderColor: C.line, padding: 8, marginBottom: 8, borderRadius: 4 }}>
          {g.optionsLabel ? <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 3 }}>{pdfText(g.optionsLabel)}</Text> : null}
          {g.options.map((o) => (
            <Text key={o.id}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{o.id} </Text>
              {pdfText(o.text)}
            </Text>
          ))}
        </View>
      ) : null}
      {g.table ? (
        <View style={{ marginBottom: 8 }}>
          {[g.table.headers, ...g.table.rows].map((row, ri) => (
            <View key={ri} style={{ flexDirection: "row", borderBottomWidth: 0.6, borderColor: C.line }}>
              {row.map((c, ci) => (
                <Text key={ci} style={{ flex: 1, padding: 3, fontSize: 9, fontFamily: ri === 0 ? "Helvetica-Bold" : "Helvetica" }}>
                  {strip(c).replace(/\[BLANK\]/g, "______")}
                </Text>
              ))}
            </View>
          ))}
        </View>
      ) : null}
      {g.flowchart ? g.flowchart.steps.map((st, i) => <Text key={i} style={{ textAlign: "center", marginBottom: 2 }}>{`${strip(st.text).replace(/\[BLANK\]/g, "______")}${i < g.flowchart!.steps.length - 1 ? "\n|" : ""}`}</Text>) : null}
      {g.questions.map((q) => {
        const r = review[q.id];
        const given = answers[q.id];
        const givenText = Array.isArray(given) ? given.join(", ") : String(given ?? "");
        const n = (q.numbers ?? [q.number]).join("-");
        const stem = strip(q.text).replace(/\[BLANK\]/g, "______");
        return (
          <View key={q.id} style={{ marginBottom: 6 }} wrap={false}>
            <Text>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{n}. </Text>
              {g.table || g.flowchart ? "" : stem}
            </Text>
            {g.render === "TFNG" || g.render === "YNNG" ? (
              <Text style={{ color: C.muted, marginLeft: 14 }}>{g.render === "TFNG" ? "TRUE   FALSE   NOT GIVEN" : "YES   NO   NOT GIVEN"}</Text>
            ) : null}
            {(q.options ?? []).map((o) => (
              <Text key={o.id} style={{ marginLeft: 14 }}>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>{o.id} </Text>
                {pdfText(o.text)}
              </Text>
            ))}
            {analysis && r ? (
              <View style={{ marginLeft: 14, marginTop: 2, padding: 5, borderRadius: 3, backgroundColor: r.isCorrect ? C.greenBg : C.redBg }}>
                <Text style={{ fontSize: 9.5 }}>
                  <Text style={{ fontFamily: "Helvetica-Bold", color: r.isCorrect ? C.green : C.red }}>{r.isCorrect ? "CORRECT" : givenText ? "WRONG" : "NO ANSWER"}</Text>
                  {"   "}Your answer: {pdfText(givenText) || "-"}
                  {r.isCorrect ? "" : `   Correct: ${pdfText(r.correct)}`}
                </Text>
                {r.keywords?.length ? <Text style={{ fontSize: 8.5, color: C.muted }}>Key words: {pdfText(r.keywords.join(", "))}</Text> : null}
                {!r.isCorrect && r.explanation ? <Text style={{ fontSize: 8.5, marginTop: 1 }}>{pdfText(r.explanation)}</Text> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
