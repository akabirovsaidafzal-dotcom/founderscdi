import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { createElement as h } from "react";
import { apiUser, canSeeStudent } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { categoryStats, periodReport, skillTrends, type Period } from "@/lib/progress";
import { C, Cover, Footer, pdfText, s } from "@/lib/pdf/common";
import { fmtDay } from "@/lib/dates";

export const runtime = "nodejs";

/** Individual progress report (daily / weekly / monthly) as a branded PDF. */
export async function GET(req: Request, ctx: RouteContext<"/api/reports/student/[id]">) {
  const u = await apiUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const db = await getDb();
  const [st] = await db.select().from(schema.users).where(eq(schema.users.id, id));
  if (!st || !canSeeStudent(u, st)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const p = new URL(req.url).searchParams.get("period");
  const period: Period = p === "month" ? "month" : p === "day" ? "day" : "week";
  const [r, trends, cats] = await Promise.all([periodReport(id, period), skillTrends(id), categoryStats(id)]);
  const label = period === "day" ? "Daily report" : period === "week" ? "Weekly report" : "Monthly report";
  const range = `${fmtDay(r.from, { day: "numeric", month: "short" })} - ${fmtDay(r.to, { day: "numeric", month: "short", year: "numeric" })}`;
  const weak = cats.filter((c) => c.total >= 4).slice(0, 3);
  const strong = [...cats].filter((c) => c.total >= 4 && c.accuracy >= 0.8).slice(-3);

  const doc = h(
    Document,
    { title: `${label} - ${st.fullName}` },
    h(Cover, { title: label, subtitle: range, name: st.fullName, studentId: st.publicId, score: trends.map((t) => t.current?.toFixed(1) ?? "-").join(" / "), scoreLabel: "L / R / W", date: fmtDay(r.to, { day: "numeric", month: "short", year: "numeric" }) }),
    h(
      Page,
      { size: "A4", style: s.page },
      h(Text, { style: s.h1 }, `${label}: ${range}`),
      h(Text, { style: { color: C.muted, marginBottom: 10 } }, `Target band ${st.targetBand?.toFixed(1) ?? "-"}. Compared with the previous ${period}.`),
      h(
        View,
        { style: { flexDirection: "row", gap: 8, marginBottom: 12 } },
        ...[
          ["Tests done", String(r.testsDone)],
          ["Minutes in tests", String(r.minutes)],
          ["Plan tasks", `${r.tasksDone}/${r.tasksTotal}`],
          ["Points earned", String(r.pointsEarned)],
        ].map(([l, v]) =>
          h(View, { key: l, style: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 8 } }, h(Text, { style: s.small }, l), h(Text, { style: { fontSize: 16, fontFamily: "Helvetica-Bold" } }, v)),
        ),
      ),
      h(Text, { style: s.h2 }, "Bands this period"),
      ...r.skills.map((k) => {
        const d = k.current !== null && k.previous !== null ? k.current - k.previous : null;
        return h(
          Text,
          { key: k.skill, style: { marginBottom: 3 } },
          `${k.skill[0].toUpperCase()}${k.skill.slice(1)}: ${k.current?.toFixed(1) ?? "-"}${d !== null ? ` (${d >= 0 ? "+" : ""}${d.toFixed(1)} vs previous)` : ""} · ${k.count} test(s)`,
        );
      }),
      h(Text, { style: s.h2 }, "Long-term growth"),
      ...trends.map((t) =>
        h(
          Text,
          { key: t.skill, style: { marginBottom: 3 } },
          pdfText(`${t.skill[0].toUpperCase()}${t.skill.slice(1)}: ${t.growth ? `approximately ${t.growth.value >= 0 ? "+" : ""}${t.growth.value.toFixed(1)} (${t.growth.from.toFixed(1)} to ${t.growth.to.toFixed(1)})` : t.growthNote || "no data"}`),
        ),
      ),
      h(Text, { style: s.h2 }, "Question types to work on"),
      ...(weak.length ? weak.map((c) => h(Text, { key: c.category, style: { marginBottom: 3 } }, pdfText(`- ${c.label}: ${c.correct}/${c.total} correct (${Math.round(c.accuracy * 100)}%)`))) : [h(Text, { key: "none" }, "Not enough data yet.")]),
      strong.length ? h(Text, { style: s.h2 }, "Strengths") : null,
      ...strong.map((c) => h(Text, { key: `s${c.category}`, style: { marginBottom: 3 } }, pdfText(`+ ${c.label}: ${Math.round(c.accuracy * 100)}%`))),
      h(Text, { style: s.h2 }, "Recommended next steps"),
      h(
        Text,
        null,
        pdfText(
          r.testsDone === 0
            ? "No tests this period. Restart with one Reading passage and one Listening part this week."
            : weak[0]
              ? `Take the ${weak[0].label} focus drill twice, then one timed full test to confirm the improvement.`
              : "Keep the routine and add one full exam-condition test each week.",
        ),
      ),
      h(Text, { style: [s.small, { marginTop: 14 }] }, "Bands are practice estimates calculated from different tests (repeats excluded); they are not official IELTS results."),
      h(Footer, { label: `Founders English School · ${st.fullName}` }),
    ),
  );
  const buf = await renderToBuffer(doc as never);
  return new NextResponse(new Uint8Array(buf), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${label} - ${st.publicId}.pdf"` },
  });
}
