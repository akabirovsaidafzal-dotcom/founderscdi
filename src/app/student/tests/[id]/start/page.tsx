import { and, desc, eq, sql } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { AttemptError, checkAccess } from "@/lib/attempts";
import { VipRequired, assertCanStart } from "@/lib/tier";
import { VipLockCard } from "@/components/vip";
import { applyScope, countQuestions, parseScope, scopeDuration, scopeKey, scopeLabel, CATEGORY_LABEL, type Scope } from "@/lib/tests/engine";
import type { TestContent } from "@/lib/tests/types";
import { audioMissing } from "@/lib/cambridge";
import { ReadyScreen } from "@/components/exam/ready-screen";
import { Card, LinkButton } from "@/components/ui";

export const metadata = { title: "Ready to start?" };

export default async function StartPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ scope?: string; assignment?: string; group?: string }> }) {
  const u = await requireUser(["student"]);
  const { id } = await params;
  const sp = await searchParams;
  const db = await getDb();
  try {
    const { test: t, assignment } = await checkAccess(u.id, id, sp.assignment ?? null);
    await assertCanStart(u, t, { assignment, scopeKind: sp.group ? "questions" : "full" });
  } catch (e) {
    if (e instanceof VipRequired) return <VipLockCard title="This is a VIP test" />;
    if (e instanceof AttemptError)
      return (
        <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
          <div className="font-display text-[20px] font-extrabold">Not available</div>
          <p className="mt-2 text-[14px] text-muted">{e.message}</p>
          <LinkButton href="/student/tests" className="mt-5" variant="dark">
            Back to tests
          </LinkButton>
        </Card>
      );
    throw e;
  }
  const [test] = await db.select().from(schema.tests).where(eq(schema.tests.id, id));
  if (!test?.currentVersionId) notFound();
  // old Speaking drafts stay in the bank but are never offered to students
  if ((test.skill as string) === "speaking") redirect("/student/world");
  const [v] = await db.select().from(schema.testVersions).where(eq(schema.testVersions.id, test.currentVersionId));
  const content = v.content as TestContent;
  if (audioMissing(content))
    return (
      <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
        <div className="font-display text-[20px] font-extrabold">Audio coming soon</div>
        <p className="mt-2 text-[14px] text-muted">The recording for this listening test hasn’t been added yet. Try the Reading or Writing paper meanwhile.</p>
        <LinkButton href={test.kind === "cambridge" ? "/student/cambridge" : "/student/tests"} className="mt-5" variant="dark">
          Back to tests
        </LinkButton>
      </Card>
    );
  let scope: Scope = parseScope(sp.scope);
  if (sp.group) {
    // focused practice on one question group of a real test (used by drills)
    const g = content.parts.flatMap((p) => p.groups).find((x) => x.id === sp.group);
    if (g) scope = { kind: "questions", questionIds: g.questions.map((q) => q.id), label: g.category };
  }
  const scoped = applyScope(content, scope);
  const [live] = await db
    .select()
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, u.id), eq(schema.attempts.testId, id), eq(schema.attempts.scopeKey, scopeKey(scope)), eq(schema.attempts.status, "in_progress")))
    .orderBy(desc(schema.attempts.startedAt))
    .limit(1);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, u.id), eq(schema.attempts.testId, id)));

  return (
    <ReadyScreen
      testId={id}
      title={test.title}
      skill={test.skill}
      scope={scope}
      scopeName={scope.kind === "questions" ? `Focus: ${CATEGORY_LABEL[scope.label ?? ""] ?? "practice"}` : scopeLabel(content, scope)}
      minutes={scopeDuration(content, scope)}
      questions={countQuestions(scoped)}
      parts={scoped.parts.map((p) => p.passage?.title ?? p.title)}
      assignmentId={sp.assignment ?? null}
      resumeId={live && new Date(live.deadlineAt).getTime() > Date.now() ? live.id : null}
      previousAttempts={Number(n)}
      isMock={Boolean(sp.assignment)}
    />
  );
}
