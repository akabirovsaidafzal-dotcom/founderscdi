"use server";

import { bandToCefr } from "@/lib/cefr";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { parseCsv } from "@/lib/csv";
import { z } from "zod";

const KINDS = ["article", "video", "podcast", "essay"] as const;

export async function saveLibraryItem(form: FormData) {
  const u = await requireUser(["admin", "content_manager"]);
  const db = await getDb();
  const id = String(form.get("id") ?? "") || null;
  const kind = (KINDS as readonly string[]).includes(String(form.get("kind"))) ? (String(form.get("kind")) as (typeof KINDS)[number]) : "article";
  const status = (["draft", "published", "scheduled"].includes(String(form.get("status"))) ? form.get("status") : "draft") as "draft" | "published" | "scheduled";
  const publishAt = String(form.get("publishAt") ?? "");
  const values = {
    kind,
    title: String(form.get("title") ?? "").trim(),
    summary: String(form.get("summary") ?? "").trim(),
    body: String(form.get("body") ?? "").trim() || null,
    url: String(form.get("url") ?? "").trim() || null,
    thumbnailUrl: String(form.get("thumbnailUrl") ?? "").trim() || null,
    skills: form.getAll("skills").map(String),
    // with a band, the CEFR level is derived from it (official mapping), so the two never disagree
    level: Number(form.get("band")) ? bandToCefr(Number(form.get("band"))) : String(form.get("level") ?? "").trim() || null,
    band: Number(form.get("band")) || null,
    minutes: Number(form.get("minutes")) || null,
    status,
    publishAt: publishAt ? new Date(`${publishAt}:00+05:00`) : null,
  };
  if (!values.title) throw new Error("Title is required");
  // study pack from the editor (quiz + key vocabulary); other extras (source, timeline, writing task…) are kept
  const pack = studyPack(form);
  const blur = String(form.get("coverBlur") ?? "");
  const coverBlur = blur.startsWith("data:image/") && blur.length < 4000 ? blur : undefined;
  if (id) {
    const [old] = await db.select({ extras: schema.libraryItems.extras }).from(schema.libraryItems).where(eq(schema.libraryItems.id, id));
    const extras = { ...(old?.extras ?? {}), ...(pack ?? {}), coverBlur };
    await db.update(schema.libraryItems).set({ ...values, extras }).where(eq(schema.libraryItems.id, id));
  } else await db.insert(schema.libraryItems).values({ id: newId("lib"), createdBy: u.id, ...values, extras: { ...(pack ?? {}), ...(coverBlur ? { coverBlur } : {}) } });
  await audit(u.id, id ? "library.update" : "library.create", "library_item", id, { title: values.title, status });
  redirect("/admin/content");
}

const PackQuiz = z.array(z.object({ q: z.string().max(500), options: z.array(z.string().max(300)).min(2).max(6), answer: z.number().int().min(0), why: z.string().max(600).optional() })).max(60);
const PackVocab = z.array(z.object({ word: z.string().max(80), meaning: z.string().max(400), example: z.string().max(600).optional(), level: z.string().max(4).optional() })).max(80);

function studyPack(form: FormData) {
  const q = form.get("quizJson");
  const v = form.get("vocabJson");
  if (q === null && v === null) return null;
  const parse = <T,>(raw: FormDataEntryValue | null, schema: z.ZodType<T>): T | undefined => {
    try {
      const r = schema.safeParse(JSON.parse(String(raw ?? "[]")));
      return r.success ? r.data : undefined;
    } catch {
      return undefined;
    }
  };
  const quiz = parse(q, PackQuiz)
    ?.map((x) => {
      // drop empty options and keep the correct answer pointing at the same option
      const kept = x.options.map((o, i) => ({ o: o.trim(), i })).filter((k) => k.o);
      const answer = Math.max(0, kept.findIndex((k) => k.i === x.answer));
      return { q: x.q.trim(), options: kept.map((k) => k.o), answer, ...(x.why?.trim() ? { why: x.why.trim() } : {}) };
    })
    .filter((x) => x.q && x.options.length >= 2);
  const vocab = parse(v, PackVocab)?.filter((x) => x.word.trim() && x.meaning.trim());
  return { ...(quiz ? { quiz } : {}), ...(vocab ? { vocab } : {}) };
}

export async function deleteLibraryItem(form: FormData) {
  const u = await requireUser(["admin", "content_manager"]);
  const id = String(form.get("id"));
  const db = await getDb();
  // soft delete: keep the row (progress history), hide it from students
  await db.update(schema.libraryItems).set({ status: "draft" }).where(eq(schema.libraryItems.id, id));
  await audit(u.id, "library.unpublish", "library_item", id);
  redirect("/admin/content");
}

/** CSV columns: kind, title, summary, url, body, skills (comma), level, band, minutes, status */
const LibraryJson = z.object({
  kind: z.enum(KINDS).catch("article"),
  title: z.string().trim().min(1).max(300),
  summary: z.string().max(2000).catch(""),
  body: z.string().max(200_000).nullish(),
  url: z.string().max(2000).nullish(),
  skills: z.array(z.string().max(20)).max(4).catch([]),
  level: z.string().max(10).nullish(),
  band: z.number().min(0).max(9).nullish().catch(null),
  minutes: z.number().int().min(0).max(600).nullish().catch(null),
  status: z.enum(["draft", "published"]).catch("draft"),
  extras: z
    .object({
      keyPoints: z.array(z.string()).max(30).optional(),
      timeline: z.array(z.object({ t: z.string(), label: z.string() })).max(80).optional(),
      vocab: z.array(z.object({ word: z.string(), meaning: z.string(), example: z.string().optional() })).max(60).optional(),
      quiz: z.array(z.object({ q: z.string(), options: z.array(z.string()).max(8), answer: z.number().int(), why: z.string().optional() })).max(30).optional(),
      writingTask: z.string().optional(),
    })
    .catch({}),
});

export async function importLibrary(form: FormData) {
  const u = await requireUser(["admin", "content_manager"]);
  const file = form.get("file") as File | null;
  if (!file?.size) throw new Error("Choose a CSV or JSON file");
  const db = await getDb();
  let n = 0;
  if (/\.json$/i.test(file.name)) {
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      throw new Error("This JSON file can't be read.");
    }
    for (const item of Array.isArray(raw) ? raw : [raw]) {
      const r = LibraryJson.safeParse(item);
      if (!r.success) continue;
      const d = r.data;
      await db.insert(schema.libraryItems).values({
        id: newId("lib"),
        kind: d.kind,
        title: d.title,
        summary: d.summary,
        body: d.body || null,
        url: d.url && /^https?:\/\//i.test(d.url) ? d.url : null,
        skills: d.skills,
        level: typeof d.band === "number" ? bandToCefr(d.band) : d.level || null,
        band: d.band ?? null,
        minutes: d.minutes ?? null,
        extras: d.extras,
        status: d.status,
        createdBy: u.id,
      });
      n++;
    }
    await audit(u.id, "library.import", "library_item", null, { count: n, format: "json" });
    redirect("/admin/content");
  }
  const rows = parseCsv(await file.text());
  for (const r of rows) {
    if (!r.title) continue;
    await db.insert(schema.libraryItems).values({
      id: newId("lib"),
      kind: (KINDS as readonly string[]).includes(r.kind) ? (r.kind as (typeof KINDS)[number]) : "article",
      title: r.title,
      summary: r.summary ?? "",
      body: r.body || null,
      url: r.url || null,
      skills: (r.skills ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      level: r.level || null,
      band: Number(r.band) || null,
      minutes: Number(r.minutes) || null,
      status: r.status === "published" ? "published" : "draft",
      createdBy: u.id,
    });
    n++;
  }
  await audit(u.id, "library.import", "library_item", null, { count: n });
  redirect("/admin/content");
}
