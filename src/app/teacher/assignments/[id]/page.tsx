import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { studentsFor } from "@/lib/staff";
import { overallBand, scopeLabel } from "@/lib/tests/engine";
import { fmtDateTime } from "@/lib/dates";
import { Avatar, Badge, BandPill, Button, Card, Notice, PageHeader, Table, Td } from "@/components/ui";
import { archiveAssignment, remindAssignment } from "../actions";

export const metadata = { title: "Assignment" };

export default async function AssignmentDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; reminded?: string }> }) {
  const u = await requireUser(["teacher", "admin"]);
  const { id } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const [a] = await db.select().from(schema.assignments).where(eq(schema.assignments.id, id));
  if (!a) notFound();
  const visible = await studentsFor(u);
  const links = (await db.select().from(schema.assignmentStudents).where(eq(schema.assignmentStudents.assignmentId, id))).filter((l) => u.role === "admin" || visible.some((s) => s.id === l.studentId));
  if (!links.length && u.role !== "admin" && a.createdBy !== u.id) notFound();
  const sids = links.map((l) => l.studentId);
  const students = sids.length ? await db.select().from(schema.users).where(inArray(schema.users.id, sids)) : [];
  const atts = sids.length ? await db.select().from(schema.attempts).where(and(eq(schema.attempts.assignmentId, id), inArray(schema.attempts.studentId, sids))) : [];
  const tests = await db.select().from(schema.tests).where(inArray(schema.tests.id, a.items.map((i) => i.testId)));
  const now = Date.now();

  return (
    <div>
      <Link href="/teacher/assignments" className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
        <ChevronLeft size={15} /> Assignments
      </Link>
      <PageHeader
        eyebrow={a.kind === "exam_mock" ? "Exam mock" : "Practice assignment"}
        title={a.title}
        subtitle={`${a.items.map((i) => `${tests.find((t) => t.id === i.testId)?.title ?? "Test"} (${scopeLabel({ skill: tests.find((t) => t.id === i.testId)?.skill ?? "reading" }, i.scope)})`).join(" → ")}`}
        action={
          <>
            <form action={remindAssignment}>
              <input type="hidden" name="id" value={id} />
              <Button variant="outline">Remind unfinished</Button>
            </form>
            <form action={archiveAssignment}>
              <input type="hidden" name="id" value={id} />
              <Button variant="ghost">{a.archived ? "Restore" : "Archive"}</Button>
            </form>
          </>
        }
      />
      {sp.created ? <Notice tone="green" title="Assigned" className="mb-4">Students were notified{a.kind === "exam_mock" ? " and the mock is on their calendar" : ""}.</Notice> : null}
      {sp.reminded ? <Notice tone="blue" title={`Reminder sent to ${sp.reminded} student(s)`} className="mb-4" /> : null}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="p-4 text-[13px]">
          <div className="text-muted">Scheduled</div>
          <div className="font-semibold">{fmtDateTime(a.scheduledAt)}</div>
        </Card>
        <Card className="p-4 text-[13px]">
          <div className="text-muted">Opens</div>
          <div className="font-semibold">{fmtDateTime(a.opensAt)}</div>
        </Card>
        <Card className="p-4 text-[13px]">
          <div className="text-muted">Closes</div>
          <div className="font-semibold">{fmtDateTime(a.dueAt)}</div>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <Table head={["Student", "Status", ...a.items.map((i) => tests.find((t) => t.id === i.testId)?.skill ?? "Test"), ...(a.items.length > 1 ? ["Overall"] : [])]}>
          {links.map((l) => {
            const s = students.find((x) => x.id === l.studentId);
            const overdue = a.dueAt && +a.dueAt < now && !["submitted", "reviewed"].includes(l.status);
            const bands = a.items.map((it) => {
              const at = atts.filter((x) => x.studentId === l.studentId && x.testId === it.testId).sort((p, q) => +q.startedAt - +p.startedAt)[0];
              return at;
            });
            return (
              <tr key={l.studentId}>
                <Td>
                  <Link href={`/teacher/students/${l.studentId}`} className="flex items-center gap-2.5">
                    <Avatar name={s?.fullName ?? "?"} size={30} />
                    <span className="font-semibold">{s?.fullName}</span>
                  </Link>
                </Td>
                <Td>
                  <Badge tone={overdue ? "red" : l.status === "submitted" || l.status === "reviewed" ? "green" : l.status === "started" ? "blue" : "neutral"}>{overdue ? "missed" : l.status}</Badge>
                </Td>
                {bands.map((at, i) => (
                  <Td key={i}>
                    {at ? (
                      <Link href={`/teacher/history/${at.id}`} className="inline-flex items-center gap-1">
                        {at.status === "in_progress" ? <Badge tone="blue">in progress</Badge> : <BandPill band={at.status === "forfeited" ? 0 : at.band} size="sm" />}
                        {at.status === "forfeited" ? <Badge tone="red">left</Badge> : null}
                      </Link>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </Td>
                ))}
                {a.items.length > 1 ? (
                  <Td>
                    <BandPill band={overallBand(bands.filter((b) => b && b.band !== null && b.status !== "in_progress").map((b) => (b!.status === "forfeited" ? 0 : Number(b!.band))))} size="sm" />
                  </Td>
                ) : null}
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
