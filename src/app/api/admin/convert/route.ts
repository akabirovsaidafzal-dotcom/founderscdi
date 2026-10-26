import { toLegacy } from "@/lib/tests/to-legacy";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { aiEnabled, aiError } from "@/lib/ai";
import { validateContent } from "@/lib/tests/engine";
import type { Skill, TestContent } from "@/lib/tests/types";
import { CONVERT_TYPES, MAX_CONVERT_BYTES, extOf, extractText } from "@/lib/convert/extract";
import { parseTestText } from "@/lib/convert/test-parser";
import { libraryIssues, parseLibraryText, type LibraryDraft } from "@/lib/convert/library";
import { aiConvertLibrary, aiConvertTest, aiFixTest, fidelity } from "@/lib/convert/ai-convert";

/*
 * File → JSON converter for creators and admins. Nothing is saved here: the result is returned
 * for download, and the person imports it on the Import page when they're happy with it.
 */

export const maxDuration = 300;

const TEST_TARGETS = ["reading", "listening", "writing"] as const;
const LIB_TARGETS = ["article", "podcast", "video", "essay"] as const;
type Target = (typeof TEST_TARGETS)[number] | (typeof LIB_TARGETS)[number];
const isTest = (t: Target): t is (typeof TEST_TARGETS)[number] => (TEST_TARGETS as readonly string[]).includes(t);

const titleFrom = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Untitled";

/** Text the student will see, to compare with the original file. */
function outputText(target: Target, data: TestContent | LibraryDraft) {
  if (!isTest(target)) return `${(data as LibraryDraft).title}\n${(data as LibraryDraft).body}`;
  const t = toLegacy(data as TestContent);
  return [
    t.title,
    ...(t.passages ?? []).map((p) => `${p.title}\n${p.content}`),
    ...t.questions.map((q) => JSON.stringify([q.instruction, q.title, q.questionText, q.options, q.correctAnswer, q.tableData, q.flowchartData])),
  ].join("\n");
}

function result(target: Target, data: TestContent | LibraryDraft, method: "rules" | "ai", note?: string, source?: string) {
  // a paper never contains the recording, so a missing audio link is a note here (it is added after import)
  const issues = isTest(target)
    ? validateContent(data as TestContent).map((i) => (i.where === "Audio" ? { ...i, level: "warning" as const, fix: "Add the audio link in the test editor after importing." } : i))
    : libraryIssues(data as LibraryDraft);
  if (method === "ai" && source) {
    const f = fidelity(source, outputText(target, data));
    if (f.missing > 0.06)
      issues.push({
        level: "warning",
        where: "Text check",
        message: `About ${Math.round(f.missing * 100)}% of the file’s words are not in the result${f.missingWords.length ? ` (e.g. ${f.missingWords.slice(0, 5).join(", ")})` : ""}.`,
        fix: "Compare with the original and add anything that was left out before importing.",
      } as (typeof issues)[number]);
    if (f.added > 0.12 && isTest(target))
      issues.push({ level: "warning", where: "Text check", message: `The result has about ${Math.round(f.added * 100)}% words that are not in the file.`, fix: "Check that nothing was added or reworded." } as (typeof issues)[number]);
  }
  // tests are downloaded in the classic tests.zip format (what the importer and the old admin use)
  const classic = isTest(target) ? toLegacy(data as TestContent) : undefined;
  return NextResponse.json({ target, data, classic, issues, method, ai: aiEnabled(), note });
}

export async function POST(req: Request) {
  const u = await apiUser(["admin", "content_manager"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // "Improve with AI" on an existing result
  if (req.headers.get("content-type")?.includes("application/json")) {
    const body = await req.json().catch(() => null);
    const parsed = z.object({ target: z.enum([...TEST_TARGETS, ...LIB_TARGETS]), data: z.unknown() }).safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
    const { target } = parsed.data;
    try {
      if (isTest(target)) {
        const test = parsed.data.data as TestContent;
        if (!test || !Array.isArray(test.parts)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
        const fixed = await aiFixTest(test, validateContent(test));
        await audit(u.id, "convert.ai_fix", "test", null, { target });
        return result(target, fixed, "ai");
      }
      const d = parsed.data.data as LibraryDraft;
      const improved = await aiConvertLibrary({ text: `${d.title}\n\n${d.body}\n\n${d.url}` }, target, d.title);
      return result(target, improved, "ai");
    } catch (e) {
      return NextResponse.json({ error: aiError(e) }, { status: 502 });
    }
  }

  const form = await req.formData();
  const file = form.get("file");
  const target = String(form.get("target") ?? "") as Target;
  const wantAi = form.get("ai") === "on";
  const studyPack = form.get("studyPack") === "on";
  if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "Choose a file." }, { status: 400 });
  if (![...TEST_TARGETS, ...LIB_TARGETS].includes(target)) return NextResponse.json({ error: "Choose what the file is." }, { status: 400 });
  if (!(CONVERT_TYPES as readonly string[]).includes(extOf(file.name))) return NextResponse.json({ error: "Use a PDF, Word (.docx), HTML or text file." }, { status: 400 });
  if (file.size > MAX_CONVERT_BYTES) return NextResponse.json({ error: "The file is larger than 4 MB. Split it into smaller files." }, { status: 400 });

  let ex;
  try {
    ex = await extractText(file);
  } catch {
    return NextResponse.json({ error: "This file couldn't be read. If it's a scanned PDF, use AI conversion." }, { status: 400 });
  }
  const title = titleFrom(file.name);
  await audit(u.id, "convert.file", "convert", null, { target, kind: ex.kind, ai: wantAi });

  if (wantAi && aiEnabled()) {
    try {
      const data = isTest(target) ? await aiConvertTest(ex, target as Skill, title) : await aiConvertLibrary(ex, target, title, studyPack);
      return result(target, data, "ai", undefined, ex.text);
    } catch (e) {
      const note = `AI conversion failed (${aiError(e)}) — showing the automatic result instead.`;
      const data = isTest(target) ? parseTestText(ex.text, target as Skill, title) : parseLibraryText(ex.text, target, title);
      return result(target, data, "rules", note);
    }
  }
  if (!ex.text.trim()) return NextResponse.json({ error: "No text found in the file. Scanned PDFs need AI conversion." }, { status: 400 });
  const data = isTest(target) ? parseTestText(ex.text, target as Skill, title) : parseLibraryText(ex.text, target, title);
  return result(target, data, "rules", wantAi ? "AI isn't connected yet — this is the automatic result." : undefined);
}
