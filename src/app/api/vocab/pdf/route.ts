import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { createElement as h } from "react";
import { apiUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { C, Cover, ensureFonts, Footer, uniText } from "@/lib/pdf/common";
import { fmtDate } from "@/lib/dates";

export const runtime = "nodejs";

/** Vocabulary units as a study PDF: words, definitions, translations, examples — no exercises. */
export async function GET(req: Request) {
  const u = await apiUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  ensureFonts();
  const slug = new URL(req.url).searchParams.get("unit");
  const db = await getDb();
  const units = (await db.select().from(schema.vocabUnits).where(eq(schema.vocabUnits.status, "published")).orderBy(asc(schema.vocabUnits.sort))).filter((x) => !slug || x.slug === slug);
  if (!units.length) return NextResponse.json({ error: "Unit not found" }, { status: 404 });
  const words = await db.select().from(schema.vocabWords).orderBy(asc(schema.vocabWords.sort));
  const title = slug ? units[0].title : "IELTS Vocabulary — 20 Topics";

  const doc = h(
    Document,
    { title, author: "Founders English School" },
    h(Cover, { title, subtitle: "IELTS Vocabulary", name: u.fullName, studentId: u.publicId, score: "Clean", date: fmtDate(new Date()) }),
    ...units.map((unit, ui) =>
      h(
        Page,
        { key: unit.id, size: "A4", style: { paddingTop: 44, paddingBottom: 56, paddingHorizontal: 44, fontFamily: "Geist", fontSize: 10, color: C.ink, lineHeight: 1.4 } },
        h(Text, { style: { fontSize: 8, letterSpacing: 2, color: C.red } }, `UNIT ${slug ? "" : ui + 1}`.trim()),
        h(Text, { style: { fontSize: 20, marginTop: 2 } }, uniText(unit.title)),
        h(Text, { style: { fontSize: 9.5, color: C.muted, marginTop: 3, marginBottom: 12 } }, uniText(unit.description)),
        ...words
          .filter((w) => w.unitId === unit.id)
          .map((w) =>
            h(
              View,
              { key: w.id, wrap: false, style: { borderTopWidth: 0.6, borderColor: C.line, paddingVertical: 7, flexDirection: "row", gap: 10 } },
              h(
                View,
                { style: { width: 120 } },
                h(Text, { style: { fontSize: 12.5 } }, uniText(w.word)),
                h(Text, { style: { fontSize: 8.5, color: C.muted } }, `${w.pos} · ${w.level}`),
              ),
              h(
                View,
                { style: { flex: 1 } },
                h(Text, null, uniText(w.definition)),
                h(Text, { style: { color: C.muted, marginTop: 2 } }, `“${uniText(w.example)}”`),
                w.collocations.length ? h(Text, { style: { fontSize: 8.5, color: "#2457C5", marginTop: 2 } }, uniText(w.collocations.join(" · "))) : null,
              ),
              h(
                View,
                { style: { width: 120 } },
                h(Text, null, uniText(w.uz)),
                h(Text, { style: { color: C.muted } }, uniText(w.ru)),
              ),
            ),
          ),
        h(Footer, { label: `Founders English School · ${unit.title}` }),
      ),
    ),
  );
  const buf = await renderToBuffer(doc as never);
  const name = slug ? `Founders vocabulary - ${units[0].title}.pdf` : "Founders IELTS vocabulary - 20 units.pdf";
  return new NextResponse(new Uint8Array(buf), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${name.replace(/[^\w &.-]/g, "")}"` },
  });
}
