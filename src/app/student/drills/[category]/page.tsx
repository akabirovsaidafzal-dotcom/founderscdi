import Link from "next/link";
import { and, asc, eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ArrowRight, Lightbulb, Play } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { CATEGORY_LABEL } from "@/lib/tests/engine";
import { CATEGORY_TIP } from "@/lib/tests/analysis";
import type { TestContent } from "@/lib/tests/types";
import { categoryStats } from "@/lib/progress";
import { Badge, BandPill, Card, PageHeader, buttonClass, cx } from "@/components/ui";

export const metadata = { title: "Focus drill" };

export default async function DrillPage({ params, searchParams }: { params: Promise<{ category: string }>; searchParams: Promise<{ task?: string; from?: string }> }) {
  const u = await requireUser(["student"]);
  const { category } = await params;
  if (!CATEGORY_LABEL[category]) notFound();
  await searchParams;
  const db = await getDb();

  const drills = await db
    .select({ id: schema.tests.id, title: schema.tests.title, durationMin: schema.testVersions.durationMin, count: schema.testVersions.questionCount })
    .from(schema.tests)
    .innerJoin(schema.testVersions, eq(schema.testVersions.id, schema.tests.currentVersionId))
    .where(and(eq(schema.tests.kind, "drill"), eq(schema.tests.status, "published"), sql`${schema.tests.tags} @> ${JSON.stringify([category])}::jsonb`))
    .orderBy(asc(schema.tests.number));

  // Real-test question groups of this type (unlimited supply as the bank grows)
  const versions = await db
    .select({ testId: schema.tests.id, title: schema.tests.title, number: schema.tests.number, skill: schema.tests.skill, content: schema.testVersions.content })
    .from(schema.tests)
    .innerJoin(schema.testVersions, eq(schema.testVersions.id, schema.tests.currentVersionId))
    .where(
      and(
        eq(schema.tests.kind, "test"),
        eq(schema.tests.status, "published"),
        eq(schema.tests.visibility, "practice"),
        sql`${schema.testVersions.questionTypes} @> ${JSON.stringify([category])}::jsonb`,
      ),
    )
    .orderBy(asc(schema.tests.skill), asc(schema.tests.number));
  const done = await db
    .select({ testId: schema.attempts.testId, scopeKey: schema.attempts.scopeKey, band: schema.attempts.band, id: schema.attempts.id, raw: schema.attempts.rawScore, max: schema.attempts.maxScore })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, u.id), eq(schema.attempts.mode, "drill")));

  const groups = versions.flatMap((v) => {
    const c = v.content as TestContent;
    return c.parts.flatMap((p) =>
      p.groups
        .filter((g) => g.category === category)
        .map((g) => {
          const key = `qs:${g.questions.map((q) => q.id).join(",")}`;
          const prev = done.filter((d) => d.testId === v.testId && d.scopeKey === key);
          return { testId: v.testId, title: v.title, skill: v.skill, part: p.passage?.title ?? `Part ${p.number}`, groupId: g.id, n: g.questions.length, prev };
        }),
    );
  });
  const fresh = groups.filter((g) => !g.prev.length);
  const list = [...fresh, ...groups.filter((g) => g.prev.length)].slice(0, 12);
  const stat = (await categoryStats(u.id)).find((c) => c.category === category);

  return (
    <div>
      <PageHeader
        eyebrow="Focus drill"
        title={CATEGORY_LABEL[category]}
        subtitle="Short, targeted practice on one question type — every answer comes with an explanation so you understand the pattern, not just the key."
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <Card className="flex gap-4 p-5">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber">
              <Lightbulb size={20} />
            </div>
            <div>
              <div className="text-[14px] font-bold">The rule that fixes most mistakes</div>
              <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{CATEGORY_TIP[category]}</p>
            </div>
          </Card>

          {drills.length ? (
            <div>
              <h2 className="mb-3 font-display text-[18px] font-extrabold">Guided drills</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {drills.map((d) => {
                  const att = done.filter((x) => x.testId === d.id);
                  const last = att.at(-1);
                  return (
                    <Card key={d.id} className="flex flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold">{d.title.replace(/^.*?—\s*/, "")}</div>
                        {last ? <Badge tone="green">{last.raw}/{last.max}</Badge> : <Badge tone="red">New</Badge>}
                      </div>
                      <div className="mt-1 text-[12.5px] text-muted">
                        {d.count} questions · {d.durationMin} min · with explanations{att.length ? ` · ${att.length} attempt${att.length > 1 ? "s" : ""}` : ""}
                      </div>
                      <div className="mt-4 flex gap-2">
                        <Link href={`/student/tests/${d.id}/start?scope=full`} className={buttonClass("primary", "sm")}>
                          <Play size={13} fill="currentColor" /> {att.length ? "Practise again" : "Start drill"}
                        </Link>
                        {last ? (
                          <Link href={`/student/history/${last.id}`} className={buttonClass("ghost", "sm")}>
                            Review
                          </Link>
                        ) : null}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div>
            <h2 className="mb-1 font-display text-[18px] font-extrabold">From real tests</h2>
            <p className="mb-3 text-[13px] text-muted">{groups.length} question sets of this type in the test bank — new ones first.</p>
            <div className="grid gap-2">
              {list.map((g) => (
                <Link
                  key={`${g.testId}-${g.groupId}`}
                  href={`/student/tests/${g.testId}/start?group=${g.groupId}`}
                  className="group flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 transition hover:border-red/40"
                >
                  <Badge tone={g.skill === "listening" ? "listening" : "reading"} className="capitalize">
                    {g.skill}
                  </Badge>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{g.part}</span>
                    <span className="block text-[12px] text-muted">
                      {g.title} · {g.n} questions{g.prev.length ? ` · done ${g.prev.length}×` : ""}
                    </span>
                  </span>
                  {g.prev.length ? <BandPill band={g.prev.at(-1)!.band} size="sm" /> : null}
                  <ArrowRight size={16} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-red" />
                </Link>
              ))}
            </div>
          </div>
        </div>
        <Card className={cx("h-fit p-5")}>
          <div className="text-[13px] font-semibold text-muted">Your accuracy</div>
          <div className="font-display tabular mt-1 text-[40px] font-extrabold leading-none">{stat ? `${Math.round(stat.accuracy * 100)}%` : "—"}</div>
          <div className="mt-1 text-[12.5px] text-muted">{stat ? `${stat.correct} of ${stat.total} correct across all tests` : "No data yet for this type."}</div>
          {stat?.trend !== null && stat?.trend !== undefined ? (
            <div className={cx("mt-3 text-[13px] font-semibold", stat.trend >= 0 ? "text-green" : "text-red-600")}>
              {stat.trend >= 0 ? "▲" : "▼"} {Math.abs(Math.round(stat.trend * 100))}% vs your earlier tests
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
