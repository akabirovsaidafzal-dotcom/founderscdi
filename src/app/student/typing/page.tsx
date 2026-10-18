import { asc, desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { TypingPractice } from "@/components/typing";
import { findC1Verbs } from "../../../../content/c1-verbs";

export const metadata = { title: "Typing practice" };

export default async function TypingPage({ searchParams }: { searchParams: Promise<{ band?: string; text?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  const db = await getDb();
  const texts = await db.select().from(schema.typingTexts).where(eq(schema.typingTexts.status, "published")).orderBy(asc(schema.typingTexts.band), asc(schema.typingTexts.sort));
  const results = await db.select().from(schema.typingResults).where(eq(schema.typingResults.studentId, u.id)).orderBy(desc(schema.typingResults.createdAt)).limit(30);
  const band = [6, 7, 8, 9].includes(Number(sp.band)) ? Number(sp.band) : 7;
  return (
    <div>
      <PageHeader
        eyebrow="Skills"
        title="Typing practice"
        subtitle="Type over a model IELTS essay at your target band. Faster, more accurate typing gives you more thinking time on the computer-delivered test — and you absorb Band-level phrasing as you go."
      />
      <TypingPractice
        texts={texts.map((t) => ({ id: t.id, band: t.band, title: t.title, prompt: t.prompt, body: t.body, taskType: t.taskType, verbs: findC1Verbs(t.body) }))}
        initialBand={band}
        initialText={sp.text ?? null}
        history={results.map((r) => ({ id: r.id, textId: r.textId, wpm: r.wpm, accuracy: r.accuracy, at: r.createdAt.toISOString(), completed: r.completed }))}
      />
    </div>
  );
}
