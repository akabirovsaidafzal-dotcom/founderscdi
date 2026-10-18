import { and, asc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { studentsFor } from "@/lib/staff";
import { PageHeader } from "@/components/ui";
import { AssignmentForm } from "./form";

export const metadata = { title: "New assignment" };

export default async function NewAssignment({ searchParams }: { searchParams: Promise<{ student?: string; from?: string; kind?: string }> }) {
  const u = await requireUser(["teacher", "admin"]);
  const sp = await searchParams;
  const db = await getDb();
  const tests = await db
    .select({ id: schema.tests.id, title: schema.tests.title, skill: schema.tests.skill, number: schema.tests.number, visibility: schema.tests.visibility })
    .from(schema.tests)
    .where(and(eq(schema.tests.status, "published"), eq(schema.tests.kind, "test")))
    .orderBy(asc(schema.tests.skill), asc(schema.tests.number));
  const students = (await studentsFor(u)).map((s) => ({ id: s.id, name: s.fullName, publicId: s.publicId, group: s.groupName }));
  let template: { kind: string; title: string; items: { testId: string }[]; note: string | null } | null = null;
  if (sp.from) {
    const [a] = await db.select().from(schema.assignments).where(eq(schema.assignments.id, sp.from));
    if (a) template = { kind: a.kind, title: a.title, items: a.items, note: a.note };
  }
  return (
    <div>
      <PageHeader eyebrow="Teaching" title={template ? "Duplicate assignment" : "New assignment"} subtitle="Assign a practice test, a single passage/part/task, or a restricted full exam mock with a date on the student’s calendar." />
      <AssignmentForm
        tests={tests}
        students={students}
        preselect={sp.student ? [sp.student] : []}
        initialKind={(template?.kind ?? sp.kind) === "exam_mock" ? "exam_mock" : "practice"}
        template={template}
      />
    </div>
  );
}
