import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { applyScope } from "./tests/engine";
import type { TestContent } from "./tests/types";
import { notify } from "./audit";

/*
 * Writing assessment pipeline.
 *
 * Three sources are stored SEPARATELY in writing_assessments and never overwrite each other:
 *   ai       – machine estimate (always labelled "estimate, not an official IELTS result")
 *   teacher  – teacher-approved grade (may override the AI)
 *   official – a real IELTS result entered by staff
 *
 * AI hook: set WRITING_AI_ENDPOINT (+ optional WRITING_AI_KEY) to any HTTPS service that accepts
 *   POST { taskNumber, prompt, essay, minWords }
 * and returns
 *   { ta, cc, lr, gra, feedback, comments?: [{quote, comment}], targets?: string[] }
 * Until it is configured, submissions wait in the teacher review queue.
 * Keys live only in server env vars — never in client code.
 */

export type Criteria = { ta: number; cc: number; lr: number; gra: number };

export const CRITERIA_LABEL = (task: number) => ({
  ta: task === 1 ? "Task Achievement" : "Task Response",
  cc: "Coherence & Cohesion",
  lr: "Lexical Resource",
  gra: "Grammatical Range & Accuracy",
});

/** Task band = mean of the four criteria, rounded down to the nearest half band (IELTS convention). */
export function taskBand(c: Criteria) {
  const avg = (c.ta + c.cc + c.lr + c.gra) / 4;
  return Math.floor(avg * 2) / 2;
}

/** Writing band: Task 2 counts double. Rounded to the nearest half band. */
export function writingBand(t1: number | null, t2: number | null) {
  if (t1 === null && t2 === null) return null;
  if (t1 === null) return t2;
  if (t2 === null) return t1;
  return Math.round(((t1 + 2 * t2) / 3) * 2) / 2;
}

export const aiConfigured = () => Boolean(process.env.WRITING_AI_ENDPOINT);

export async function requestWritingAssessment(attemptId: string) {
  if (!aiConfigured()) return { queued: false as const };
  const db = await getDb();
  const [a] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, attemptId));
  if (!a) return { queued: false as const };
  const [v] = await db.select().from(schema.testVersions).where(eq(schema.testVersions.id, a.versionId));
  const content = applyScope(v.content as TestContent, a.scope);
  for (const p of content.parts) {
    if (!p.task) continue;
    const essay = String((a.answers as Record<string, unknown>)[`task${p.task.number}`] ?? "");
    if (essay.trim().split(/\s+/).length < 20) continue;
    try {
      const res = await fetch(process.env.WRITING_AI_ENDPOINT!, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(process.env.WRITING_AI_KEY ? { authorization: `Bearer ${process.env.WRITING_AI_KEY}` } : {}),
        },
        body: JSON.stringify({ taskNumber: p.task.number, prompt: p.task.prompt, essay, minWords: p.task.minWords }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`AI endpoint returned ${res.status}`);
      const r = (await res.json()) as Criteria & { feedback?: string; comments?: { quote: string; comment: string }[]; targets?: string[] };
      const criteria = { ta: +r.ta, cc: +r.cc, lr: +r.lr, gra: +r.gra };
      await db.insert(schema.writingAssessments).values({
        id: newId("wa"),
        attemptId,
        studentId: a.studentId,
        taskNumber: p.task.number,
        source: "ai",
        criteria,
        band: taskBand(criteria),
        feedback: r.feedback ?? null,
        comments: r.comments ?? [],
        targets: r.targets ?? [],
      });
    } catch (e) {
      console.error("AI writing assessment failed", e);
    }
  }
  await notify(a.studentId, {
    kind: "writing",
    title: "Your writing has an AI estimate",
    body: "Your teacher will review it — the AI score is an estimate, not an official IELTS result.",
    link: `/student/history/${attemptId}`,
    dedupeKey: `ai:${attemptId}`,
  });
  return { queued: true as const };
}

/** The assessment shown to the student: teacher beats AI; official beats both. */
export async function assessmentsFor(attemptId: string) {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.writingAssessments)
    .where(eq(schema.writingAssessments.attemptId, attemptId))
    .orderBy(desc(schema.writingAssessments.createdAt));
  const pick = (task: number) => {
    const forTask = rows.filter((r) => r.taskNumber === task);
    return {
      official: forTask.find((r) => r.source === "official") ?? null,
      teacher: forTask.find((r) => r.source === "teacher") ?? null,
      ai: forTask.find((r) => r.source === "ai") ?? null,
    };
  };
  return { rows, pick };
}

export async function latestTeacherAssessment(attemptId: string, task: number) {
  const db = await getDb();
  const [r] = await db
    .select()
    .from(schema.writingAssessments)
    .where(
      and(
        eq(schema.writingAssessments.attemptId, attemptId),
        eq(schema.writingAssessments.taskNumber, task),
        eq(schema.writingAssessments.source, "teacher"),
      ),
    )
    .orderBy(desc(schema.writingAssessments.createdAt))
    .limit(1);
  return r ?? null;
}
