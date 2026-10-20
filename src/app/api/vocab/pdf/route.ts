import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { apiUser } from "@/lib/auth";
import { freeVocabUnitIds, isVip } from "@/lib/tier";
import { getDb, schema } from "@/lib/db";
import { ensureFonts } from "@/lib/pdf/common";
import { vocabPdf } from "@/lib/pdf/vocab-pdf";

export const runtime = "nodejs";

/** Vocabulary study sheets (one unit or all units). */
export async function GET(req: Request) {
  const u = await apiUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  ensureFonts();
  const slug = new URL(req.url).searchParams.get("unit");
  const db = await getDb();
  const units = (await db.select().from(schema.vocabUnits).where(eq(schema.vocabUnits.status, "published")).orderBy(asc(schema.vocabUnits.sort))).filter((x) => !slug || x.slug === slug);
  if (!isVip(u)) {
    const free = await freeVocabUnitIds();
    for (let i = units.length - 1; i >= 0; i--) if (!free.has(units[i].id)) units.splice(i, 1);
    if (!units.length) return NextResponse.json({ error: "This topic is part of VIP." }, { status: 403 });
  }
  if (!units.length) return NextResponse.json({ error: "Unit not found" }, { status: 404 });
  const words = await db.select().from(schema.vocabWords).orderBy(asc(schema.vocabWords.sort));
  const title = slug ? units[0].title : "IELTS Vocabulary - 20 Topics";
  const allUnits = await db.select({ id: schema.vocabUnits.id }).from(schema.vocabUnits).where(eq(schema.vocabUnits.status, "published")).orderBy(asc(schema.vocabUnits.sort));

  const doc = vocabPdf({ units, words, allUnits, title, u });
  const buf = await renderToBuffer(doc as never);
  const name = slug ? `Founders Vocabulary - Unit ${allUnits.findIndex((x) => x.id === units[0].id) + 1} ${units[0].title} - Study sheet.pdf` : "Founders Vocabulary - All 20 units - Study sheets.pdf";
  return new NextResponse(new Uint8Array(buf), {
    headers: { "content-type": "application/pdf", "content-disposition": `${new URL(req.url).searchParams.get("inline") ? "inline" : "attachment"}; filename="${name.replace(/[^\w &.-]/g, "")}"` },
  });
}
