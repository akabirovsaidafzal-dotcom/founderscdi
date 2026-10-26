import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { AlertTriangle, ArrowRight, Clock, Download, FileText, RotateCcw, Sparkles, Target, TrendingDown, TrendingUp } from "lucide-react";
import { getDb, schema } from "@/lib/db";
import type { loadAttempt } from "@/lib/attempts";
import { buildReview } from "@/lib/review";
import { explainResult } from "@/lib/progress";
import { CATEGORY_LABEL, scopeDuration, scopeLabel } from "@/lib/tests/engine";
import type { AttemptResult } from "@/lib/tests/types";
import { assessmentsFor, CRITERIA_LABEL, aiConfigured } from "@/lib/writing";
import { CheckWritingNow } from "./writing/check-now";
import { EssayReview } from "./writing/essay-review";
import { getUser } from "@/lib/auth";
import { fmtDateTime, fmtDuration } from "@/lib/dates";
import { AccuracyBars } from "./charts";
import { Badge, BandPill, Card, CardHeader, LinkButton, Notice, buttonClass, cx, skillTone, SkillIcon } from "./ui";
import { ReviewViewer, WritingPrompt } from "./exam/review-viewer";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadAttempt>>>;

export async function AttemptReport({ loaded, viewer, student, extra }: { loaded: Loaded; viewer: "student" | "staff"; student: { id: string; fullName: string; targetBand: number | null }; extra?: React.ReactNode }) {
  const { attempt, test, content, full } = loaded;
  const db = await getDb();
  const result = attempt.result as AttemptResult | null;
  const isWriting = attempt.skill === "writing";
  const { review, layers } = buildReview(content, result);
  const forfeited = attempt.status === "forfeited";

  // previous attempts of the same test & scope → compare
  const siblings = await db
    .select({ id: schema.attempts.id, band: schema.attempts.band, raw: schema.attempts.rawScore, at: schema.attempts.submittedAt, n: schema.attempts.attemptNo, status: schema.attempts.status })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, attempt.studentId), eq(schema.attempts.testId, attempt.testId), eq(schema.attempts.scopeKey, attempt.scopeKey), inArray(schema.attempts.status, ["submitted", "auto_submitted", "forfeited"])))
    .orderBy(asc(schema.attempts.submittedAt));
  const prev = siblings.filter((s) => s.at && attempt.submittedAt && s.at < attempt.submittedAt && s.status !== "forfeited").at(-1);

  const blanks = result?.items.filter((i) => !i.given?.trim()).length ?? 0;
  const explain = result && !isWriting ? explainResult({ skill: attempt.skill, band: attempt.band, target: student.targetBand, byCategory: result.byCategory, byPart: result.byPart, timeSpentSec: attempt.timeSpentSec, durationMin: scopeDuration(full, attempt.scope), blanks }) : null;
  const weakCats = result
    ? Object.entries(result.byCategory)
        .map(([k, v]) => ({ k, wrong: v.total - v.correct, ...v }))
        .filter((c) => c.wrong >= 2 || (c.total >= 2 && c.correct / c.total < 0.6))
        .sort((a, b) => b.wrong - a.wrong)
    : [];

  const assess = isWriting ? await assessmentsFor(attempt.id) : null;
  const base = viewer === "student" ? "/student" : "/teacher";

  return (
    <div className="space-y-6">
      <div className="rise flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={skillTone(attempt.skill)} className="capitalize">
              <SkillIcon skill={attempt.skill} className="h-3.5 w-3.5" /> {attempt.skill}
            </Badge>
            <Badge>{scopeLabel(content, attempt.scope)}</Badge>
            {attempt.mode === "mock" ? <Badge tone="dark">Exam mock</Badge> : null}
            {attempt.mode === "drill" ? <Badge tone="red">Focus drill</Badge> : null}
            <Badge tone="neutral">Attempt #{attempt.attemptNo}</Badge>
          </div>
          <h1 className="mt-2 font-display text-[28px] font-extrabold leading-tight sm:text-[32px]">{test.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
            {viewer === "staff" ? <span className="font-semibold text-ink">{student.fullName}</span> : null}
            <span>{fmtDateTime(attempt.submittedAt ?? attempt.startedAt)}</span>
            {attempt.timeSpentSec ? (
              <span className="flex items-center gap-1">
                <Clock size={13} /> {fmtDuration(attempt.timeSpentSec)}
              </span>
            ) : null}
            {attempt.status === "auto_submitted" ? <span>Submitted automatically when time ran out</span> : null}
            {attempt.violations ? <span className="text-amber">{attempt.violations} focus warning{attempt.violations > 1 ? "s" : ""}</span> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/attempts/${attempt.id}/pdf?mode=clean`} className={buttonClass("outline", "md")}>
            <FileText size={16} /> Clean PDF
          </a>
          <a href={`/api/attempts/${attempt.id}/pdf?mode=analysis`} className={buttonClass("dark", "md")}>
            <Download size={16} /> PDF with analysis
          </a>
          {viewer === "student" && test.kind === "test" && attempt.mode !== "mock" ? (
            <LinkButton href={`/student/tests/${test.id}/start?scope=${attempt.scopeKey}`} variant="primary">
              <RotateCcw size={16} /> Try again
            </LinkButton>
          ) : null}
        </div>
      </div>

      {forfeited ? (
        <Notice tone="red" title="This attempt scored 0">
          You left the exam early, so it scored 0. Your answers are below.
        </Notice>
      ) : null}

      {!isWriting && result ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <Card className="rise rise-1 relative overflow-hidden p-6">
            <div className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgb(237_21_21/0.12),transparent_70%)]" />
            <div className="flex items-end gap-6">
              <div>
                <div className="text-[12.5px] font-semibold text-muted">{result.projected ? "Estimated band" : "Band score"}</div>
                <div className="font-display tabular text-[64px] font-extrabold leading-none">{forfeited ? "0" : attempt.band?.toFixed(1) ?? "—"}</div>
              </div>
              <div className="pb-2">
                <div className="font-display tabular text-[22px] font-extrabold">
                  {forfeited ? 0 : result.raw}
                  <span className="text-muted">/{result.max}</span>
                </div>
                <div className="text-[12.5px] text-muted">correct answers</div>
              </div>
            </div>
            {result.projected ? <p className="mt-3 text-[12.5px] text-muted">Projected to 40 questions. Not an official result.</p> : null}
            {prev && prev.band !== null && attempt.band !== null && !forfeited ? (
              <div className={cx("mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold", attempt.band >= prev.band ? "bg-green-50 text-green" : "bg-red-50 text-red-600")}>
                {attempt.band >= prev.band ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                {attempt.band === prev.band ? "Same band as" : attempt.band > prev.band ? `+${(attempt.band - prev.band).toFixed(1)} vs` : `${(attempt.band - prev.band).toFixed(1)} vs`} your previous attempt ({prev.band.toFixed(1)}, {prev.raw}/{result.max})
              </div>
            ) : null}
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <MiniStat label="Correct" value={forfeited ? "0" : String(result.raw)} tone="text-ok bg-ok-bg" />
              <MiniStat label="Wrong" value={String(result.items.filter((i) => !i.isCorrect && i.given?.trim()).length)} tone="text-bad bg-bad-bg" />
              <MiniStat label="Blank" value={String(blanks)} tone="text-skip bg-skip-bg" />
            </div>
          </Card>

          <Card className="rise rise-2 p-6">
            <div className="mb-3 flex items-center gap-2 text-[13px] font-bold">
              <Sparkles size={16} className="text-red" /> Why this score
            </div>
            <ul className="space-y-2.5">
              {explain?.lines.map((l, i) => (
                <li key={i} className="flex gap-2.5 text-[14px] leading-snug">
                  <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", l.tone === "good" ? "bg-green" : l.tone === "bad" ? "bg-red" : "bg-blue")} />
                  {l.text}
                </li>
              ))}
            </ul>
            {explain ? <div className="mt-4 rounded-xl bg-paper px-3.5 py-2.5 text-[13.5px] font-semibold">{explain.next}</div> : null}
          </Card>
        </div>
      ) : null}

      {!isWriting && result && Object.keys(result.byCategory).length ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <Card className="p-5">
            <div className="mb-4 text-[14px] font-bold">Accuracy by question type</div>
            <AccuracyBars
              rows={Object.entries(result.byCategory)
                .map(([k, v]) => ({ label: CATEGORY_LABEL[k] ?? k, accuracy: v.correct / Math.max(1, v.total), detail: `${v.correct}/${v.total}` }))
                .sort((a, b) => a.accuracy - b.accuracy)}
            />
          </Card>
          <Card className="flex flex-col p-5">
            <div className="mb-1 flex items-center gap-2 text-[14px] font-bold">
              <Target size={16} className="text-red" /> Work on your mistakes
            </div>
            {weakCats.length ? (
              <>
                <p className="text-[13px] text-muted">Practice on the question types you missed.</p>
                <div className="mt-3 space-y-2">
                  {weakCats.slice(0, 3).map((c) => (
                    <Link key={c.k} href={`/student/drills/${c.k}?from=${attempt.id}`} className="group flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3 transition hover:border-red/40 hover:bg-red-50/40">
                      <span>
                        <span className="block text-[14px] font-semibold">{CATEGORY_LABEL[c.k] ?? c.k}</span>
                        <span className="block text-[12.5px] text-muted">
                          {c.wrong} mistake{c.wrong === 1 ? "" : "s"} · 5–6 question drill with explanations
                        </span>
                      </span>
                      <ArrowRight size={16} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-red" />
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-1 text-[13.5px] text-muted">No weak question type in this test.</p>
            )}
          </Card>
        </div>
      ) : null}

      {isWriting ? (
        <WritingReport content={content} answers={attempt.answers as Record<string, string>} assess={assess!} base={base} viewer={viewer} attemptId={attempt.id} isAdmin={viewer === "staff" && (await getUser())?.role === "admin"} />
      ) : (
        <div>
          <div className="mb-3 flex items-end justify-between">
            <h2 className="font-display text-[20px] font-extrabold">Answer review</h2>
            <span className="text-[12.5px] text-muted">Select text to add highlights or notes — they’re saved.</span>
          </div>
          <ReviewViewer
            attemptId={attempt.id}
            content={content}
            answers={attempt.answers as Record<string, string>}
            review={review}
            layers={layers}
            annotations={(attempt.annotations as never[]) ?? []}
            audioUrl={content.audioUrl ?? full.audioUrl ?? null}
          />
        </div>
      )}

      {siblings.length > 1 ? (
        <Card>
          <CardHeader title="All attempts of this test" />
          <div className="flex flex-wrap gap-2 p-5">
            {siblings.map((s) => (
              <Link
                key={s.id}
                href={`${base}/history/${s.id}`}
                className={cx("flex items-center gap-2 rounded-xl border px-3 py-2 text-[13px]", s.id === attempt.id ? "border-ink bg-ink text-white" : "border-line hover:border-line-2")}
              >
                #{s.n} <BandPill band={s.status === "forfeited" ? 0 : s.band} size="sm" />
              </Link>
            ))}
          </div>
        </Card>
      ) : null}
      {extra}
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={cx("rounded-xl py-2.5", tone)}>
      <div className="font-display tabular text-[20px] font-extrabold">{value}</div>
      <div className="text-[11.5px] font-medium opacity-80">{label}</div>
    </div>
  );
}

function WritingReport({
  content,
  answers,
  assess,
  viewer,
  attemptId,
  isAdmin,
}: {
  content: Loaded["content"];
  answers: Record<string, string>;
  assess: Awaited<ReturnType<typeof assessmentsFor>>;
  base: string;
  viewer: "student" | "staff";
  attemptId: string;
  isAdmin?: boolean;
}) {
  return (
    <div className="space-y-5">
      {!assess.rows.length ? (
        <Notice tone="amber" title="Awaiting assessment">
          {aiConfigured()
            ? "The AI estimate usually appears within a minute. If it hasn’t, check it now."
            : "Your teacher will assess this writing. AI scoring will appear here once it’s connected."}{" "}
          All AI scores are estimates, not official IELTS results.
          {aiConfigured() ? <CheckWritingNow attemptId={attemptId} essay={answers.task2 || answers.task1} task={answers.task2 ? 2 : 1} /> : null}
        </Notice>
      ) : null}
      {isAdmin && aiConfigured() && assess.rows.length ? (
        <Notice tone="neutral" title="Admin · Reassess">
          Marks both tasks again with the AI and shows the new estimate. Teacher and official grades are not changed.
          <CheckWritingNow attemptId={attemptId} essay={answers.task2 || answers.task1} task={answers.task2 ? 2 : 1} mode="reassess" />
        </Notice>
      ) : null}
      {content.parts
        .filter((p) => p.task)
        .map((p) => {
          const n = p.task!.number;
          const essay = answers[`task${n}`] ?? "";
          const words = essay.trim().split(/\s+/).filter(Boolean).length;
          const pick = assess.pick(n);
          const shown = pick.official ?? pick.teacher ?? pick.ai;
          const labels = CRITERIA_LABEL(n);
          return (
            <Card key={p.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="font-display text-[18px] font-extrabold">Task {n}</span>
                  <Badge tone={words >= p.task!.minWords ? "green" : "red"}>
                    {words} words {words < p.task!.minWords ? `(min ${p.task!.minWords})` : ""}
                  </Badge>
                </div>
                {shown ? (
                  <div className="flex items-center gap-2">
                    <Badge tone={shown.source === "official" ? "dark" : shown.source === "teacher" ? "green" : "amber"}>
                      {shown.source === "official" ? "Official result" : shown.source === "teacher" ? "Teacher-approved" : "AI estimate"}
                    </Badge>
                    <BandPill band={shown.band} size="lg" />
                  </div>
                ) : (
                  <Badge tone="amber">Not assessed yet</Badge>
                )}
              </div>
              <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
                  <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-muted">Task</div>
                  <WritingPrompt content={content} task={n} />
                </div>
                <div className="p-5">
                  <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-muted">{viewer === "student" ? "Your answer" : "Student answer"}</div>
                  <div className="whitespace-pre-wrap rounded-xl bg-paper p-4 text-[14.5px] leading-relaxed" style={{ fontFamily: "Arial, sans-serif" }}>
                    {essay || <span className="italic text-muted">No answer written.</span>}
                  </div>
                  {shown?.comments?.length && essay ? <a href="#review-task" className="mt-2 inline-block text-[12.5px] font-semibold text-red">{shown.comments.length} fixes highlighted below ↓</a> : null}
                </div>
              </div>
              {shown ? (
                <div className="border-t border-line p-5">
                  <div className="grid gap-3 sm:grid-cols-4">
                    {(["ta", "cc", "lr", "gra"] as const).map((k) => (
                      <div key={k} className="rounded-xl border border-line p-3">
                        <div className="text-[12px] text-muted">{labels[k]}</div>
                        <div className="font-display tabular mt-1 text-[22px] font-extrabold">{shown.criteria[k].toFixed(1)}</div>
                        {pick.ai && pick.teacher && shown.source !== "ai" ? <div className="text-[11.5px] text-muted">AI estimate: {pick.ai.criteria[k].toFixed(1)}</div> : null}
                      </div>
                    ))}
                  </div>
                  {shown.feedback ? <p className="mt-4 whitespace-pre-line text-[14px] leading-relaxed text-ink-2">{shown.feedback}</p> : null}
                  {shown.targets?.length ? (
                    <ul className="mt-3 space-y-1 text-[13.5px]">
                      {shown.targets.map((t, i) => (
                        <li key={i} className="flex gap-2">
                          <Target size={14} className="mt-0.5 shrink-0 text-red" /> {t}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {shown.comments?.length && essay ? (
                    <div id="review-task" className="mt-5 scroll-mt-24">
                      <EssayReview essay={essay} comments={shown.comments} task={n === 1 ? 1 : 2} />
                    </div>
                  ) : null}
                  {shown.source === "ai" ? (
                    <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
                      <AlertTriangle size={13} /> AI scores are estimates, not official IELTS results.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </Card>
          );
        })}
      {viewer === "staff" ? (
        <LinkButton href={`/teacher/writing/${attemptId}`} variant="primary">
          Assess this writing
        </LinkButton>
      ) : null}
    </div>
  );
}
