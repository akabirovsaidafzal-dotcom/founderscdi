import type { LibraryExtras } from "@/lib/db/schema";

/** A library item ready to import (the JSON the converter downloads and the library importer reads). */
export type LibraryDraft = {
  kind: "article" | "video" | "podcast" | "essay";
  title: string;
  summary: string;
  body: string;
  url: string;
  level: string;
  band: number | null;
  minutes: number | null;
  skills: string[];
  status: "draft" | "published";
  extras: LibraryExtras;
};

const SKILLS: Record<LibraryDraft["kind"], string[]> = { article: ["reading"], essay: ["writing"], podcast: ["listening"], video: ["listening"] };

/** Rule-based: title from the first line, summary from the first sentences, reading time from word count. */
export function parseLibraryText(text: string, kind: LibraryDraft["kind"], fallbackTitle: string): LibraryDraft {
  const lines = text.split("\n").map((l) => l.trim());
  const first = lines.find(Boolean) ?? "";
  const title = first.length > 3 && first.length < 120 && !/[.!?]$/.test(first) ? first : fallbackTitle;
  const body = (title === first ? lines.slice(lines.indexOf(first) + 1) : lines).join("\n").trim();
  const sentences = body.replace(/\s+/g, " ").match(/[^.!?]+[.!?]/g) ?? [];
  const words = body.split(/\s+/).filter(Boolean).length;
  const url = /(https?:\/\/[^\s)"'<>]+)/.exec(text)?.[1] ?? "";
  const timeline = [...body.matchAll(/^\(?(\d{1,2}:\d{2}(?::\d{2})?)\)?\s*[-–—]?\s*(.{3,80})$/gm)].slice(0, 20).map((m) => ({ t: m[1], label: m[2].trim() }));
  return {
    kind,
    title,
    summary: sentences.slice(0, 2).map((s) => s.trim()).join(" ").slice(0, 300),
    body,
    url,
    level: "B2",
    band: null,
    minutes: kind === "article" || kind === "essay" ? Math.max(1, Math.round(words / 200)) : null,
    skills: SKILLS[kind],
    status: "draft",
    extras: timeline.length ? { timeline } : {},
  };
}

export function libraryIssues(d: LibraryDraft) {
  const out: { level: "error" | "warning"; where: string; message: string; fix: string }[] = [];
  if (!d.title.trim()) out.push({ level: "error", where: "Title", message: "No title.", fix: "Add a title in the JSON." });
  if (!d.body.trim() && !d.url) out.push({ level: "error", where: "Content", message: "No text and no link.", fix: "Add the body text or a URL." });
  if ((d.kind === "video" || d.kind === "podcast") && !d.url) out.push({ level: "warning", where: "Link", message: "No video/audio link.", fix: "Add the URL before importing." });
  if (!d.summary.trim()) out.push({ level: "warning", where: "Summary", message: "No summary.", fix: "Add one or two sentences." });
  if (!d.extras.quiz?.length) out.push({ level: "warning", where: "Study pack", message: "No quiz or vocabulary yet.", fix: "Use “Improve with AI” to add them." });
  return out;
}
