import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { rateSentence } from "@/lib/sentence-rater";
import { aiEnabled, aiJson } from "@/lib/ai";
import { freeVocabUnitIds, isVip } from "@/lib/tier";
import { award } from "@/lib/points";
import { getSettings } from "@/lib/settings";
import { completePlanActivity } from "@/lib/plan";
import { notify } from "@/lib/audit";

const INTERVAL_DAYS = [0, 1, 2, 4, 7, 14];

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review"), wordId: z.string(), result: z.enum(["know", "again"]) }),
  z.object({ action: z.literal("context"), wordId: z.string(), correct: z.boolean() }),
  z.object({ action: z.literal("sentence"), wordId: z.string(), sentence: z.string().min(1).max(400) }),
  z.object({ action: z.literal("session"), unitId: z.string(), taskId: z.string().optional() }),
]);

export async function POST(req: Request) {
  const u = await apiUser(["student"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const b = parsed.data;
  const db = await getDb();

  if (b.action === "session") {
    await completePlanActivity(u.id, "vocab", b.unitId);
    return NextResponse.json({ ok: true });
  }

  const [word] = await db.select().from(schema.vocabWords).where(eq(schema.vocabWords.id, b.wordId));
  if (!word) return NextResponse.json({ error: "Word not found" }, { status: 404 });
  if (!isVip(u) && !(await freeVocabUnitIds()).has(word.unitId)) return NextResponse.json({ error: "This topic is part of VIP." }, { status: 403 });

  if (b.action === "sentence") {
    let r: { band: number; feedback: string[] } = rateSentence(b.sentence, word.word, word.collocations);
    let source: "heuristic" | "ai" = "heuristic";
    // AI only for sentences that actually use the word, and at most 20 per student per day (cost cap)
    if (aiEnabled() && r.band > 4.5) {
      const [{ n }] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(schema.vocabSentences)
        .where(and(eq(schema.vocabSentences.studentId, u.id), eq(schema.vocabSentences.source, "ai"), gte(schema.vocabSentences.createdAt, new Date(Date.now() - 864e5))));
      if (Number(n) < 20) {
        try {
          const ai = await aiJson({
            task: "sentence",
            system: "IELTS examiner. Rate how well one sentence uses the target word (meaning, collocation, grammar, register). Half band 4–9. Max 2 short tips.",
            content: `Word: ${word.word} (${word.pos})
Sentence: ${b.sentence.trim()}`,
            schema: z.object({ band: z.number(), tips: z.array(z.string()) }),
          });
          r = { band: Math.min(9, Math.max(4, Math.round(ai.band * 2) / 2)), feedback: ai.tips.slice(0, 2) };
          source = "ai";
        } catch {
          // keep the rule-based rating
        }
      }
    }
    const [row] = await db
      .insert(schema.vocabSentences)
      .values({ id: newId("vs"), studentId: u.id, wordId: word.id, sentence: b.sentence.trim(), band: r.band, feedback: r.feedback, source })
      .returning();
    return NextResponse.json({ band: row.band, feedback: r.feedback, id: row.id });
  }

  const [cur] = await db
    .select()
    .from(schema.vocabProgress)
    .where(and(eq(schema.vocabProgress.studentId, u.id), eq(schema.vocabProgress.wordId, word.id)));
  const good = b.action === "review" ? b.result === "know" : b.correct;
  const box = good ? Math.min(5, (cur?.box ?? 0) + 1) : 0;
  const next = new Date(Date.now() + INTERVAL_DAYS[box] * 86400000);
  await db
    .insert(schema.vocabProgress)
    .values({
      studentId: u.id,
      wordId: word.id,
      box,
      correct: good ? 1 : 0,
      wrong: good ? 0 : 1,
      contextCorrect: b.action === "context" && good ? 1 : 0,
      nextDueAt: next,
    })
    .onConflictDoUpdate({
      target: [schema.vocabProgress.studentId, schema.vocabProgress.wordId],
      set: {
        box,
        correct: good ? sql`${schema.vocabProgress.correct} + 1` : schema.vocabProgress.correct,
        wrong: good ? schema.vocabProgress.wrong : sql`${schema.vocabProgress.wrong} + 1`,
        contextCorrect: b.action === "context" && good ? sql`${schema.vocabProgress.contextCorrect} + 1` : schema.vocabProgress.contextCorrect,
        lastSeenAt: new Date(),
        nextDueAt: next,
      },
    });

  // unit mastered = every word reached box 3+
  const unitWords = await db.select({ id: schema.vocabWords.id }).from(schema.vocabWords).where(eq(schema.vocabWords.unitId, word.unitId));
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.vocabProgress)
    .where(and(eq(schema.vocabProgress.studentId, u.id), inArray(schema.vocabProgress.wordId, unitWords.map((w) => w.id)), gte(schema.vocabProgress.box, 3)));
  let mastered = false;
  if (Number(n) >= unitWords.length) {
    const s = await getSettings(db);
    mastered = await award(u.id, s.points.vocabUnitMastered, "vocab_unit", word.unitId);
    if (mastered) await notify(u.id, { kind: "achievement", title: "Vocabulary unit mastered!", body: `+${s.points.vocabUnitMastered} IELTSPoints`, link: "/student/vocabulary" });
  }
  return NextResponse.json({ box, mastered });
}
