import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { newId } from "@/lib/ids";

/** Development fallback when Blob storage isn't configured: saves into /public/uploads. */
export async function POST(req: Request) {
  if (process.env.VERCEL) return NextResponse.json({ error: "Connect Vercel Blob storage to upload files in production." }, { status: 501 });
  const u = await apiUser(["admin", "content_manager"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (!/^(audio|image|video)\/|application\/pdf/.test(file.type)) return NextResponse.json({ error: "Only audio, image, video or PDF files." }, { status: 400 });
  const ext = path.extname(file.name).toLowerCase();
  if (![".mp3", ".m4a", ".wav", ".ogg", ".aac", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm", ".pdf"].includes(ext))
    return NextResponse.json({ error: "This file type isn't allowed." }, { status: 400 });
  const name = `${newId("up")}${ext}`;
  const dir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/uploads/${name}` });
}
