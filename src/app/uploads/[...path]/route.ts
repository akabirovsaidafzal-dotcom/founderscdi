import fs from "node:fs/promises";
import path from "node:path";
import { uploadsDir } from "@/lib/uploads";

/*
 * Visitors get /uploads/… straight from nginx. This route exists for next/image: its optimizer
 * fetches local images from the Next server itself, which otherwise has no /uploads and answered 404,
 * so uploaded pictures shown through <Image> never appeared.
 */
const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  // only plain file names, no folders or dot-dot
  if (parts.length !== 1 || !/^[\w.-]+$/.test(parts[0]) || parts[0].startsWith(".")) return new Response("Not found", { status: 404 });
  const type = TYPES[path.extname(parts[0]).toLowerCase()];
  if (!type) return new Response("Not found", { status: 404 });
  try {
    const body = await fs.readFile(path.join(uploadsDir(), parts[0]));
    return new Response(new Uint8Array(body), {
      headers: { "content-type": type, "cache-control": "public, max-age=2592000", "x-content-type-options": "nosniff", ...(type === "image/svg+xml" ? { "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}) },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
