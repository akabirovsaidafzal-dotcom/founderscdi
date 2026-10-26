import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { freeLibraryIds, isVip } from "@/lib/tier";
import { VipLockCard } from "@/components/vip";
import { getDb, schema } from "@/lib/db";
import { isAudio, isVideoFile, tedSlug, youtubeId } from "@/lib/media";
import { StudyPack } from "./study-pack";
import { Badge, Card } from "@/components/ui";
import { MarkDone } from "./mark-done";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const db = await getDb();
  const [it] = await db.select({ title: schema.libraryItems.title }).from(schema.libraryItems).where(eq(schema.libraryItems.id, (await params).id));
  return { title: it?.title ?? "Library" };
}

export default async function LibraryItemPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(["student"]);
  const { id } = await params;
  const db = await getDb();
  const [it] = await db.select().from(schema.libraryItems).where(eq(schema.libraryItems.id, id));
  if (!it || (it.status === "draft" && u.role === "student")) notFound();
  if (!isVip(u) && !(await freeLibraryIds()).has(it.id)) return <VipLockCard title="This is part of VIP" />;
  const yt = it.url ? youtubeId(it.url) : null;
  const ted = it.url ? tedSlug(it.url) : null;
  const audioUrl = it.url && isAudio(it.url) ? it.url : null;
  const hasPack = Object.keys(it.extras ?? {}).length > 0;
  const [done] = await db.select().from(schema.libraryProgress).where(and(eq(schema.libraryProgress.itemId, id), eq(schema.libraryProgress.studentId, u.id)));
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/student/library" className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
        <ChevronLeft size={15} /> Library
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="capitalize">{it.kind}</Badge>
        {it.band ? <Badge tone="red">Band {it.band}</Badge> : null}
        {it.level ? <Badge>{it.level}</Badge> : null}
        {it.skills.filter((s) => s !== "speaking").map((s) => (
          <Badge key={s} tone="blue" className="capitalize">
            {s}
          </Badge>
        ))}
      </div>
      <h1 className="mt-3 font-display text-[32px] font-extrabold leading-tight">{it.title}</h1>
      {it.summary ? <p className="mt-2 text-[16px] text-muted">{it.summary}</p> : null}
      <div className="mt-6 space-y-6">
        {yt ? (
          <div className="aspect-video overflow-hidden rounded-2xl bg-black">
            <iframe src={`https://www.youtube-nocookie.com/embed/${yt}`} title={it.title} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen className="h-full w-full" />
          </div>
        ) : ted ? (
          <div className="aspect-video overflow-hidden rounded-2xl bg-black">
            <iframe src={`https://embed.ted.com/talks/${ted}`} title={it.title} allow="autoplay; fullscreen; encrypted-media" allowFullScreen className="h-full w-full" />
          </div>
        ) : it.url && isVideoFile(it.url) ? (
          <video src={it.url} controls className="w-full rounded-2xl bg-black" />
        ) : audioUrl && hasPack ? null : audioUrl ? (
          <Card className="p-4">
            <audio src={audioUrl} controls className="w-full" />
          </Card>
        ) : it.url && !hasPack ? (
          <a href={it.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-red">
            Open the original <ExternalLink size={15} />
          </a>
        ) : null}
        {it.body ? (
          <Card className="p-6 sm:p-8">
            <div className="whitespace-pre-line text-[16.5px] leading-[1.8]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
              {it.body}
            </div>
          </Card>
        ) : null}
        {hasPack ? <StudyPack id={it.id} extras={it.extras} audioUrl={audioUrl} kind={it.kind} /> : null}
        <MarkDone itemId={it.id} done={Boolean(done)} />
      </div>
    </div>
  );
}
