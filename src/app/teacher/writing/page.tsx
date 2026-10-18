import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { PenLine } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { pendingWritingAttempts, studentsFor } from "@/lib/staff";
import { fmtDateTime, relTime } from "@/lib/dates";
import { scopeLabel } from "@/lib/tests/engine";
import { Avatar, Badge, BandPill, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Writing reviews" };

export default async function WritingQueue() {
  const u = await requireUser(["teacher", "admin"]);
  const students = await studentsFor(u);
  const ids = students.map((s) => s.id);
  const pending = await pendingWritingAttempts(ids);
  const db = await getDb();
  const reviewed = ids.length
    ? await db
        .select({ wa: schema.writingAssessments, title: schema.tests.title, studentId: schema.attempts.studentId })
        .from(schema.writingAssessments)
        .innerJoin(schema.attempts, eq(schema.attempts.id, schema.writingAssessments.attemptId))
        .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
        .where(and(inArray(schema.attempts.studentId, ids), eq(schema.writingAssessments.source, "teacher")))
        .orderBy(desc(schema.writingAssessments.createdAt))
        .limit(20)
    : [];
  const name = (id: string) => students.find((s) => s.id === id)?.fullName ?? "Student";
  return (
    <div>
      <PageHeader eyebrow="Teaching" title="Writing reviews" subtitle="Assess Task Achievement/Response, Coherence & Cohesion, Lexical Resource and Grammar. Your grade is stored separately from any AI estimate." />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title={`Waiting for you (${pending.length})`} subtitle="Oldest first" />
          <div className="p-2">
            {pending.length ? (
              pending.map((p) => (
                <Link key={p.id} href={`/teacher/writing/${p.id}`} className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-paper">
                  <Avatar name={name(p.studentId)} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-semibold">{name(p.studentId)}</div>
                    <div className="text-[12.5px] text-muted">
                      {p.title} · {scopeLabel({ skill: "writing" }, p.scope)}
                    </div>
                  </div>
                  <span className="text-[12px] text-muted">{p.submittedAt ? relTime(p.submittedAt) : ""}</span>
                  <Badge tone="red">Assess</Badge>
                </Link>
              ))
            ) : (
              <EmptyState icon={<PenLine size={22} />} title="All caught up" body="New writing submissions will appear here." />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Recently assessed" />
          <div className="divide-y divide-line px-5 pb-3">
            {reviewed.map(({ wa, title, studentId }) => (
              <Link key={wa.id} href={`/teacher/writing/${wa.attemptId}`} className="flex items-center justify-between py-2.5 text-[13px] hover:text-red">
                <span>
                  <b>{name(studentId)}</b> · {title} · Task {wa.taskNumber}
                  <span className="block text-[11.5px] text-muted">{fmtDateTime(wa.createdAt)}</span>
                </span>
                <BandPill band={wa.band} size="sm" />
              </Link>
            ))}
            {!reviewed.length ? <div className="py-6 text-center text-[13px] text-muted">Nothing yet.</div> : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
