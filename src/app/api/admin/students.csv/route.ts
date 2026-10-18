import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { studentsFor } from "@/lib/staff";
import { balance } from "@/lib/points";
import { toCsv } from "@/lib/csv";
import { audit } from "@/lib/audit";

export async function GET(req: Request) {
  const u = await apiUser(["admin"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  let rows = await studentsFor(u, { q: sp.get("q") ?? undefined, teacherId: sp.get("t") ?? undefined });
  if (sp.get("type") === "founders") rows = rows.filter((r) => r.isFounders);
  if (sp.get("type") === "external") rows = rows.filter((r) => !r.isFounders);
  if (sp.get("s")) rows = rows.filter((r) => r.status === sp.get("s"));
  const out = await Promise.all(
    rows.map(async (r) => ({
      "Student ID": r.publicId,
      "Full name": r.fullName,
      Phone: r.phone ?? "",
      Teacher: r.teacherName ?? "",
      Group: r.groupName ?? "",
      Type: r.isFounders ? "Founders" : "External",
      Status: r.status,
      "Target band": r.targetBand ?? "",
      Listening: r.bands.listening ?? "",
      Reading: r.bands.reading ?? "",
      Writing: r.bands.writing ?? "",
      Attempts: r.attempts,
      "Plan tasks done": r.planDone,
      "Plan tasks due": r.planDue,
      IELTSPoints: await balance(r.id),
      "Last active": r.lastActiveAt ? r.lastActiveAt.toISOString() : "",
      Registered: r.createdAt.toISOString(),
    })),
  );
  await audit(u.id, "student.export", "user", null, { count: out.length });
  return new NextResponse(toCsv(out), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="founders-students-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
