"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { parseCsv } from "@/lib/csv";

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
    level: String(form.get("level") ?? "").trim() || null,
    band: Number(form.get("band")) || null,
    minutes: Number(form.get("minutes")) || null,
    status,
    publishAt: publishAt ? new Date(`${publishAt}:00+05:00`) : null,
  };
  if (!values.title) throw new Error("Title is required");
  if (id) await db.update(schema.libraryItems).set(values).where(eq(schema.libraryItems.id, id));
  else await db.insert(schema.libraryItems).values({ id: newId("lib"), createdBy: u.id, ...values });
  await audit(u.id, id ? "library.update" : "library.create", "library_item", id, { title: values.title, status });
  redirect("/admin/content");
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
export async function importLibrary(form: FormData) {
  const u = await requireUser(["admin", "content_manager"]);
  const file = form.get("file") as File | null;
  if (!file?.size) throw new Error("Choose a CSV file");
  const rows = parseCsv(await file.text());
  const db = await getDb();
  let n = 0;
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
