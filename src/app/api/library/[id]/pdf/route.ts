import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { apiUser } from "@/lib/auth";
import { freeLibraryIds, isVip } from "@/lib/tier";
import { getDb, schema } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { libraryPdf } from "@/lib/pdf/library-pdf";

export const runtime = "nodejs";

/** Study sheet for a library item. */
export async function GET(req: Request, ctx: RouteContext<"/api/library/[id]/pdf">) {
  const u = await apiUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const db = await getDb();
  const [it] = await db.select().from(schema.libraryItems).where(eq(schema.libraryItems.id, id));
  const live = it && (it.status === "published" || (it.status === "scheduled" && !!it.publishAt && it.publishAt <= new Date()));
  if (it && u.role === "student" && !isVip(u) && !(await freeLibraryIds()).has(it.id)) return NextResponse.json({ error: "This is part of VIP." }, { status: 403 });
  if (!it || (!live && u.role === "student")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const buf = await renderToBuffer(libraryPdf(it, { name: u.fullName, id: u.publicId }, fmtDate(new Date())) as never);
  const name = `Founders Library - ${it.title} - Study sheet.pdf`.replace(/[^\w &.,-]/g, "").replace(/\s+/g, " ");
  return new NextResponse(new Uint8Array(buf), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}"`, "cache-control": "private, no-store" },
  });
}
