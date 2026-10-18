import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { studentsFor } from "@/lib/staff";
import { periodReport, type Period } from "@/lib/progress";
import { toCsv } from "@/lib/csv";

/** Group progress export (opens in Excel). */
export async function GET(req: Request) {
  const u = await apiUser(["teacher", "admin"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const p = new URL(req.url).searchParams.get("period");
  const period: Period = p === "month" ? "month" : p === "day" ? "day" : "week";
  const students = await studentsFor(u);
  const rows = await Promise.all(
    students.map(async (s) => {
      const r = await periodReport(s.id, period);
      const k = (x: string) => r.skills.find((y) => y.skill === x);
      return {
        "Student ID": s.publicId,
        Name: s.fullName,
        Teacher: s.teacherName ?? "",
        Group: s.groupName ?? "",
        "Tests done": r.testsDone,
        "Listening": k("listening")?.current ?? "",
        "Listening (prev)": k("listening")?.previous ?? "",
        "Reading": k("reading")?.current ?? "",
        "Reading (prev)": k("reading")?.previous ?? "",
        "Writing": k("writing")?.current ?? "",
        "Writing (prev)": k("writing")?.previous ?? "",
        "Plan tasks done": r.tasksDone,
        "Plan tasks due": r.tasksTotal,
        "Points earned": r.pointsEarned,
        From: r.from,
        To: r.to,
      };
    }),
  );
  return new NextResponse(toCsv(rows), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="founders-group-report-${period}.csv"` },
  });
}
