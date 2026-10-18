import Link from "next/link";
import { and, desc, eq, inArray, lte, or, ilike } from "drizzle-orm";
import { FileText, Headphones, Library as LibraryIcon, PenLine, PlayCircle, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { Badge, Card, EmptyState, PageHeader, Tabs, cx } from "@/components/ui";
import { youtubeId } from "@/lib/media";

export const metadata = { title: "Library" };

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

  return (
    <div>
      <PageHeader eyebrow="Skills" title="Library" subtitle="Articles, videos, podcasts and model essays chosen by Founders teachers — read, watch and listen your way to a higher band." />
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
          {items.map((it) => {
            const yt = it.url ? youtubeId(it.url) : null;
            const thumb = it.thumbnailUrl ?? (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null);
            const Icon = it.kind === "podcast" ? Headphones : it.kind === "video" ? PlayCircle : it.kind === "essay" ? PenLine : FileText;
            return (
              <Link key={it.id} href={`/student/library/${it.id}`} className="group">
                <Card className="h-full overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-card">
                  <div className={cx("relative aspect-[16/8] overflow-hidden", !thumb && "bg-[linear-gradient(135deg,#1f2023,#3a3b40)]")}>
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    ) : (
                      <div className="grid h-full place-items-center text-white/30">
                        <Icon size={42} />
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
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<LibraryIcon size={22} />}
          title={sp.q ? `Nothing matches “${sp.q}”` : `No ${KINDS[k].label.toLowerCase()} yet`}
          body="Founders teachers are adding materials. New items appear here as soon as they’re published."
        />
      )}
    </div>
  );
}
