import { and, desc, eq, lte } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";

/*
 * Learning-centre news. Own posts are written in Admin → News; the school website's posts
 * (foundersenglishschool.uz, public JSON feed) can be imported, each only once, so edits here are kept.
 */

export const SCHOOL_SITE = "https://foundersenglishschool.uz";

export type NewsItem = typeof schema.news.$inferSelect;

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 70) || "news";

/** Published news, newest first. */
export async function listNews(limit = 50) {
  const db = await getDb();
  return db
    .select()
    .from(schema.news)
    .where(and(eq(schema.news.status, "published"), lte(schema.news.publishedAt, new Date())))
    .orderBy(desc(schema.news.publishedAt))
    .limit(limit);
}

export async function getNews(slug: string) {
  const db = await getDb();
  const [n] = await db.select().from(schema.news).where(eq(schema.news.slug, slug));
  return n && n.status === "published" ? n : null;
}

type SchoolItem = { id: number; date: string; img?: string; title: Record<string, string>; summary?: Record<string, string>; body?: Record<string, string> };
const pick = (m: Record<string, string> | undefined) => (m ? (m.en || m.uz || m.ru || Object.values(m)[0] || "").trim() : "");

/** Imports the school website's news that aren't here yet. Returns how many were added. */
export async function importSchoolNews(by: string | null = null): Promise<{ added: number; total: number }> {
  const r = await fetch(`${SCHOOL_SITE}/api/news`, { signal: AbortSignal.timeout(15000), cache: "no-store" });
  if (!r.ok) throw new Error(`The school website answered ${r.status}.`);
  const items = ((await r.json()) as { items?: SchoolItem[] }).items ?? [];
  const db = await getDb();
  let added = 0;
  for (const it of items) {
    const sourceId = `school:${it.id}`;
    const [have] = await db.select({ id: schema.news.id }).from(schema.news).where(eq(schema.news.sourceId, sourceId));
    if (have) continue;
    // the list has no full text; the article endpoint does
    let full: SchoolItem = it;
    try {
      const a = await fetch(`${SCHOOL_SITE}/api/news/${it.id}`, { signal: AbortSignal.timeout(15000), cache: "no-store" });
      if (a.ok) full = (await a.json()) as SchoolItem;
    } catch {
      // the summary is used as the text
    }
    const title = pick(full.title);
    if (!title) continue;
    const id = newId("nw");
    await db.insert(schema.news).values({
      id,
      slug: `${slugify(title)}-${id.slice(-4)}`,
      title,
      summary: pick(full.summary),
      body: pick(full.body) || pick(full.summary),
      coverUrl: full.img ? `${SCHOOL_SITE}${full.img}` : null,
      status: "published",
      publishedAt: new Date(`${full.date || it.date}T09:00:00+05:00`),
      sourceId,
      createdBy: by,
    });
    added++;
  }
  return { added, total: items.length };
}

export const fmtNewsDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tashkent" });
