import Link from "next/link";
import { Download, FileDown } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { studentsFor } from "@/lib/staff";
import { categoryStats, periodReport, type Period } from "@/lib/progress";
import { fmtDay } from "@/lib/dates";
import { Avatar, Badge, BandPill, Card, PageHeader, Stat, Table, Tabs, Td, buttonClass, cx } from "@/components/ui";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const u = await requireUser(["teacher", "admin"]);
  const sp = await searchParams;
  const period: Period = sp.p === "month" ? "month" : sp.p === "day" ? "day" : "week";
  const students = await studentsFor(u);
  const reports = await Promise.all(
    students.slice(0, 150).map(async (s) => {
      const [r, cats] = await Promise.all([periodReport(s.id, period), categoryStats(s.id)]);
      return { s, r, weakest: cats.find((c) => c.total >= 4 && c.accuracy < 0.65) ?? null };
    }),
  );
  const active = reports.filter((x) => x.r.testsDone > 0);
  const avg = (k: "listening" | "reading" | "writing") => {
    const xs = reports.map((x) => x.r.skills.find((s) => s.skill === k)?.current).filter((v): v is number => v !== null && v !== undefined);
    return xs.length ? (Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 2) / 2).toFixed(1) : "—";
  };
  const from = reports[0]?.r.from;
  const to = reports[0]?.r.to;
  const delta = (cur: number | null, prev: number | null) => (cur !== null && prev !== null ? cur - prev : null);

  return (
    <div>
      <PageHeader
        eyebrow="Teaching"
        title="Reports"
        subtitle={from ? `${fmtDay(from, { day: "numeric", month: "short" })} – ${fmtDay(to!, { day: "numeric", month: "short" })}, compared with the previous ${period}.` : "No students yet."}
        action={
          <a href={`/api/reports/group?period=${period}`} className={buttonClass("outline", "md")}>
            <FileDown size={16} /> Export CSV
          </a>
        }
      />
      <Tabs
        active={period}
        items={[
          { key: "day", href: "/teacher/reports?p=day", label: "Daily" },
          { key: "week", href: "/teacher/reports?p=week", label: "Weekly" },
          { key: "month", href: "/teacher/reports?p=month", label: "Monthly" },
        ]}
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-5">
          <Stat label="Active students" value={`${active.length}/${students.length}`} />
        </Card>
        <Card className="p-5">
          <Stat label="Tests completed" value={reports.reduce((a, x) => a + x.r.testsDone, 0)} />
        </Card>
        <Card className="p-5">
          <Stat label="Avg Listening" value={avg("listening")} />
        </Card>
        <Card className="p-5">
          <Stat label="Avg Reading" value={avg("reading")} />
        </Card>
        <Card className="p-5">
          <Stat label="Avg Writing" value={avg("writing")} />
        </Card>
      </div>
      <Card className="overflow-hidden">
        <Table head={["Student", "Tests", "Listening", "Reading", "Writing", "Plan tasks", "Recommended next step", ""]}>
          {reports.map(({ s, r, weakest }) => (
            <tr key={s.id}>
              <Td>
                <Link href={`/teacher/students/${s.id}`} className="flex items-center gap-2.5">
                  <Avatar name={s.fullName} size={30} />
                  <span className="font-semibold">{s.fullName}</span>
                </Link>
              </Td>
              <Td className="tabular">{r.testsDone}</Td>
              {r.skills.map((k) => {
                const d = delta(k.current, k.previous);
                return (
                  <Td key={k.skill}>
                    <span className="flex items-center gap-1.5">
                      <BandPill band={k.current} size="sm" />
                      {d !== null && d !== 0 ? <span className={cx("text-[11.5px] font-bold", d > 0 ? "text-green" : "text-red-600")}>{d > 0 ? `+${d.toFixed(1)}` : d.toFixed(1)}</span> : null}
                    </span>
                  </Td>
                );
              })}
              <Td className="tabular text-muted">{r.tasksTotal ? `${r.tasksDone}/${r.tasksTotal}` : "—"}</Td>
              <Td className="max-w-[260px] text-[12.5px]">
                {r.testsDone === 0 ? <Badge tone="amber">No activity — send a reminder</Badge> : weakest ? `Drill ${weakest.label} (${Math.round(weakest.accuracy * 100)}%)` : "Move up: full test under exam timing"}
              </Td>
              <Td>
                <a href={`/api/reports/student/${s.id}?period=${period}`} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-muted hover:text-ink">
                  <Download size={13} /> PDF
                </a>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
