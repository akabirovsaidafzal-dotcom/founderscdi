import { createHash } from "node:crypto";
import { and, desc, eq, lte } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";

/*
 * Learning-centre news. Own posts are written in Admin → News; the school website's posts
 * (foundersenglishschool.uz, public JSON feed) are synced: new ones added, changed ones updated, posts edited here kept.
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

type Synced = { title: string; summary: string; body: string; coverUrl: string | null; publishedAt: Date };
const fingerprint = (n: Synced) =>
  createHash("sha256")
    .update(JSON.stringify([n.title, n.summary, n.body, n.coverUrl ?? "", new Date(n.publishedAt).toISOString()]))
    .digest("hex")
    .slice(0, 32);

export type NewsSyncResult = { added: number; updated: number; kept: number; total: number };

/**
 * Syncs the school website's news: new posts are added, posts that changed there are updated, nothing is
 * duplicated (one row per school id). A post edited here (it no longer matches what was last synced) is kept as is.
 */
export async function importSchoolNews(by: string | null = null): Promise<NewsSyncResult> {
  const r = await fetch(`${SCHOOL_SITE}/api/news`, { signal: AbortSignal.timeout(15000), cache: "no-store" });
  if (!r.ok) throw new Error(`The school website answered ${r.status}.`);
  const items = ((await r.json()) as { items?: SchoolItem[] }).items ?? [];
  const db = await getDb();
  const out: NewsSyncResult = { added: 0, updated: 0, kept: 0, total: items.length };
  for (const it of items) {
    const sourceId = `school:${it.id}`;
    // the list has no full text; the article endpoint does
    let full: SchoolItem = it;
    try {
      const a = await fetch(`${SCHOOL_SITE}/api/news/${it.id}`, { signal: AbortSignal.timeout(15000), cache: "no-store" });
      if (a.ok) full = { ...it, ...((await a.json()) as SchoolItem) };
    } catch {
      // the summary is used as the text
    }
    const title = pick(full.title);
    if (!title) continue;
    const next: Synced = {
      title,
      summary: pick(full.summary),
      body: pick(full.body) || pick(full.summary),
      coverUrl: full.img ? `${SCHOOL_SITE}${full.img}` : null,
      publishedAt: new Date(`${full.date || it.date}T09:00:00+05:00`),
    };
    const hash = fingerprint(next);
    const [have] = await db.select().from(schema.news).where(eq(schema.news.sourceId, sourceId));
    if (!have) {
      const id = newId("nw");
      await db.insert(schema.news).values({ id, slug: `${slugify(title)}-${id.slice(-4)}`, ...next, status: "published", sourceId, sourceHash: hash, createdBy: by });
      out.added++;
      continue;
    }
    const current = fingerprint(have);
    // posts imported before fingerprints existed take their current content as the baseline
    if (have.sourceHash && have.sourceHash !== current) {
      out.kept++;
      continue;
    }
    if (current === hash) {
      if (!have.sourceHash) await db.update(schema.news).set({ sourceHash: hash }).where(eq(schema.news.id, have.id));
      continue;
    }
    await db.update(schema.news).set({ ...next, coverBlur: next.coverUrl === have.coverUrl ? have.coverBlur : null, sourceHash: hash }).where(eq(schema.news.id, have.id));
    out.updated++;
  }
  return out;
}

export const fmtNewsDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tashkent" });

export const NEWS_SYNC_KEY = "news_sync";

/** Runs the sync and records when it ran (shown in Admin → News). Used by the admin button, the daily cron and every deploy. */
export async function runNewsSync(by: string | null = null, via: "admin" | "cron" | "deploy" = "admin") {
  const r = await importSchoolNews(by);
  const db = await getDb();
  const value = { at: new Date().toISOString(), via, ...r };
  await db.insert(schema.settings).values({ key: NEWS_SYNC_KEY, value }).onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
  return r;
}

export async function lastNewsSync() {
  const db = await getDb();
  const [s] = await db.select().from(schema.settings).where(eq(schema.settings.key, NEWS_SYNC_KEY));
  return (s?.value ?? null) as ({ at: string; via: string } & NewsSyncResult) | null;
}
