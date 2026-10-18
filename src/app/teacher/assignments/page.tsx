import Link from "next/link";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { CalendarClock, ClipboardList, Lock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { studentsFor } from "@/lib/staff";
import { fmtDateTime } from "@/lib/dates";
import { Badge, Card, EmptyState, LinkButton, PageHeader, Table, Tabs, Td } from "@/components/ui";

export const metadata = { title: "Assignments & mocks" };

export default async function AssignmentsPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const u = await requireUser(["teacher", "admin"]);
  const sp = await searchParams;
  const view = sp.v === "archived" ? "archived" : sp.v === "mocks" ? "mocks" : "active";
  const db = await getDb();
  const ids = (await studentsFor(u)).map((s) => s.id);
  const visibleAsg =
    u.role === "admin"
      ? undefined
      : ids.length
        ? inArray(
            schema.assignments.id,
            db.select({ id: schema.assignmentStudents.assignmentId }).from(schema.assignmentStudents).where(inArray(schema.assignmentStudents.studentId, ids)),
          )
        : eq(schema.assignments.createdBy, u.id);
  const rows = await db
    .select({
      a: schema.assignments,
      total: sql<number>`(select count(*)::int from ${schema.assignmentStudents} s where s.assignment_id = ${schema.assignments.id})`,
      done: sql<number>`(select count(*)::int from ${schema.assignmentStudents} s where s.assignment_id = ${schema.assignments.id} and s.status in ('submitted','reviewed'))`,
      started: sql<number>`(select count(*)::int from ${schema.assignmentStudents} s where s.assignment_id = ${schema.assignments.id} and s.status = 'started')`,
    })
    .from(schema.assignments)
    .where(and(visibleAsg, eq(schema.assignments.archived, view === "archived"), view === "mocks" ? eq(schema.assignments.kind, "exam_mock") : undefined))
    .orderBy(desc(schema.assignments.createdAt))
    .limit(200);
  const now = Date.now();
  return (
    <div>
      <PageHeader
        eyebrow="Teaching"
        title="Assignments & exam mocks"
        subtitle="Track who hasn’t started, who is in progress, who submitted and who missed the deadline."
        action={
          <>
            <LinkButton href="/teacher/assignments/new?kind=exam_mock" variant="outline">
              <Lock size={15} /> Schedule exam mock
            </LinkButton>
            <LinkButton href="/teacher/assignments/new">New assignment</LinkButton>
          </>
        }
      />
      <Tabs
        active={view}
        items={[
          { key: "active", href: "/teacher/assignments", label: "Active" },
          { key: "mocks", href: "/teacher/assignments?v=mocks", label: "Exam mocks" },
          { key: "archived", href: "/teacher/assignments?v=archived", label: "Archived" },
        ]}
      />
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table head={["Assignment", "Type", "Scheduled", "Deadline", "Progress", ""]}>
            {rows.map(({ a, total, done, started }) => {
              const overdue = a.dueAt && +a.dueAt < now ? Number(total) - Number(done) : 0;
              return (
                <tr key={a.id}>
                  <Td>
                    <Link href={`/teacher/assignments/${a.id}`} className="font-semibold hover:text-red">
                      {a.title}
                    </Link>
                    <div className="text-[12px] text-muted">{a.items.length} section{a.items.length > 1 ? "s" : ""}</div>
                  </Td>
                  <Td>{a.kind === "exam_mock" ? <Badge tone="dark"><Lock size={11} /> Exam mock</Badge> : <Badge>Practice</Badge>}</Td>
                  <Td className="whitespace-nowrap text-muted">
                    {a.scheduledAt ? (
                      <span className="flex items-center gap-1">
                        <CalendarClock size={13} /> {fmtDateTime(a.scheduledAt)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-muted">{a.dueAt ? fmtDateTime(a.dueAt) : "—"}</Td>
                  <Td>
                    <div className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
                      <Badge tone="green">{done} done</Badge>
                      {Number(started) ? <Badge tone="blue">{started} in progress</Badge> : null}
                      {overdue ? <Badge tone="red">{overdue} overdue</Badge> : <Badge>{Number(total) - Number(done) - Number(started)} not started</Badge>}
                    </div>
                  </Td>
                  <Td>
                    <Link href={`/teacher/assignments/new?from=${a.id}`} className="text-[12.5px] font-semibold text-muted hover:text-ink">
                      Duplicate
                    </Link>
                  </Td>
                </tr>
              );
            })}
          </Table>
        </Card>
      ) : (
        <EmptyState icon={<ClipboardList size={22} />} title="No assignments here" body="Create one to send a test or schedule an exam mock." action={<LinkButton href="/teacher/assignments/new">New assignment</LinkButton>} />
      )}
    </div>
  );
}
