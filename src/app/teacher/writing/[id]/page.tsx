import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { canSeeStudent, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { loadAttempt } from "@/lib/attempts";
import { assessmentsFor, CRITERIA_LABEL, aiConfigured } from "@/lib/writing";
import { fmtDateTime } from "@/lib/dates";
import { Badge, BandPill, Button, Card, Notice, Select, Textarea } from "@/components/ui";
import { WritingPrompt } from "@/components/exam/review-viewer";
import { saveAssessment } from "./actions";

export const metadata = { title: "Assess writing" };

const SCORES = [9, 8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5, 4.5, 4, 3.5, 3, 2, 1, 0];

export default async function AssessPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const u = await requireUser(["teacher", "admin"]);
  const { id } = await params;
  const sp = await searchParams;
  const loaded = await loadAttempt(id);
  if (!loaded || loaded.attempt.skill !== "writing") notFound();
  const db = await getDb();
  const [s] = await db.select().from(schema.users).where(eq(schema.users.id, loaded.attempt.studentId));
  if (!s || !canSeeStudent(u, s)) notFound();
  const assess = await assessmentsFor(id);
  const answers = loaded.attempt.answers as Record<string, string>;

  return (
    <div>
      <Link href="/teacher/writing" className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
        <ChevronLeft size={15} /> Writing reviews
      </Link>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-extrabold">
            {s.fullName} · {loaded.test.title}
          </h1>
          <p className="text-[13px] text-muted">
            {s.publicId} · submitted {fmtDateTime(loaded.attempt.submittedAt)} · attempt band <b className="text-ink">{loaded.attempt.band?.toFixed(1) ?? "—"}</b>
          </p>
        </div>
        {!aiConfigured() ? <Badge tone="amber">AI scoring not connected yet</Badge> : null}
      </div>
      {sp.saved ? (
        <Notice tone="green" title={`Task ${sp.saved} assessment saved`} className="mb-5">
          The student has been notified. Earlier assessments and any AI estimate remain in the history.
        </Notice>
      ) : null}
      <div className="space-y-6">
        {loaded.content.parts
          .filter((p) => p.task)
          .map((p) => {
            const n = p.task!.number;
            const essay = answers[`task${n}`] ?? "";
            const words = essay.trim().split(/\s+/).filter(Boolean).length;
            const pick = assess.pick(n);
            const cur = pick.official ?? pick.teacher;
            const labels = CRITERIA_LABEL(n);
            return (
              <Card key={p.id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
                  <span className="font-display text-[18px] font-extrabold">Task {n}</span>
                  <span className="flex items-center gap-2 text-[13px]">
                    <Badge tone={words >= p.task!.minWords ? "green" : "red"}>{words} words</Badge>
                    {pick.ai ? (
                      <span className="flex items-center gap-1 text-muted">
                        AI estimate <BandPill band={pick.ai.band} size="sm" />
                      </span>
                    ) : null}
                    {cur ? (
                      <span className="flex items-center gap-1 text-muted">
                        {cur.source === "official" ? "Official" : "Teacher"} <BandPill band={cur.band} size="sm" />
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="grid lg:grid-cols-[1fr_1.15fr]">
                  <div className="space-y-4 border-b border-line p-5 lg:border-b-0 lg:border-r">
                    <WritingPrompt content={loaded.content} task={n} />
                    <div className="whitespace-pre-wrap rounded-xl bg-paper p-4 text-[14.5px] leading-relaxed" style={{ fontFamily: "Arial, sans-serif" }}>
                      {essay || <i className="text-muted">No answer.</i>}
                    </div>
                  </div>
                  <form action={saveAssessment} className="space-y-4 p-5">
                    <input type="hidden" name="attemptId" value={id} />
                    <input type="hidden" name="task" value={n} />
                    <div className="grid grid-cols-2 gap-3">
                      {(["ta", "cc", "lr", "gra"] as const).map((k) => (
                        <label key={k} className="block">
                          <span className="mb-1 block text-[12.5px] font-semibold text-ink-2">{labels[k]}</span>
                          <Select name={k} defaultValue={String(cur?.criteria[k] ?? pick.ai?.criteria[k] ?? 6)}>
                            {SCORES.map((x) => (
                              <option key={x} value={x}>
                                {x.toFixed(1)}
                              </option>
                            ))}
                          </Select>
                          {pick.ai ? <span className="mt-0.5 block text-[11px] text-muted">AI: {pick.ai.criteria[k].toFixed(1)}</span> : null}
                        </label>
                      ))}
                    </div>
                    <label className="block">
                      <span className="mb-1 block text-[12.5px] font-semibold text-ink-2">Feedback for the student</span>
                      <Textarea name="feedback" rows={6} defaultValue={cur?.feedback ?? pick.ai?.feedback ?? ""} placeholder="What worked, what held the score back, one concrete next step." />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[12.5px] font-semibold text-ink-2">Improvement targets (one per line)</span>
                      <Textarea name="targets" rows={3} defaultValue={(cur?.targets ?? []).join("\n")} placeholder={"Develop each body paragraph with a specific example\nUse a wider range of linking words"} />
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <Button variant="primary">Save Task {n} grade</Button>
                      {u.role === "admin" ? (
                        <label className="flex items-center gap-2 text-[12.5px] text-muted">
                          <input type="checkbox" name="source" value="official" className="h-4 w-4" /> This is an official IELTS result
                        </label>
                      ) : null}
                    </div>
                    <p className="text-[11.5px] text-muted">Task band = average of the four criteria, rounded down to the nearest half band. Overall writing = (Task 1 + 2 × Task 2) ÷ 3.</p>
                  </form>
                </div>
              </Card>
            );
          })}
        {assess.rows.length ? (
          <Card className="p-5">
            <div className="mb-2 text-[14px] font-bold">Assessment history</div>
            <div className="divide-y divide-line text-[13px]">
              {assess.rows.map((r) => (
                <div key={r.id} className="flex justify-between py-2">
                  <span>
                    Task {r.taskNumber} · <span className="capitalize">{r.source === "ai" ? "AI estimate" : r.source}</span> · TA {r.criteria.ta} · CC {r.criteria.cc} · LR {r.criteria.lr} · GRA {r.criteria.gra}
                  </span>
                  <span className="flex items-center gap-2 text-muted">
                    {fmtDateTime(r.createdAt)} <BandPill band={r.band} size="sm" />
                  </span>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
