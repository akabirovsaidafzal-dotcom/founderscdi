import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { categoryStats, skillTrends } from "@/lib/progress";
import { CATEGORY_LABEL } from "@/lib/tests/engine";
import type { AttemptResult } from "@/lib/tests/types";
import { fmtDay, isoDay } from "@/lib/dates";
import { Badge, BandPill, Card, CardHeader, SkillIcon, cx, skillTone } from "./ui";
import { AccuracyBars, Legend } from "./charts";
import { BandLineChart } from "./band-chart";

const COLOR = { listening: "#2457C5", reading: "#12805C", writing: "#B4471A" } as const;

/** Shared by the student's Progress tracker and the teacher/admin student profile. */
export async function StudentProgressView({ studentId, targetBand, linkBase }: { studentId: string; targetBand: number | null; linkBase: "/student" | "/teacher" }) {
  const db = await getDb();
  const [trends, cats] = await Promise.all([skillTrends(studentId), categoryStats(studentId)]);
  const recent = await db
    .select({ id: schema.attempts.id, skill: schema.attempts.skill, result: schema.attempts.result, at: schema.attempts.submittedAt, title: schema.tests.title, mode: schema.attempts.mode })
    .from(schema.attempts)
    .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
    .where(and(eq(schema.attempts.studentId, studentId), inArray(schema.attempts.status, ["submitted", "auto_submitted"]), inArray(schema.attempts.skill, ["listening", "reading"])))
    .orderBy(desc(schema.attempts.submittedAt))
    .limit(12);
  const cols = [...recent].reverse();
  const matrixCats = [...new Set(cols.flatMap((c) => Object.keys((c.result as AttemptResult | null)?.byCategory ?? {})))].sort(
    (a, b) => (cats.find((x) => x.category === a)?.accuracy ?? 1) - (cats.find((x) => x.category === b)?.accuracy ?? 1),
  );

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Band trend by section"
          subtitle="Solid dots: full tests · hollow dots: single passages/parts (projected, half weight)"
          action={<Legend items={trends.map((t) => ({ label: t.skill[0].toUpperCase() + t.skill.slice(1), color: COLOR[t.skill] }))} />}
        />
        <div className="px-3 pb-4 pt-2 sm:px-5">
          <BandLineChart
            target={targetBand}
            series={trends.map((t) => ({
              key: t.skill,
              label: t.skill,
              color: COLOR[t.skill],
              points: t.points.map((p) => ({ x: new Date(p.at).getTime(), y: p.band, label: p.title, dashed: !p.full })),
            }))}
          />
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-3">
        {trends.map((t) => (
          <Card key={t.skill} id={t.skill} className="scroll-mt-24 p-5">
            <Badge tone={skillTone(t.skill)} className="capitalize">
              <SkillIcon skill={t.skill} className="h-3.5 w-3.5" /> {t.skill}
            </Badge>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[11.5px] text-muted">Current</div>
                <BandPill band={t.current} />
              </div>
              <div>
                <div className="text-[11.5px] text-muted">Latest</div>
                <BandPill band={t.latest} />
              </div>
              <div>
                <div className="text-[11.5px] text-muted">Best</div>
                <BandPill band={t.best} />
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-paper p-3">
              {t.growth ? (
                <>
                  <div className={cx("font-display text-[22px] font-extrabold", t.growth.value > 0 ? "text-green" : t.growth.value < 0 ? "text-red-600" : "text-ink")}>
                    {t.growth.value > 0 ? `approximately +${t.growth.value.toFixed(1)}` : t.growth.value < 0 ? `approximately ${t.growth.value.toFixed(1)}` : "Stable"}
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted">{t.growth.evidence}</div>
                </>
              ) : (
                <div className="text-[13px] text-muted">{t.growthNote || "No data yet."}</div>
              )}
            </div>
            {targetBand && t.current !== null ? (
              <div className="mt-3 text-[12.5px] text-muted">
                {t.current >= targetBand ? "At or above your target." : `${(targetBand - t.current).toFixed(1)} below target ${targetBand.toFixed(1)}.`}
              </div>
            ) : null}
          </Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Card className="p-5">
          <div className="mb-1 text-[14px] font-bold">Accuracy by question type</div>
          <p className="mb-4 text-[12.5px] text-muted">All tests combined. ▲▼ compares your recent tests with earlier ones.</p>
          {cats.length ? (
            <AccuracyBars rows={cats.map((c) => ({ label: c.label, accuracy: c.accuracy, detail: `${c.correct}/${c.total}`, trend: c.trend }))} />
          ) : (
            <p className="text-[13px] text-muted">No answers yet.</p>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Question-type tracker" subtitle="Each column is one test (oldest → newest). Colour = accuracy on that type in that test." />
          {cols.length ? (
            <div className="thin-scroll overflow-x-auto p-5">
              <table className="border-separate border-spacing-1 text-[12px]">
                <thead>
                  <tr>
                    <th />
                    {cols.map((c) => (
                      <th key={c.id} className="w-10 align-bottom font-medium text-muted">
                        <Link href={`${linkBase}/history/${c.id}`} title={c.title} className="block hover:text-ink">
                          <span className={cx("mx-auto mb-1 block h-1.5 w-6 rounded-full", c.skill === "listening" ? "bg-listening" : "bg-reading")} />
                          {c.at ? fmtDay(isoDay(c.at), { day: "numeric", month: "short" }) : ""}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrixCats.map((k) => (
                    <tr key={k}>
                      <td className="whitespace-nowrap pr-3 text-[12.5px] font-medium text-ink-2">{CATEGORY_LABEL[k] ?? k}</td>
                      {cols.map((c) => {
                        const v = (c.result as AttemptResult | null)?.byCategory?.[k];
                        if (!v) return <td key={c.id} className="h-8 w-10 rounded-md bg-paper" />;
                        const acc = v.correct / Math.max(1, v.total);
                        const bg = acc >= 0.8 ? "#12805C" : acc >= 0.6 ? "#E6A23C" : acc >= 0.4 ? "#F07B75" : "#ED1515";
                        return (
                          <td key={c.id} className="h-8 w-10 rounded-md text-center font-bold text-white" style={{ background: bg }} title={`${CATEGORY_LABEL[k]}: ${v.correct}/${v.total} in ${c.title}`}>
                            {v.correct}/{v.total}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-5 text-[13px] text-muted">Complete a listening or reading test to start tracking.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
