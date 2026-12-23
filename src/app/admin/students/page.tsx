import { FilePicker, SubmitButton } from "@/components/choice";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { Download, Search, Upload, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { studentsFor } from "@/lib/staff";
import { Button, Card, CardHeader, Field, Input, PageHeader, Select, buttonClass } from "@/components/ui";
import { StudentsTable } from "@/components/students-table";
import { createStudent, importStudents } from "../people-actions";
import { FlashNotice } from "@/components/flash-notice";

export const metadata = { title: "Students" };

export default async function AdminStudents({ searchParams }: { searchParams: Promise<{ q?: string; t?: string; type?: string; s?: string; new?: string }> }) {
  const u = await requireUser(["admin"]);
  const sp = await searchParams;
  const db = await getDb();
  const teachers = await db.select({ id: schema.users.id, name: schema.users.fullName }).from(schema.users).where(and(eq(schema.users.role, "teacher"), eq(schema.users.status, "active"))).orderBy(asc(schema.users.fullName));
  let rows = await studentsFor(u, { q: sp.q, teacherId: sp.t || undefined });
  if (sp.type === "founders") rows = rows.filter((r) => r.isFounders);
  if (sp.type === "external") rows = rows.filter((r) => !r.isFounders);
  if (sp.s) rows = rows.filter((r) => r.status === sp.s);
  const qs = new URLSearchParams(Object.entries({ q: sp.q ?? "", t: sp.t ?? "", type: sp.type ?? "", s: sp.s ?? "" }).filter(([, v]) => v)).toString();

  return (
    <div>
      <PageHeader
        eyebrow="People"
        title="Students"
        subtitle={`${rows.length} shown. Founders students and external users, with their teacher, bands and plan status.`}
        action={
          <>
            <a href={`/api/admin/students.csv?${qs}`} className={buttonClass("outline", "md")}>
              <Download size={16} /> Export CSV
            </a>
            <Link href="/admin/students?new=1" className={buttonClass("primary", "md")}>
              <UserPlus size={16} /> Add student
            </Link>
          </>
        }
      />
      <FlashNotice />
      {sp.new ? (
        <div className="mb-5 grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Add a student" />
            <form action={createStudent} className="grid gap-3 p-5 sm:grid-cols-2">
              <Field label="Full name" className="sm:col-span-2">
                <Input name="fullName" required placeholder="First and last name" />
              </Field>
              <Field label="Teacher">
                <Select name="teacherId">
                  <option value="">External (no teacher)</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Group">
                <Input name="groupName" placeholder="IELTS 7+ · Evening A" />
              </Field>
              <Field label="Phone">
                <Input name="phone" placeholder="+998 …" />
              </Field>
              <Field label="Password" hint="Leave empty to generate one">
                <Input name="password" />
              </Field>
              <div className="sm:col-span-2">
                <Button>Create student</Button>
              </div>
            </form>
          </Card>
          <Card>
            <CardHeader title="Bulk import (CSV / Excel → CSV)" subtitle="Columns: full name, teacher, group, phone, password (optional)" />
            <form action={importStudents} className="grid gap-3 p-5">
              <FilePicker name="file" accept=".csv,text/csv" required label="Choose a .csv file" />
              <SubmitButton pendingText="Importing…">
                <Upload size={15} /> Import students
              </SubmitButton>
              <p className="text-[12px] text-muted">Save as CSV UTF-8. Teacher: full name or staff ID.</p>
            </form>
          </Card>
        </div>
      ) : null}

      <form className="mb-4 flex flex-wrap gap-2">
        <div className="relative w-full sm:w-72">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" type="search" aria-label="Search students" defaultValue={sp.q} placeholder="Name, ID, group, phone" className="h-11 w-full rounded-2xl border border-line bg-card pl-10 pr-3 text-[14px] outline-none focus:border-ink" />
        </div>
        <select name="t" aria-label="Teacher" defaultValue={sp.t ?? ""} className="h-11 rounded-2xl border border-line bg-card px-3 text-[14px]">
          <option value="">All teachers</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <select name="type" aria-label="Student type" defaultValue={sp.type ?? ""} className="h-11 rounded-2xl border border-line bg-card px-3 text-[14px]">
          <option value="">Founders & external</option>
          <option value="founders">Founders students</option>
          <option value="external">External users</option>
        </select>
        <select name="s" aria-label="Status" defaultValue={sp.s ?? ""} className="h-11 rounded-2xl border border-line bg-card px-3 text-[14px]">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <button className="h-11 rounded-2xl bg-ink px-5 text-[14px] font-semibold text-white">Filter</button>
      </form>
      <Card className="overflow-hidden">
        <StudentsTable rows={rows} showTeacher />
      </Card>
    </div>
  );
}
