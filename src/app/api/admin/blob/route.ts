import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { apiUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

/*
 * Direct-to-storage uploads (audio, images, PDFs, videos) for admins and content managers.
 * The browser uploads straight to Vercel Blob with a short-lived token issued here,
 * so large listening MP3s don't hit the serverless request-size limit.
 * Requires BLOB_READ_WRITE_TOKEN (Vercel → Storage → Blob → connect to project).
 */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const u = await apiUser(["admin", "content_manager"]);
        if (!u) throw new Error("Not allowed");
        await audit(u.id, "media.upload", "media", pathname);
        return {
          allowedContentTypes: ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav", "audio/ogg", "audio/aac", "image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm", "application/pdf"],
          maximumSizeInBytes: 300 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: 400 });
  }
}
