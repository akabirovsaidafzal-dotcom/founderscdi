import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { freeLibraryIds, isVip } from "@/lib/tier";
import { aiConfigured } from "@/lib/writing";
import { PageHeader } from "@/components/ui";
import { VipLockCard } from "@/components/vip";
import { EssayWriter } from "./writer";

export const metadata = { title: "Write Task 2" };

export default async function WritePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string }> }) {
  const u = await requireUser(["student"]);
  const { id } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const [it] = await db.select().from(schema.libraryItems).where(eq(schema.libraryItems.id, id));
  if (!it || it.status === "draft" || !it.extras?.writingTask) notFound();
  if (!isVip(u) && !(await freeLibraryIds()).has(it.id)) return <VipLockCard title="This is part of VIP" />;
  const past = await db
    .select()
    .from(schema.libraryEssays)
    .where(and(eq(schema.libraryEssays.studentId, u.id), eq(schema.libraryEssays.itemId, id)))
    .orderBy(desc(schema.libraryEssays.createdAt))
    .limit(10);
  const open = past.find((p) => p.id === sp.e) ?? past[0] ?? null;
  return (
    <div className="max-w-5xl">
      <Link href={`/student/library/${id}`} className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
        <ChevronLeft size={15} /> {it.title}
      </Link>
      <PageHeader eyebrow="Writing Task 2" title="Write your essay" subtitle="40 minutes · at least 250 words" />
      <EssayWriter
        itemId={id}
        prompt={it.extras.writingTask}
        ai={aiConfigured()}
        last={open ? { id: open.id, essay: open.essay, words: open.words, band: open.band, result: open.result, at: open.createdAt.toISOString() } : null}
        history={past.map((p) => ({ id: p.id, band: p.band, words: p.words, at: p.createdAt.toISOString() }))}
      />
    </div>
  );
}
