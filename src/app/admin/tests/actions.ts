"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { createTest, publishVersion } from "@/lib/testbank";
import { convertLegacy, type LegacyTest } from "@/lib/tests/legacy";
import { tabularToContents } from "@/lib/tests/tabular";
import { validateContent } from "@/lib/tests/engine";
import type { Skill, TestContent } from "@/lib/tests/types";
import { parseCsv } from "@/lib/csv";
import { audit } from "@/lib/audit";

const staff = () => requireUser(["admin", "content_manager"]);

function template(skill: Skill): TestContent {
  if (skill === "writing")
    return {
      schema: 1,
      skill,
      title: "New Writing Test",
      durationMin: 60,
      parts: [1, 2].map((n) => ({
        id: `task${n}`,
        number: n,
        title: `Writing Task ${n}`,
        task: {
          number: n as 1 | 2,
          prompt: "",
          instruction: n === 1 ? "Summarise the information by selecting and reporting the main features, and make comparisons where relevant.\n\nWrite at least **150 words**." : "Give reasons for your answer and include any relevant examples from your own knowledge or experience.\n\nWrite at least **250 words**.",
          minWords: n === 1 ? 150 : 250,
          suggestedMinutes: n === 1 ? 20 : 40,
        },
        groups: [],
      })),
    };
  const count = skill === "reading" ? 3 : 4;
  return {
    schema: 1,
    skill,
    title: `New ${skill[0].toUpperCase() + skill.slice(1)} Test`,
    durationMin: skill === "reading" ? 60 : 30,
    audioUrl: skill === "listening" ? "" : undefined,
    parts: Array.from({ length: count }, (_, i) => ({
      id: skill === "reading" ? `p${i + 1}` : `s${i + 1}`,
      number: i + 1,
      title: `Part ${i + 1}`,
      ...(skill === "reading" ? { passage: { title: "", content: "" } } : {}),
      groups: [],
    })),
  };
}

export async function newTest(form: FormData) {
  const u = await staff();
  const skill = (String(form.get("skill")) as Skill) || "reading";
  const db = await getDb();
  const id = await createTest(db, { content: template(skill), userId: u.id });
  await audit(u.id, "test.create", "test", id);
  redirect(`/admin/tests/${id}`);
}

/** Autosave of the builder: stores the draft without touching published versions. */
export async function saveDraft(testId: string, content: TestContent) {
  const u = await staff();
  const db = await getDb();
  await db.update(schema.tests).set({ draft: content, title: content.title, updatedAt: new Date() }).where(eq(schema.tests.id, testId));
  void u;
  return { savedAt: new Date().toISOString() };
}

export async function publishTest(testId: string, content: TestContent, notes?: string) {
  const u = await staff();
  const issues = validateContent(content).filter((i) => i.level === "error");
  if (issues.length) return { error: `Fix ${issues.length} problem(s) before publishing.`, issues };
  const db = await getDb();
  const v = await publishVersion(db, testId, content, u.id, notes);
  await audit(u.id, "test.publish", "test", testId, { versionId: v });
  revalidatePath("/admin/tests");
  return { ok: true, versionId: v };
}

export async function setTestMeta(form: FormData) {
  const u = await staff();
  const id = String(form.get("id"));
  const op = String(form.get("op"));
  const db = await getDb();
  const [t] = await db.select().from(schema.tests).where(eq(schema.tests.id, id));
  if (!t) return;
  if (op === "archive") await db.update(schema.tests).set({ status: "archived" }).where(eq(schema.tests.id, id));
  if (op === "unarchive") await db.update(schema.tests).set({ status: t.currentVersionId ? "published" : "draft" }).where(eq(schema.tests.id, id));
  if (op === "visibility") await db.update(schema.tests).set({ visibility: t.visibility === "practice" ? "mock_only" : "practice" }).where(eq(schema.tests.id, id));
  if (op === "duplicate") {
    let content = t.draft as TestContent | null;
    if (!content && t.currentVersionId) content = (await db.select().from(schema.testVersions).where(eq(schema.testVersions.id, t.currentVersionId)))[0].content as TestContent;
    if (content) {
      const nid = await createTest(db, { content: { ...content, title: `${content.title} (copy)` }, kind: t.kind, tags: t.tags, userId: u.id });
      await audit(u.id, "test.duplicate", "test", nid, { from: id });
      redirect(`/admin/tests/${nid}`);
    }
  }
  await audit(u.id, `test.${op}`, "test", id);
  revalidatePath("/admin/tests");
}

export type ImportResult = { file: string; title: string; status: "published" | "draft" | "failed"; issues: string[]; id?: string }[];

/** Bulk import: legacy JSON (old founderscdi.uz export), native JSON, CSV or Excel. */
export async function importTests(_: ImportResult | undefined, form: FormData): Promise<ImportResult> {
  const u = await staff();
  const db = await getDb();
  const publish = form.get("publish") === "on";
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const results: ImportResult = [];
  for (const f of files.slice(0, 100)) {
    try {
      const name = f.name.toLowerCase();
      let items: { content: TestContent; errors: string[] }[] = [];
      if (name.endsWith(".json")) {
        const raw = JSON.parse(await f.text());
        const list = Array.isArray(raw) ? raw : [raw];
        items = list.map((x) => (x.schema === 1 && x.parts ? { content: x as TestContent, errors: [] } : { content: convertLegacy(x as LegacyTest), errors: [] }));
      } else if (name.endsWith(".csv")) {
        items = tabularToContents(parseCsv(await f.text()));
      } else if (name.endsWith(".xlsx")) {
        const { readSheet } = await import("read-excel-file/node");
        const sheet = (await readSheet(Buffer.from(await f.arrayBuffer()))) as unknown as unknown[][];
        const [head, ...body] = sheet;
        const keys = (head ?? []).map((h) => String(h ?? "").trim().toLowerCase());
        items = tabularToContents(body.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] === null || r[i] === undefined ? "" : String(r[i])]))));
      } else {
        results.push({ file: f.name, title: "—", status: "failed", issues: ["Unsupported file type. Use .json, .csv or .xlsx."] });
        continue;
      }
      for (const it of items) {
        const issues = [...it.errors, ...validateContent(it.content).filter((i) => i.level === "error").map((i) => `${i.where}: ${i.message} → ${i.fix}`)];
        const ok = publish && !issues.length;
        const id = await createTest(db, { content: it.content, publish: ok, userId: u.id });
        results.push({ file: f.name, title: it.content.title, status: ok ? "published" : "draft", issues, id });
      }
    } catch (e) {
      results.push({ file: f.name, title: "—", status: "failed", issues: [e instanceof Error ? e.message : String(e)] });
    }
  }
  await audit(u.id, "test.import", "test", null, { files: files.length, created: results.filter((r) => r.id).length });
  revalidatePath("/admin/tests");
  return results;
}

/** Probe every audio / image URL in the published bank and remember which are unreachable. */
export async function checkMedia() {
  const u = await staff();
  const db = await getDb();
  const rows = await db
    .select({ id: schema.tests.id, title: schema.tests.title, content: schema.testVersions.content })
    .from(schema.tests)
    .innerJoin(schema.testVersions, eq(schema.testVersions.id, schema.tests.currentVersionId));
  const broken: { testId: string; title: string; url: string; status: number }[] = [];
  const probe = async (url: string) => {
    try {
      const r = await fetch(url, { method: "GET", headers: { range: "bytes=0-16" }, signal: AbortSignal.timeout(8000), redirect: "follow" });
      return r.ok ? 200 : r.status;
    } catch {
      return 0;
    }
  };
  for (const r of rows) {
    const c = r.content as TestContent;
    const urls = new Set<string>();
    if (c.audioUrl) urls.add(c.audioUrl);
    for (const p of c.parts) {
      if (p.audioUrl) urls.add(p.audioUrl);
      if (p.task?.imageUrl) urls.add(p.task.imageUrl);
      for (const g of p.groups) if (g.imageUrl) urls.add(g.imageUrl);
    }
    for (const url of urls) {
      if (url.startsWith("/")) continue;
      const status = await probe(url);
      if (status !== 200) broken.push({ testId: r.id, title: r.title, url, status });
    }
  }
  await db
    .insert(schema.settings)
    .values({ key: "media_check", value: { at: new Date().toISOString(), broken } })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: { at: new Date().toISOString(), broken }, updatedAt: new Date() } });
  await audit(u.id, "test.media_check", "test", null, { broken: broken.length });
  revalidatePath("/admin/tests");
}
