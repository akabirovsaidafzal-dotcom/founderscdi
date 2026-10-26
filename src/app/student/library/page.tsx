import { CoverImage } from "@/components/cover-image";
import Link from "next/link";
import { and, desc, eq, inArray, lte, or, ilike } from "drizzle-orm";
import { FileText, Headphones, Library as LibraryIcon, PenLine, PlayCircle, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { freeLibraryIds, isVip } from "@/lib/tier";
import { Locked } from "@/components/vip";
import { getDb, schema } from "@/lib/db";
import { Badge, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { youtubeId } from "@/lib/media";

export const metadata = { title: "Library" };

const COVER: Record<string, string> = {
  video: "linear-gradient(135deg,#c70f0f 0%,#ed1515 55%,#ed1515 100%)",
  podcast: "linear-gradient(135deg,#3a3b40 0%,#3a3b40 60%,#3a3b40 100%)",
  article: "linear-gradient(135deg,#3a3b40 0%,#3a3b40 60%,#3a3b40 100%)",
  essay: "linear-gradient(135deg,#1f2023 0%,#3a3b40 100%)",
};
const SOURCE_LABEL = (name: string | undefined, kind: string) => (name ? name.split("·")[0].trim() : kind === "essay" ? "Model essay" : "Founders");

const KINDS = {
  article: { label: "Articles", kinds: ["article"] as const, icon: FileText },
  media: { label: "Videos & podcasts", kinds: ["video", "podcast"] as const, icon: PlayCircle },
  essay: { label: "Sample essays", kinds: ["essay"] as const, icon: PenLine },
};

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ k?: string; q?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  const k = (sp.k && sp.k in KINDS ? sp.k : "article") as keyof typeof KINDS;
  const db = await getDb();
  const visible = and(
    or(eq(schema.libraryItems.status, "published"), and(eq(schema.libraryItems.status, "scheduled"), lte(schema.libraryItems.publishAt, new Date()))),
  );
  const items = await db
    .select()
    .from(schema.libraryItems)
    .where(and(visible, inArray(schema.libraryItems.kind, [...KINDS[k].kinds]), sp.q ? ilike(schema.libraryItems.title, `%${sp.q}%`) : undefined))
    .orderBy(desc(schema.libraryItems.createdAt));
  const counts = await db.select({ kind: schema.libraryItems.kind }).from(schema.libraryItems).where(visible);
  const done = await db.select().from(schema.libraryProgress).where(eq(schema.libraryProgress.studentId, u.id));
  const doneSet = new Set(done.map((d) => d.itemId));

  const free = isVip(u) ? null : await freeLibraryIds();
  return (
    <div>
      <PageHeader eyebrow="Skills" title="Library" subtitle="Articles, videos, podcasts and model essays." />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Tabs
          active={k}
          items={Object.entries(KINDS).map(([key, v]) => ({
            key,
            href: `/student/library?k=${key}`,
            label: v.label,
            count: counts.filter((c) => (v.kinds as readonly string[]).includes(c.kind)).length,
          }))}
        />
        <form className="relative mb-5 w-full sm:w-72">
          <input type="hidden" name="k" value={k} />
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={sp.q} placeholder="Search the library" className="h-11 w-full rounded-2xl border border-line bg-card pl-10 pr-3 text-[14px] outline-none focus:border-ink" />
        </form>
      </div>
      {items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((it, idx) => {
            const yt = it.url ? youtubeId(it.url) : null;
            const thumb = it.thumbnailUrl ?? (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null);
            const Icon = it.kind === "podcast" ? Headphones : it.kind === "video" ? PlayCircle : it.kind === "essay" ? PenLine : FileText;
            return (
              <Locked key={it.id} locked={!!free && !free.has(it.id)}>
              <Link href={`/student/library/${it.id}`} className="group">
                <Card className="h-full overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-card">
                  <div className="relative aspect-[16/8] overflow-hidden" style={thumb ? undefined : { background: COVER[it.kind] ?? COVER.article }}>
                    {thumb ? (
                      <CoverImage src={thumb} blur={it.extras?.coverBlur} sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 420px" className="h-full w-full" priority={idx < 3} />
                    ) : (
                      <div className="on-color relative flex h-full flex-col justify-between p-5 text-white">
                        <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/10 transition duration-500 group-hover:scale-110" />
                        <div className="pointer-events-none absolute -bottom-12 right-16 h-28 w-28 rounded-full bg-white/[0.07]" />
                        <span className="relative grid h-11 w-11 place-items-center rounded-2xl bg-white/20 transition duration-300 group-hover:scale-110">
                          <Icon size={22} />
                        </span>
                        <div className="relative">
                          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/70">{SOURCE_LABEL(it.extras?.source?.name, it.kind)}</div>
                          <div className="mt-0.5 line-clamp-1 text-[14px] font-semibold text-white/90">{it.extras?.quiz?.length ? `Study pack · ${it.extras.quiz.length}-question quiz` : it.kind}</div>
                        </div>
                      </div>
                    )}
                    {doneSet.has(it.id) ? <Badge tone="green" className="absolute right-3 top-3">Done</Badge> : null}
                  </div>
                  <div className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="neutral" className="capitalize">
                        <Icon size={12} /> {it.kind}
                      </Badge>
                      {it.band ? <Badge tone="red">Band {it.band}</Badge> : null}
                      {it.minutes ? <span className="text-[12px] text-muted">{it.minutes} min</span> : null}
                    </div>
                    <div className="mt-2 font-display text-[16.5px] font-extrabold leading-snug">{it.title}</div>
                    {it.summary ? <p className="mt-1 line-clamp-2 text-[13px] text-muted">{it.summary}</p> : null}
                  </div>
                </Card>
              </Link>
              </Locked>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<LibraryIcon size={22} />}
          title={sp.q ? `Nothing matches “${sp.q}”` : `No ${KINDS[k].label.toLowerCase()} yet`}
          body="Nothing published yet."
        />
      )}
    </div>
  );
}
