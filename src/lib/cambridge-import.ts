import fs from "node:fs/promises";
import path from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { createTest } from "./testbank";
import { uploadsDir } from "./uploads";
import { CAMBRIDGE_KIND, bookTag, cambridgeNumber, cambridgeTags, cambridgeTitle, testTag, type CambridgeSkill } from "./cambridge";
import type { TestContent } from "./tests/types";

/*
 * Server side of the admin "Add a Cambridge book" flow: read the uploaded PDF, give back the text
 * of chosen pages (or the pages themselves as a small PDF when the book is scanned), and save a
 * converted paper as a draft in the right book / test / skill slot.
 */

const BLOB_HOST = /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/i;

/** Only files we stored ourselves: Vercel Blob in production, /uploads locally. */
export async function loadPdf(url: string): Promise<Uint8Array> {
  if (url.startsWith("/uploads/") && !process.env.VERCEL) {
    const name = path.basename(url);
    if (!/^[\w.-]+\.pdf$/i.test(name)) throw new Error("Not a PDF upload.");
    return new Uint8Array(await fs.readFile(path.join(uploadsDir(), name)));
  }
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error("Upload the PDF first.");
  }
  if (u.protocol !== "https:" || !BLOB_HOST.test(u.hostname)) throw new Error("Upload the PDF here first (links to other sites aren't read).");
  const res = await fetch(u, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error("The uploaded PDF couldn't be downloaded.");
  return new Uint8Array(await res.arrayBuffer());
}

/** Text of every page (empty strings for scanned pages). */
export async function pageTexts(pdf: Uint8Array): Promise<string[]> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const doc = await getDocumentProxy(pdf.slice());
  const { text } = await extractText(doc, { mergePages: false });
  return (text as string[]).map((t) => t.replace(/\r\n?/g, "\n").replace(/[ \t ]+/g, " ").trim());
}

/** A new PDF holding only the given pages (1-based), for AI reading of scanned books. */
export async function subPdf(pdf: Uint8Array, pages: number[]): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const src = await PDFDocument.load(pdf, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, pages.map((p) => p - 1).filter((p) => p >= 0 && p < src.getPageCount()));
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

/** Text that counts as "this page has a real text layer". */
export const hasText = (texts: string[]) => texts.join(" ").replace(/\s+/g, "").length > texts.length * 120;

/** Saves a converted paper: a new draft, or a new draft on the existing slot (published version stays live). */
export async function saveCambridgeDraft(input: { book: number; test: number; skill: CambridgeSkill; content: TestContent; userId: string }) {
  const db = await getDb();
  const content: TestContent = { ...input.content, skill: input.skill, title: cambridgeTitle(input.book, input.test, input.skill) };
  if (input.skill === "listening") content.audioUrl = content.audioUrl || undefined;
  const [existing] = await db
    .select({ id: schema.tests.id })
    .from(schema.tests)
    .where(
      and(
        eq(schema.tests.kind, CAMBRIDGE_KIND),
        eq(schema.tests.skill, input.skill),
        sql`${schema.tests.tags} @> ${JSON.stringify([bookTag(input.book), testTag(input.test)])}::jsonb`,
        sql`${schema.tests.status} <> 'archived'`,
      ),
    );
  if (existing) {
    await db.update(schema.tests).set({ draft: content, updatedAt: new Date() }).where(eq(schema.tests.id, existing.id));
    return existing.id;
  }
  return createTest(db, {
    content,
    kind: CAMBRIDGE_KIND,
    number: cambridgeNumber(input.book, input.test),
    tags: cambridgeTags(input.book, input.test),
    slug: `cambridge-${input.book}-test-${input.test}-${input.skill}`,
    userId: input.userId,
  });
}
