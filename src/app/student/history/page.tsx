import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { ArrowRight, History as HistoryIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { categoryStats } from "@/lib/progress";
import { completePlanActivity } from "@/lib/plan";
import { scopeLabel } from "@/lib/tests/engine";
import { fmtDateTime, fmtDuration } from "@/lib/dates";
import { Badge, BandPill, Card, EmptyState, LinkButton, PageHeader, SkillIcon, Tabs, Table, Td, cx, skillTone } from "@/components/ui";
import { AccuracyBars } from "@/components/charts";

export const metadata = { title: "History of tests" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ skill?: string; task?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  const db = await getDb();
  if (sp.task) await completePlanActivity(u.id, "review", "history");
  const skill = ["listening", "reading", "writing"].includes(sp.skill ?? "") ? sp.skill : "all";
  const rows = await db
    .select({
      id: schema.attempts.id,
      skill: schema.attempts.skill,
      scope: schema.attempts.scope,
      mode: schema.attempts.mode,
      status: schema.attempts.status,
      band: schema.attempts.band,
      raw: schema.attempts.rawScore,
      max: schema.attempts.maxScore,
      submittedAt: schema.attempts.submittedAt,
      time: schema.attempts.timeSpentSec,
      n: schema.attempts.attemptNo,
      title: schema.tests.title,
    })
    .from(schema.attempts)
    .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
    .where(
      and(
        eq(schema.attempts.studentId, u.id),
        inArray(schema.attempts.status, ["submitted", "auto_submitted", "forfeited"]),
        ...(skill !== "all" ? [eq(schema.attempts.skill, skill as "reading")] : []),
      ),
    )
    .orderBy(desc(schema.attempts.submittedAt));
  const cats = await categoryStats(u.id);
  const mistakes = cats.filter((c) => c.total - c.correct > 0).sort((a, b) => b.total - b.correct - (a.total - a.correct));

  return (
    <div>
      <PageHeader
        eyebrow="Analysis"
        title="History of tests"
        subtitle="Every attempt you’ve made — open any of them to compare your answers with the key, see the evidence in the text and practise the question types you missed. Unlimited."
      />
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <Tabs
            active={skill!}
            items={[
              { key: "all", href: "/student/history", label: "All" },
              { key: "listening", href: "/student/history?skill=listening", label: "Listening" },
              { key: "reading", href: "/student/history?skill=reading", label: "Reading" },
              { key: "writing", href: "/student/history?skill=writing", label: "Writing" },
            ]}
          />
          {rows.length ? (
            <Card className="overflow-hidden">
              <Table head={["Test", "Type", "Result", "Band", "Time", "Date", ""]}>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <Td>
                      <Link href={`/student/history/${r.id}`} className="flex items-center gap-3">
                        <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-lg", r.skill === "listening" ? "bg-blue-50 text-listening" : r.skill === "reading" ? "bg-green-50 text-reading" : "bg-[#fbeee7] text-writing")}>
                          <SkillIcon skill={r.skill} className="h-4 w-4" />
                        </span>
                        <span>
                          <span className="block font-semibold">{r.title}</span>
                          <span className="block text-[12px] text-muted">
                            {scopeLabel({ skill: r.skill }, r.scope)} · attempt #{r.n}
                          </span>
                        </span>
                      </Link>
                    </Td>
                    <Td>
                      <Badge tone={r.mode === "mock" ? "dark" : r.mode === "drill" ? "red" : skillTone(r.skill)}>{r.mode === "mock" ? "Exam mock" : r.mode === "drill" ? "Drill" : r.mode === "exam" ? "Full test" : "Practice"}</Badge>
                    </Td>
                    <Td className="tabular">{r.status === "forfeited" ? <span className="text-red-600">Left (0)</span> : r.max ? `${r.raw}/${r.max}` : "—"}</Td>
                    <Td>
                      <BandPill band={r.status === "forfeited" ? 0 : r.band} size="sm" />
                    </Td>
                    <Td className="tabular text-muted">{r.time ? fmtDuration(r.time) : "—"}</Td>
                    <Td className="whitespace-nowrap text-muted">{fmtDateTime(r.submittedAt)}</Td>
                    <Td>
                      <Link href={`/student/history/${r.id}`} className="flex items-center gap-1 font-semibold text-ink hover:text-red">
                        Analyse <ArrowRight size={14} />
                      </Link>
                    </Td>
                  </tr>
                ))}
              </Table>
            </Card>
          ) : (
            <EmptyState icon={<HistoryIcon size={22} />} title="No attempts yet" body="Finished tests appear here with a full analysis." action={<LinkButton href="/student/tests">Go to tests</LinkButton>} />
          )}
        </div>
        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-1 text-[14px] font-bold">Your mistake bank</div>
            <p className="mb-4 text-[12.5px] text-muted">All wrong answers across your history, by question type. Tap one to practise it.</p>
            {mistakes.length ? (
              <div className="space-y-2">
                {mistakes.slice(0, 8).map((m) => (
                  <Link key={m.category} href={`/student/drills/${m.category}`} className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5 text-[13.5px] transition hover:border-red/40">
                    <span className="font-medium">{m.label}</span>
                    <span className="flex items-center gap-2">
                      <Badge tone="red">{m.total - m.correct} wrong</Badge>
                      <ArrowRight size={14} className="text-muted" />
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-muted">Nothing here yet.</p>
            )}
          </Card>
          {cats.length ? (
            <Card className="p-5">
              <div className="mb-3 text-[14px] font-bold">Accuracy overall</div>
              <AccuracyBars rows={cats.slice(0, 8).map((c) => ({ label: c.label, accuracy: c.accuracy, detail: `${c.correct}/${c.total}`, trend: c.trend }))} />
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
