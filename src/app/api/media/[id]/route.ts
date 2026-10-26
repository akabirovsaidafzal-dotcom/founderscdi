import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

/** Generated images stored in the database (used when no Blob storage is connected). Public, cached for a year. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^md_[a-z0-9]+$/i.test(id)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [f] = await db.select().from(schema.mediaFiles).where(eq(schema.mediaFiles.id, id));
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(f.data, "base64"), {
    headers: { "content-type": f.contentType, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
  });
}
