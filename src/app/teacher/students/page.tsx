import { Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { studentsFor } from "@/lib/staff";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { StudentsTable } from "@/components/students-table";

export const metadata = { title: "My students" };

export default async function TeacherStudents({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  const u = await requireUser(["teacher", "admin"]);
  const sp = await searchParams;
  let rows = await studentsFor(u, { q: sp.q });
  if (sp.f) rows = rows.filter((r) => r.flags.includes(sp.f!) || (sp.f === "writing" && r.pendingWriting));
  return (
    <div>
      <PageHeader eyebrow="Teaching" title="My students" subtitle={`${rows.length} student${rows.length === 1 ? "" : "s"}. Bands are the average of each student’s last three results.`} />
      <form className="mb-4 flex flex-wrap gap-2">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" type="search" aria-label="Search students" defaultValue={sp.q} placeholder="Name, student ID, group or phone" className="h-11 w-full rounded-2xl border border-line bg-card pl-10 pr-3 text-[14px] outline-none focus:border-ink" />
        </div>
        <select name="f" aria-label="Filter students" defaultValue={sp.f ?? ""} className="h-11 rounded-2xl border border-line bg-card px-3 text-[14px]">
          <option value="">All students</option>
          <option value="declining">Declining</option>
          <option value="inactive">Inactive 7d+</option>
          <option value="overdue">Overdue tasks</option>
          <option value="writing">Writing to review</option>
          <option value="no_plan">No plan</option>
        </select>
        <button className="h-11 rounded-2xl bg-ink px-5 text-[14px] font-semibold text-white">Filter</button>
      </form>
      {rows.length ? (
        <Card className="overflow-hidden">
          <StudentsTable rows={rows} showTeacher={u.role === "admin"} />
        </Card>
      ) : (
        <EmptyState title="No students found" body="Try another search." />
      )}
    </div>
  );
}
