import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { applyScope } from "./tests/engine";
import type { TestContent } from "./tests/types";
import { notify } from "./audit";
import { z } from "zod";
import { aiEnabled, aiError, aiJson } from "./ai";
import { WRITING_GUIDE } from "./ai-knowledge";

/*
 * Writing assessment pipeline.
 *
 * Three sources are stored SEPARATELY in writing_assessments and never overwrite each other:
 *   ai       – machine estimate (always labelled "estimate, not an official IELTS result")
 *   teacher  – teacher-approved grade (may override the AI)
 *   official – a real IELTS result entered by staff
 *
 * AI: uses the platform AI (OPENAI_API_KEY; OPENAI_WRITING_MODEL for a dedicated essay model).
 * A custom service still works: WRITING_AI_ENDPOINT (+ WRITING_AI_KEY) receiving
 *   POST { taskNumber, prompt, essay, minWords } → { ta, cc, lr, gra, feedback, comments?, targets? }
 * With neither, submissions wait in the teacher review queue.
 * Keys live only in server env vars — never in client code.
 */

export type Criteria = { ta: number; cc: number; lr: number; gra: number };

export const CRITERIA_LABEL = (task: number) => ({
  ta: task === 1 ? "Task Achievement" : "Task Response",
  cc: "Coherence & Cohesion",
  lr: "Lexical Resource",
  gra: "Grammatical Range & Accuracy",
});

/**
 * Task band = the average of the four equally weighted criteria (ielts.org, "IELTS scoring in detail"),
 * rounded like every IELTS band: to the nearest half band, .25 up to .5 and .75 up to the next whole band.
 */
export function taskBand(c: Criteria) {
  const avg = (c.ta + c.cc + c.lr + c.gra) / 4;
  return Math.round(avg * 2) / 2;
}

/** Writing band: Task 2 counts double. Rounded to the nearest half band. */
export function writingBand(t1: number | null, t2: number | null) {
  if (t1 === null && t2 === null) return null;
  if (t1 === null) return t2;
  if (t2 === null) return t1;
  return Math.round(((t1 + 2 * t2) / 3) * 2) / 2;
}

export const aiConfigured = () => Boolean(process.env.WRITING_AI_ENDPOINT) || aiEnabled();

export type EssayComment = { quote: string; comment: string; suggestion?: string; criterion?: "ta" | "cc" | "lr" | "gra" };
export type EssayScore = Criteria & { feedback: string; comments: EssayComment[]; targets: string[] };

const half = z.number().min(0).max(9).describe("Half band, e.g. 6.5");
const hb = (n: number) => Math.min(9, Math.max(0, Math.round(n * 2) / 2));
const EssaySchema = z.object({
  ta: half,
  cc: half,
  lr: half,
  gra: half,
  feedback: z.string().describe("Max 90 words, plain English, addressed to the student."),
  comments: z
    .array(
      z.object({
        quote: z.string().describe("Words copied EXACTLY from the essay (a phrase or one sentence), so they can be highlighted."),
        criterion: z.enum(["ta", "cc", "lr", "gra"]).describe("The criterion this problem affects."),
        suggestion: z.string().describe("The same text rewritten correctly / better, ready to replace the quote."),
        comment: z.string().describe("Why, in max 20 plain words."),
      }),
    )
    .describe("4 to 8 of the most useful fixes, across the criteria, in essay order."),
  targets: z.array(z.string()).describe("Up to 3 short next-step goals."),
});

/** Scores one essay with the official IELTS descriptors. Compact prompt; one short JSON answer. */
export async function assessEssay(t: { taskNumber: number; prompt: string; essay: string; minWords: number }): Promise<EssayScore> {
  if (process.env.WRITING_AI_ENDPOINT) {
    const res = await fetch(process.env.WRITING_AI_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", ...(process.env.WRITING_AI_KEY ? { authorization: `Bearer ${process.env.WRITING_AI_KEY}` } : {}) },
      body: JSON.stringify(t),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`AI endpoint returned ${res.status}`);
    const r = (await res.json()) as Partial<EssayScore>;
    return { ta: +r.ta!, cc: +r.cc!, lr: +r.lr!, gra: +r.gra!, feedback: r.feedback ?? "", comments: r.comments ?? [], targets: r.targets ?? [] };
  }
  const words = t.essay.trim().split(/\s+/).length;
  const r = await aiJson({
    task: "writing",
    system: `${WRITING_GUIDE[t.taskNumber === 1 ? 1 : 2]}
Return: ta (Task ${t.taskNumber === 1 ? "Achievement" : "Response"}), cc, lr, gra as half bands; feedback ≤90 words to the student; 4–8 comments, each quoting the exact essay words, naming the criterion, giving a corrected rewrite of exactly that text and a short reason; up to 3 next-step targets.`,
    content: `Minimum: ${t.minWords} words.\nTask ${t.taskNumber} prompt:\n${t.prompt}\n\nEssay (${words} words):\n${t.essay}`,
    schema: EssaySchema,
  });
  return { ta: hb(r.ta), cc: hb(r.cc), lr: hb(r.lr), gra: hb(r.gra), feedback: r.feedback, comments: r.comments.filter((c) => c.quote.trim()).slice(0, 8), targets: r.targets.slice(0, 3) };
}

export async function requestWritingAssessment(attemptId: string): Promise<{ queued: boolean; error?: string }> {
  if (!aiConfigured()) return { queued: false as const };
  let error: string | undefined;
  let scored = 0;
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
      const r = await assessEssay({ taskNumber: p.task.number, prompt: p.task.prompt, essay, minWords: p.task.minWords });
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
      scored++;
    } catch (e) {
      console.error("AI writing assessment failed", e);
      error = aiError(e);
    }
  }
  if (!scored) return { queued: false, error: error ?? "Nothing to check — each task needs at least 20 words." };
  await notify(a.studentId, {
    kind: "writing",
    title: "Your writing has an AI estimate",
    body: "Your teacher will review it — the AI score is an estimate, not an official IELTS result.",
    link: `/student/history/${attemptId}`,
    dedupeKey: `ai:${attemptId}`,
  });
  return { queued: true, error };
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
