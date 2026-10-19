/*
 * Turns an uploaded file into plain text for the converter.
 * PDF → unpdf, Word (.docx) → mammoth, HTML → tag-stripped text, .txt/.md as is.
 */

export const CONVERT_TYPES = [".pdf", ".docx", ".html", ".htm", ".txt", ".md"] as const;
export const MAX_CONVERT_BYTES = 4 * 1024 * 1024;

export type Extracted = { text: string; kind: "pdf" | "docx" | "html" | "text"; pdf?: Uint8Array };

export function extOf(name: string) {
  const m = /\.[a-z0-9]+$/i.exec(name);
  return m ? m[0].toLowerCase() : "";
}

export async function extractText(file: File): Promise<Extracted> {
  const ext = extOf(file.name);
  const buf = new Uint8Array(await file.arrayBuffer());
  if (ext === ".pdf") {
    const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
    const doc = await getDocumentProxy(buf.slice());
    const { text } = await pdfText(doc, { mergePages: false });
    return { text: tidy((text as string[]).join("\n\n")), kind: "pdf", pdf: buf };
  }
  if (ext === ".docx") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
    return { text: tidy(value), kind: "docx" };
  }
  const raw = new TextDecoder("utf-8").decode(buf);
  if (ext === ".html" || ext === ".htm") return { text: tidy(htmlToText(raw)), kind: "html" };
  return { text: tidy(raw), kind: "text" };
}

export function htmlToText(html: string) {
  return decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|li|tr|table|section|article|blockquote)>/gi, "\n\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<t[dh][^>]*>/gi, " | ")
      .replace(/<[^>]+>/g, " "),
  );
}

function decodeEntities(s: string) {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…" };
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return named[e.toLowerCase()] ?? m;
  });
}

function tidy(s: string) {
  return s
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
