import { TopicCover } from "@/components/vocab/topic-cover";
import Link from "next/link";
import { and, asc, avg, count, eq, gte, sql } from "drizzle-orm";
import { Download } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { freeVocabUnitIds, isVip } from "@/lib/tier";
import { Locked } from "@/components/vip";
import { getDb, schema } from "@/lib/db";
import { Card, PageHeader, Ring, Stat, buttonClass } from "@/components/ui";

export const metadata = { title: "Vocabulary" };

export default async function VocabularyPage() {
  const u = await requireUser(["student"]);
  const db = await getDb();
  const units = await db.select().from(schema.vocabUnits).where(eq(schema.vocabUnits.status, "published")).orderBy(asc(schema.vocabUnits.sort));
  const free = isVip(u) ? null : await freeVocabUnitIds();
  const words = await db.select({ id: schema.vocabWords.id, unitId: schema.vocabWords.unitId }).from(schema.vocabWords);
  const prog = await db.select().from(schema.vocabProgress).where(eq(schema.vocabProgress.studentId, u.id));
  const [sent] = await db
    .select({ n: count(), avg: avg(schema.vocabSentences.band) })
    .from(schema.vocabSentences)
    .where(eq(schema.vocabSentences.studentId, u.id));
  const [due] = await db
    .select({ n: count() })
    .from(schema.vocabProgress)
    .where(and(eq(schema.vocabProgress.studentId, u.id), sql`${schema.vocabProgress.nextDueAt} <= now()`, gte(schema.vocabProgress.box, 0)));
  const byWord = new Map(prog.map((p) => [p.wordId, p]));
  const mastered = prog.filter((p) => p.box >= 3).length;
  const contextAcc = prog.reduce((a, p) => a + p.contextCorrect, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Skills"
        title="Vocabulary"
        subtitle="20 IELTS topics: flashcards, translations and words in context."
        action={
          <a href="/api/vocab/pdf" className={buttonClass("outline", "md")}>
            <Download size={16} /> All units (PDF)
          </a>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="p-4 sm:p-5">
          <Stat label="Words practised" value={prog.length} hint={`of ${words.length} in the course`} />
        </Card>
        <Card className="p-4 sm:p-5">
          <Stat label="Words mastered" value={mastered} hint="reached review level 3+" />
        </Card>
        <Card className="p-4 sm:p-5">
          <Stat label="Sentences written" value={Number(sent?.n ?? 0)} hint={sent?.avg ? `average estimate ${Number(sent.avg).toFixed(1)}` : "rate your own usage"} />
        </Card>
        <Card className="p-4 sm:p-5">
          <Stat label="Due for review" value={Number(due?.n ?? 0)} hint={`${contextAcc} context questions answered right`} />
        </Card>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {units.map((unit, i) => {
          const ws = words.filter((w) => w.unitId === unit.id);
          const m = ws.filter((w) => (byWord.get(w.id)?.box ?? 0) >= 3).length;
          const seen = ws.filter((w) => byWord.has(w.id)).length;
          return (
            <Locked key={unit.id} locked={!!free && !free.has(unit.id)}>
            <Link href={`/student/vocabulary/${unit.slug}`} className="group">
              <Card className="rise flex h-full flex-col overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-card" style={{ animationDelay: `${(i % 8) * 30}ms` }}>
                <TopicCover title={`${unit.title} ${unit.topic}`} icon={unit.icon} className="aspect-[16/7] shrink-0" />
                <div className="flex flex-1 items-center gap-3.5 p-4">
                  <Ring value={ws.length ? m / ws.length : 0} size={44} stroke={5} color={m === ws.length && ws.length ? "var(--green)" : "var(--red)"}>
                    <span className="tabular text-[11px] font-bold text-ink">{ws.length ? Math.round((m / ws.length) * 100) : 0}%</span>
                  </Ring>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Unit {i + 1}</div>
                    <div className="truncate font-display text-[16px] font-extrabold leading-tight">{unit.title}</div>
                    <div className="mt-0.5 text-[12.5px] text-muted">
                      {m}/{ws.length} mastered{seen && seen !== m ? ` · ${seen} seen` : ""}
                    </div>
                  </div>
                </div>
              </Card>
            </Link>
            </Locked>
          );
        })}
      </div>
    </div>
  );
}
