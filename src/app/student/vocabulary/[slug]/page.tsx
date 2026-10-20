import Link from "next/link";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ChevronLeft, Download } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { PageHeader, buttonClass } from "@/components/ui";
import { VocabStudio } from "@/components/vocab/studio";
import { freeVocabUnitIds, isVip } from "@/lib/tier";
import { VipLockCard } from "@/components/vip";

export default async function UnitPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mode?: string; task?: string }> }) {
  const u = await requireUser(["student"]);
  const { slug } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const [unit] = await db.select().from(schema.vocabUnits).where(eq(schema.vocabUnits.slug, slug));
  if (!unit) notFound();
  if (!isVip(u) && !(await freeVocabUnitIds()).has(unit.id)) return <VipLockCard title="This topic is part of VIP" />;
  const words = await db.select().from(schema.vocabWords).where(eq(schema.vocabWords.unitId, unit.id)).orderBy(asc(schema.vocabWords.sort));
  const ids = words.map((w) => w.id);
  const prog = ids.length ? await db.select().from(schema.vocabProgress).where(and(eq(schema.vocabProgress.studentId, u.id), inArray(schema.vocabProgress.wordId, ids))) : [];
  const sentences = ids.length
    ? await db
        .select()
        .from(schema.vocabSentences)
        .where(and(eq(schema.vocabSentences.studentId, u.id), inArray(schema.vocabSentences.wordId, ids)))
        .orderBy(desc(schema.vocabSentences.createdAt))
    : [];
  const units = await db.select({ slug: schema.vocabUnits.slug, title: schema.vocabUnits.title }).from(schema.vocabUnits).orderBy(asc(schema.vocabUnits.sort));
  const i = units.findIndex((x) => x.slug === slug);
  const mode = ["flashcards", "list", "context", "sentences"].includes(sp.mode ?? "") ? sp.mode! : "flashcards";

  return (
    <div>
      <Link href="/student/vocabulary" className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
        <ChevronLeft size={15} /> All units
      </Link>
      <PageHeader
        eyebrow={`Unit ${i + 1} of ${units.length}`}
        title={unit.title}
        subtitle={unit.description}
        action={
          <a href={`/api/vocab/pdf?unit=${unit.slug}`} className={buttonClass("outline", "md")}>
            <Download size={16} /> Unit PDF
          </a>
        }
      />
      <VocabStudio
        unitId={unit.id}
        initialMode={mode as "flashcards"}
        taskId={sp.task ?? null}
        words={words.map((w) => ({ id: w.id, word: w.word, ipa: w.ipa, pos: w.pos, definition: w.definition, uz: w.uz, ru: w.ru, example: w.example, context: w.context, collocations: w.collocations, level: w.level }))}
        progress={Object.fromEntries(prog.map((p) => [p.wordId, { box: p.box, correct: p.correct, wrong: p.wrong }]))}
        sentences={sentences.map((s) => ({ id: s.id, wordId: s.wordId, sentence: s.sentence, band: s.band, feedback: s.feedback, createdAt: s.createdAt.toISOString() }))}
        next={units[i + 1] ?? null}
      />
    </div>
  );
}
