import { eq } from "drizzle-orm";
import { SessionGuard } from "@/components/session-guard";
import { notFound, redirect } from "next/navigation";
import { currentSid, requireUser } from "@/lib/auth";
import { TabGate } from "@/components/tab-lock";
import { getDb, schema } from "@/lib/db";
import { loadAttempt } from "@/lib/attempts";
import { getSettings } from "@/lib/settings";
import { scopeDuration } from "@/lib/tests/engine";
import type { Annotation, TestContent } from "@/lib/tests/types";
import { ExamRunner } from "@/components/exam/runner";

export const metadata = { title: "Exam in progress" };

/** Remove everything a student must not see during the test. */
function stripAnswers(c: TestContent): TestContent {
  return {
    ...c,
    parts: c.parts.map((p) => ({
      ...p,
      transcript: undefined,
      groups: p.groups.map((g) => ({
        ...g,
        questions: g.questions.map((q) => ({
          id: q.id,
          number: q.number,
          numbers: q.numbers,
          text: q.text,
          options: q.options,
          wordLimit: q.wordLimit,
          sameLine: q.sameLine,
          answer: Array.isArray(q.answer) ? q.answer.map(() => "") : "",
        })),
      })),
    })),
  };
}

export default async function ExamPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const u = await requireUser(["student"]);
  const { attemptId } = await params;
  const loaded = await loadAttempt(attemptId);
  if (!loaded || loaded.attempt.studentId !== u.id) notFound();
  const { attempt, test, content, full } = loaded;
  if (attempt.status !== "in_progress") redirect(`/student/history/${attempt.id}`);
  if (Date.now() > new Date(attempt.deadlineAt).getTime() + 90_000) redirect(`/student/history/${attempt.id}`);

  const db = await getDb();
  const s = await getSettings(db);

  // Exam mock: which section comes next?
  let next: { testId: string; title: string; skill: string; minutes: number; assignmentId: string } | null = null;
  let mockTitle: string | null = null;
  if (attempt.assignmentId) {
    const [a] = await db.select().from(schema.assignments).where(eq(schema.assignments.id, attempt.assignmentId));
    if (a?.kind === "exam_mock") {
      mockTitle = a.title;
      const idx = a.items.findIndex((i) => i.testId === attempt.testId);
      const it = a.items[idx + 1];
      if (it) {
        const [t] = await db.select().from(schema.tests).where(eq(schema.tests.id, it.testId));
        const [v] = t?.currentVersionId ? await db.select().from(schema.testVersions).where(eq(schema.testVersions.id, t.currentVersionId)) : [];
        if (t && v) next = { testId: t.id, title: t.title, skill: t.skill, minutes: scopeDuration(v.content as TestContent, it.scope), assignmentId: a.id };
      }
    }
  }

  const sid = await currentSid();
  return (
    <TabGate sid={sid} loginHref="/login">
    <ExamRunner
      attemptId={attempt.id}
      content={stripAnswers(content)}
      audioUrl={content.audioUrl ?? full.audioUrl ?? null}
      fullScope={attempt.scope.kind === "full"}
      mode={attempt.mode}
      title={test.title}
      candidate={{ name: u.fullName, id: u.publicId }}
      deadlineAt={new Date(attempt.deadlineAt).toISOString()}
      startedAt={new Date(attempt.startedAt).toISOString()}
      serverNow={Date.now()}
      initialAnswers={attempt.answers as Record<string, string | string[]>}
      initialAnnotations={attempt.annotations as Annotation[]}
      initialFlags={attempt.flags}
      requireFullscreen={s.exam.requireFullscreen}
      next={next}
      mockTitle={mockTitle}
      durationMin={scopeDuration(full, attempt.scope)}
    />
      <SessionGuard />
    </TabGate>
  );
}
