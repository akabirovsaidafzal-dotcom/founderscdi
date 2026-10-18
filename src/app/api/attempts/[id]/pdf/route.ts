import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { apiUser, canSeeStudent } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { loadAttempt } from "@/lib/attempts";
import { buildReview } from "@/lib/review";
import { explainResult } from "@/lib/progress";
import { scopeDuration, scopeLabel } from "@/lib/tests/engine";
import type { AttemptResult } from "@/lib/tests/types";
import { assessmentsFor } from "@/lib/writing";
import { fmtDate } from "@/lib/dates";
import { AttemptPdf } from "@/lib/pdf/attempt-pdf";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: RouteContext<"/api/attempts/[id]/pdf">) {
  const u = await apiUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const loaded = await loadAttempt(id);
  if (!loaded) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const db = await getDb();
  const [student] = await db.select().from(schema.users).where(eq(schema.users.id, loaded.attempt.studentId));
  if (!student || !canSeeStudent(u, student)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (loaded.attempt.status === "in_progress") return NextResponse.json({ error: "The test is still running." }, { status: 409 });

  const mode = new URL(req.url).searchParams.get("mode") === "clean" ? "clean" : "analysis";
  const { attempt, content, full, test } = loaded;
  const result = attempt.result as AttemptResult | null;
  const { review, layers } = buildReview(content, result);
  let writing;
  if (attempt.skill === "writing") {
    const a = await assessmentsFor(attempt.id);
    writing = [1, 2].map((t) => {
      const pk = a.pick(t);
      const x = pk.official ?? pk.teacher ?? pk.ai;
      return { task: t, band: x?.band ?? null, source: x?.source ?? null, criteria: x?.criteria ?? null, feedback: x?.feedback ?? null };
    });
  }
  const forfeited = attempt.status === "forfeited";
  const buf = await renderToBuffer(
    createElement(AttemptPdf, {
      mode,
      content,
      title: test.title,
      scopeName: scopeLabel(content, attempt.scope),
      student: { name: student.fullName, id: student.publicId },
      band: forfeited ? 0 : attempt.band,
      raw: forfeited ? 0 : attempt.rawScore,
      max: attempt.maxScore,
      date: fmtDate(attempt.submittedAt ?? attempt.startedAt),
      answers: attempt.answers,
      result,
      review,
      layers,
      writing,
      explain:
        result && attempt.skill !== "writing"
          ? explainResult({ skill: attempt.skill, band: attempt.band, target: student.targetBand, byCategory: result.byCategory, byPart: result.byPart, timeSpentSec: attempt.timeSpentSec, durationMin: scopeDuration(full, attempt.scope), blanks: result.items.filter((i) => !i.given?.trim()).length })
          : null,
    }) as never,
  );
  const name = `Founders - ${test.title} - ${mode === "clean" ? "Practice paper" : "Analysis report"} - ${student.publicId}.pdf`.replace(/[^\w .-]/g, "");
  return new NextResponse(new Uint8Array(buf), {
    headers: { "content-type": "application/pdf", "content-disposition": `${new URL(req.url).searchParams.get("inline") ? "inline" : "attachment"}; filename="${name}"`, "cache-control": "private, no-store" },
  });
}
