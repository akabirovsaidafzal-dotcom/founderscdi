"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { runNewsSync, slugify, type NewsSyncResult } from "@/lib/news";

const staff = () => requireUser(["admin", "content_manager"]);

function refresh() {
  revalidatePath("/news");
  revalidatePath("/student/news");
  revalidatePath("/admin/news");
  revalidatePath("/");
}

export async function saveNews(form: FormData) {
  const u = await staff();
  const db = await getDb();
  const id = String(form.get("id") ?? "");
  const title = String(form.get("title") ?? "").trim().slice(0, 200);
  if (!title) throw new Error("Title is required");
  const blur = String(form.get("coverBlur") ?? "");
  const date = String(form.get("date") ?? "");
  const values = {
    title,
    summary: String(form.get("summary") ?? "").trim().slice(0, 400),
    body: String(form.get("body") ?? "").trim(),
    coverUrl: String(form.get("thumbnailUrl") ?? "").trim() || null,
    coverBlur: blur.startsWith("data:image/") && blur.length < 4000 ? blur : null,
    status: (form.get("status") === "draft" ? "draft" : "published") as "draft" | "published",
    publishedAt: date ? new Date(`${date}T09:00:00+05:00`) : new Date(),
  };
  if (id) await db.update(schema.news).set(values).where(eq(schema.news.id, id));
  else {
    const nid = newId("nw");
    await db.insert(schema.news).values({ id: nid, slug: `${slugify(title)}-${nid.slice(-4)}`, createdBy: u.id, ...values });
  }
  await audit(u.id, id ? "news.update" : "news.create", "news", id || null, { title });
  refresh();
  redirect("/admin/news");
}

export async function deleteNews(form: FormData) {
  const u = await staff();
  const id = String(form.get("id"));
  const db = await getDb();
  await db.delete(schema.news).where(eq(schema.news.id, id));
  await audit(u.id, "news.delete", "news", id);
  refresh();
  redirect("/admin/news");
}

export async function syncSchoolNews(): Promise<({ ok: true } & NewsSyncResult) | { ok: false; error: string }> {
  const u = await staff();
  try {
    const r = await runNewsSync(u.id, "admin");
    await audit(u.id, "news.import", "news", null, r);
    refresh();
    return { ok: true, ...r };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Import failed." };
  }
}
