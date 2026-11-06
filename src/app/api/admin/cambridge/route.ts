import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { aiEnabled, aiError } from "@/lib/ai";
import { aiConvertTest, aiConvertScanned } from "@/lib/convert/ai-convert";
import { validateContent } from "@/lib/tests/engine";
import { planBook } from "@/lib/cambridge-plan";
import { hasText, loadPdf, pageTexts, saveCambridgeDraft, subPdf } from "@/lib/cambridge-import";

/*
 * Admin → Cambridge tests. Two steps, both on a PDF already uploaded to storage:
 *   { action: "plan", url }                                    → page count + where each paper is
 *   { action: "convert", url, book, test, skill, pages, keys } → one paper converted into a draft
 * Converting one paper per request keeps each call well inside the time limit.
 */

export const maxDuration = 300;

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("plan"), url: z.string().min(1).max(2000) }),
  z.object({
    action: z.literal("convert"),
    url: z.string().min(1).max(2000),
    book: z.number().int().min(1).max(99),
    test: z.number().int().min(1).max(8),
    skill: z.enum(["listening", "reading", "writing"]),
    pages: z.array(z.number().int().positive()).min(1).max(40),
    keys: z.array(z.number().int().positive()).max(6),
  }),
]);

export async function POST(req: Request) {
  const u = await apiUser(["admin", "content_manager"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const b = parsed.data;

  let pdf: Uint8Array;
  let texts: string[];
  try {
    pdf = await loadPdf(b.url);
    texts = await pageTexts(pdf);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "The PDF couldn't be read." }, { status: 400 });
  }

  if (b.action === "plan") {
    const scanned = !hasText(texts);
    return NextResponse.json({ pages: texts.length, scanned, plan: scanned ? [] : planBook(texts), ai: aiEnabled() });
  }

  if (!aiEnabled()) return NextResponse.json({ error: "AI isn't connected, so PDFs can't be converted here. Add OPENAI_API_KEY in Vercel, or build the test in the Classic editor." }, { status: 400 });
  const max = texts.length;
  const pages = b.pages.filter((p) => p <= max);
  const keys = b.keys.filter((p) => p <= max);
  if (!pages.length) return NextResponse.json({ error: `The PDF has ${max} pages.` }, { status: 400 });

  const title = `Cambridge ${b.book} Test ${b.test} ${b.skill}`;
  const paper = pages.map((p) => texts[p - 1]);
  const key = keys.map((p) => texts[p - 1]);
  // the key pages hold all four tests' keys: tell the AI which block belongs to this paper
  const keyNote = b.skill === "writing" ? "" : `\n\nANSWER KEY (use only the block for TEST ${b.test}, ${b.skill.toUpperCase()}):\n`;
  try {
    const content = hasText(paper)
      ? await aiConvertTest({ text: `${paper.join("\n\n")}${keyNote}${key.join("\n\n")}` }, b.skill, title)
      : await aiConvertScanned(await subPdf(pdf, [...pages, ...keys]), b.skill, title, b.skill === "writing" ? "" : `The last ${keys.length} page(s) are the answer keys: use only TEST ${b.test}, ${b.skill.toUpperCase()}.`);
    // the recording is uploaded separately by the admin; never carry over a guessed link
    if (b.skill === "listening") {
      content.audioUrl = undefined;
      content.parts.forEach((p) => (p.audioUrl = undefined));
    }
    const id = await saveCambridgeDraft({ book: b.book, test: b.test, skill: b.skill, content, userId: u.id });
    await audit(u.id, "cambridge.convert", "test", id, { book: b.book, test: b.test, skill: b.skill, pages: pages.length });
    revalidatePath("/admin/cambridge");
    const issues = validateContent(content).filter((i) => i.where !== "Audio");
    return NextResponse.json({ id, questions: content.parts.reduce((a, p) => a + p.groups.reduce((x, g) => x + g.questions.length, 0), 0), errors: issues.filter((i) => i.level === "error").length });
  } catch (e) {
    return NextResponse.json({ error: aiError(e) }, { status: 502 });
  }
}
