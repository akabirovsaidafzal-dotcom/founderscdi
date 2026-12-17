import Link from "next/link";
import { and, asc, avg, count, desc, eq, gte, inArray, max } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronLeft, Download, RotateCcw, Trash2 } from "lucide-react";
import { canSeeStudent, requireUser } from "@/lib/auth";
import { VipBadge } from "@/components/vip";
import { getDb, schema } from "@/lib/db";
import { activePlan } from "@/lib/plan";
import { balance, earnedTotal, fmtPoints, REASON_LABEL, seatGoal } from "@/lib/points";
import { addDays, fmtDate, fmtDateTime, isoDay, relTime } from "@/lib/dates";
import { scopeLabel, CATEGORY_LABEL } from "@/lib/tests/engine";
import { pendingWritingAttempts } from "@/lib/staff";
import { Avatar, Badge, BandPill, Button, Card, CardHeader, Field, Input, LinkButton, Select, Table, Tabs, Td, Textarea, cx, inputClass } from "@/components/ui";
import { StudentProgressView } from "@/components/progress-view";
import { addTask, approvePlan, grantPoints, reassignTeacher, sendReminder, updateStudentInfo, updateTask } from "./actions";
import { resetPassword, setUserStatus, setTier } from "@/app/admin/people-actions";
import { FlashNotice } from "@/components/flash-notice";

export const metadata = { title: "Student profile" };

export default async function StudentProfile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const viewer = await requireUser(["teacher", "admin"]);
  const { id } = await params;
  const sp = await searchParams;
  const tab = sp.tab ?? "overview";
  const db = await getDb();
  const [s] = await db.select().from(schema.users).where(eq(schema.users.id, id));
  if (!s || s.role !== "student" || !canSeeStudent(viewer, s)) notFound();
  const teachers = await db.select({ id: schema.users.id, name: schema.users.fullName }).from(schema.users).where(and(eq(schema.users.role, "teacher"), eq(schema.users.status, "active"))).orderBy(asc(schema.users.fullName));
  const [bal, earned, plan, goal] = await Promise.all([balance(id), earnedTotal(id), activePlan(id), seatGoal()]);
  const base = `/teacher/students/${id}`;

  return (
    <div>
      <Link href="/teacher/students" className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
        <ChevronLeft size={15} /> Students
      </Link>
      <FlashNotice />
      <Card className="mb-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={s.fullName} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[26px] font-extrabold">{s.fullName}</h1>
              <Badge tone="dark" className="tabular">{s.publicId}</Badge>
              {s.status === "suspended" ? <Badge tone="red">Suspended</Badge> : null}
              {!s.isFounders ? <Badge>External</Badge> : null}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
              <span>Teacher: <b className="text-ink">{teachers.find((t) => t.id === s.teacherId)?.name ?? "—"}</b></span>
              <span>Group: {s.groupName ?? "—"}</span>
              <span>Level: {s.level ?? "—"}</span>
              <span>Target {s.targetBand?.toFixed(1) ?? "—"}</span>
              <span>Exam {s.examDate ? fmtDate(s.examDate) : "not booked"}</span>
              <span>{s.phone ?? "no phone"}</span>
              <span>Active {s.lastActiveAt ? relTime(s.lastActiveAt) : "never"}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton href={`/teacher/assignments/new?student=${id}`} variant="primary" size="sm">
              Assign test / mock
            </LinkButton>
            <a href={`/api/reports/student/${id}?period=week`} className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line-2 bg-card px-3 text-[13px] font-semibold hover:border-ink/40">
              <Download size={14} /> Weekly report
            </a>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Mini label="IELTSPoints balance" value={bal.toLocaleString()} />
          <Mini label="Earned towards seat" value={`${fmtPoints(earned)}/${fmtPoints(goal)}`} />
          <Mini label="Plan" value={plan ? `v${plan.version}${plan.approvedBy ? " ✓" : ""}` : "none"} />
          <Mini label="Joined" value={fmtDate(s.createdAt)} />
        </div>
      </Card>

      <Tabs
        active={tab}
        items={[
          { key: "overview", href: `${base}`, label: "Progress" },
          { key: "plan", href: `${base}?tab=plan`, label: "Learning plan" },
          { key: "results", href: `${base}?tab=results`, label: "Results" },
          { key: "writing", href: `${base}?tab=writing`, label: "Writing" },
          { key: "skills", href: `${base}?tab=skills`, label: "Vocabulary & typing" },
          { key: "points", href: `${base}?tab=points`, label: "Points & messages" },
          { key: "admin", href: `${base}?tab=admin`, label: "Details & teacher" },
        ]}
      />

      {tab === "overview" ? <StudentProgressView studentId={id} targetBand={s.targetBand} linkBase="/teacher" /> : null}
      {tab === "plan" ? <PlanTab studentId={id} plan={plan} /> : null}
      {tab === "results" ? <ResultsTab studentId={id} /> : null}
      {tab === "writing" ? <WritingTab studentId={id} /> : null}
      {tab === "skills" ? <SkillsTab studentId={id} /> : null}
      {tab === "points" ? <PointsTab studentId={id} isAdmin={viewer.role === "admin"} /> : null}
      {tab === "admin" ? <AdminTab s={s} teachers={teachers} isAdmin={viewer.role === "admin"} /> : null}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper px-3 py-2.5">
      <div className="font-display tabular text-[18px] font-extrabold">{value}</div>
      <div className="text-[11.5px] text-muted">{label}</div>
    </div>
  );
}

async function PlanTab({ studentId, plan }: { studentId: string; plan: Awaited<ReturnType<typeof activePlan>> }) {
  if (!plan) return <Card className="p-8 text-center text-[14px] text-muted">This student hasn’t built a plan yet (they’re asked at first sign-in).</Card>;
  const db = await getDb();
  const today = isoDay();
  const tasks = await db
    .select()
    .from(schema.planTasks)
    .where(and(eq(schema.planTasks.planId, plan.id), gte(schema.planTasks.dueDate, addDays(today, -7))))
    .orderBy(asc(schema.planTasks.dueDate), asc(schema.planTasks.sort))
    .limit(120);
  const versions = await db.select().from(schema.plans).where(eq(schema.plans.studentId, studentId)).orderBy(desc(schema.plans.version));
  const days = [...new Set(tasks.map((t) => t.dueDate))].slice(0, 21);
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <div className="text-[15px] font-bold">Plan v{plan.version} · target {plan.targetBand.toFixed(1)}</div>
            <div className="text-[12.5px] text-muted">{plan.approvedBy ? "Approved by a teacher" : "Generated by the engine — not yet approved"}</div>
          </div>
          {!plan.approvedBy ? (
            <form action={approvePlan}>
              <input type="hidden" name="studentId" value={studentId} />
              <Button size="sm" variant="dark">Approve plan</Button>
            </form>
          ) : (
            <Badge tone="green">Approved</Badge>
          )}
        </div>
        <div className="divide-y divide-line">
          {days.map((d) => (
            <div key={d} className={cx("px-5 py-3", d === today && "bg-red-50/40")}>
              <div className="mb-2 text-[12px] font-bold uppercase tracking-wider text-muted">{d === today ? "Today" : fmtDate(d)}</div>
              <div className="space-y-1.5">
                {tasks
                  .filter((t) => t.dueDate === d)
                  .map((t) => (
                    <div key={t.id} className={cx("flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2", t.status === "skipped" ? "border-dashed border-line opacity-60" : t.status === "done" ? "border-green/30 bg-green-50/50" : "border-line bg-card")}>
                      <div className="min-w-0 flex-1">
                        <div className={cx("text-[13.5px] font-semibold", t.status === "skipped" && "line-through")}>
                          {t.title} {t.source === "teacher" ? <Badge tone="blue">teacher</Badge> : null}
                        </div>
                        <div className="truncate text-[12px] text-muted">{t.reason}</div>
                      </div>
                      <Badge tone={t.status === "done" ? "green" : t.status === "skipped" ? "neutral" : d < today ? "amber" : "red"}>{t.status === "todo" && d < today ? "overdue" : t.status}</Badge>
                      {t.status !== "done" ? (
                        <div className="flex items-center gap-1">
                          <TaskOp id={t.id} op="up" icon={<ArrowUp size={13} />} />
                          <TaskOp id={t.id} op="down" icon={<ArrowDown size={13} />} />
                          <form action={updateTask} className="flex items-center gap-1">
                            <input type="hidden" name="taskId" value={t.id} />
                            <input type="hidden" name="op" value="date" />
                            <input type="date" name="dueDate" defaultValue={t.dueDate} className="h-7 rounded-lg border border-line px-1.5 text-[12px]" />
                            <button className="h-7 rounded-lg px-2 text-[12px] font-semibold hover:bg-paper-2">Move</button>
                          </form>
                          <TaskOp id={t.id} op={t.status === "skipped" ? "restore" : "remove"} icon={t.status === "skipped" ? <RotateCcw size={13} /> : <Trash2 size={13} />} />
                        </div>
                      ) : null}
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <div className="space-y-5">
        <Card>
          <CardHeader title="Add a task" subtitle="Added to the student’s plan." />
          <form action={addTask} className="grid gap-3 p-5">
            <input type="hidden" name="studentId" value={studentId} />
            <Field label="Task">
              <Select name="kind" defaultValue="reading_part">
                <option value="reading_part">Reading passage</option>
                <option value="listening_part">Listening part</option>
                <option value="writing_task1">Writing Task 1</option>
                <option value="writing_task2">Writing Task 2</option>
                <option value="full_reading">Full Reading test</option>
                <option value="full_listening">Full Listening test</option>
                <option value="full_writing">Full Writing test</option>
                <option value="drill">Question-type drill</option>
                <option value="vocab">Vocabulary</option>
                <option value="typing">Typing</option>
                <option value="review">Review mistakes</option>
              </Select>
            </Field>
            <Field label="Question type (for drills)">
              <Select name="category" defaultValue="TRUE_FALSE_NOT_GIVEN">
                {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Due">
                <Input type="date" name="dueDate" defaultValue={today} required />
              </Field>
              <Field label="Points">
                <Input type="number" name="points" defaultValue={10} min={0} max={200} />
              </Field>
            </div>
            <Field label="Why (shown to the student)">
              <Textarea name="note" placeholder="e.g. You lost 4 marks on NOT GIVEN last week — let’s fix that." />
            </Field>
            <Button variant="dark">Add to plan</Button>
          </form>
        </Card>
        <Card>
          <CardHeader title="Plan versions" subtitle="Every version is kept." />
          <div className="divide-y divide-line px-5 pb-3 text-[13px]">
            {versions.map((v) => (
              <div key={v.id} className="flex justify-between py-2.5">
                <span>
                  v{v.version} · target {v.targetBand.toFixed(1)} · {v.dailyMinutes} min/day
                </span>
                <span className="text-muted">{v.status === "active" ? "active" : fmtDate(v.createdAt)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <div className="mb-2 text-[14px] font-bold">Engine rationale</div>
          <ul className="space-y-1.5 text-[12.5px] text-ink-2">
            {plan.rationale.map((r, i) => (
              <li key={i}>• {r}</li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function TaskOp({ id, op, icon }: { id: string; op: string; icon: React.ReactNode }) {
  return (
    <form action={updateTask}>
      <input type="hidden" name="taskId" value={id} />
      <input type="hidden" name="op" value={op} />
      <button className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-paper-2 hover:text-ink" title={op}>
        {icon}
      </button>
    </form>
  );
}

async function ResultsTab({ studentId }: { studentId: string }) {
  const db = await getDb();
  const rows = await db
    .select({ a: schema.attempts, title: schema.tests.title })
    .from(schema.attempts)
    .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
    .where(and(eq(schema.attempts.studentId, studentId), inArray(schema.attempts.status, ["submitted", "auto_submitted", "forfeited", "in_progress"])))
    .orderBy(desc(schema.attempts.startedAt))
    .limit(200);
  return (
    <Card className="overflow-hidden">
      <Table head={["Test", "Mode", "Score", "Band", "Time", "Integrity", "Date"]}>
        {rows.map(({ a, title }) => (
          <tr key={a.id}>
            <Td>
              <Link href={`/teacher/history/${a.id}`} className="font-semibold hover:text-red">
                {title}
              </Link>
              <div className="text-[12px] text-muted">{scopeLabel({ skill: a.skill }, a.scope)} · #{a.attemptNo}</div>
            </Td>
            <Td>
              <Badge tone={a.mode === "mock" ? "dark" : "neutral"}>{a.mode}</Badge>
            </Td>
            <Td className="tabular">{a.status === "in_progress" ? <Badge tone="blue">in progress</Badge> : a.maxScore ? `${a.status === "forfeited" ? 0 : a.rawScore}/${a.maxScore}` : "—"}</Td>
            <Td>
              <BandPill band={a.status === "forfeited" ? 0 : a.band} size="sm" />
            </Td>
            <Td className="tabular text-muted">{a.timeSpentSec ? `${Math.round(a.timeSpentSec / 60)} min` : "—"}</Td>
            <Td>{a.status === "forfeited" ? <Badge tone="red">left exam</Badge> : a.violations ? <Badge tone="amber">{a.violations} warnings</Badge> : <span className="text-muted">ok</span>}</Td>
            <Td className="whitespace-nowrap text-muted">{fmtDateTime(a.submittedAt ?? a.startedAt)}</Td>
          </tr>
        ))}
      </Table>
      {!rows.length ? <div className="p-8 text-center text-[13px] text-muted">No attempts yet.</div> : null}
    </Card>
  );
}

async function WritingTab({ studentId }: { studentId: string }) {
  const db = await getDb();
  const rows = await db
    .select({ a: schema.attempts, title: schema.tests.title })
    .from(schema.attempts)
    .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
    .where(and(eq(schema.attempts.studentId, studentId), eq(schema.attempts.skill, "writing"), inArray(schema.attempts.status, ["submitted", "auto_submitted"])))
    .orderBy(desc(schema.attempts.submittedAt));
  const pending = new Set((await pendingWritingAttempts([studentId])).map((p) => p.id));
  return (
    <Card className="overflow-hidden">
      <Table head={["Writing", "Band", "Status", "Submitted", ""]}>
        {rows.map(({ a, title }) => (
          <tr key={a.id}>
            <Td className="font-semibold">
              {title} <span className="font-normal text-muted">· {scopeLabel({ skill: "writing" }, a.scope)}</span>
            </Td>
            <Td>
              <BandPill band={a.band} size="sm" />
            </Td>
            <Td>{pending.has(a.id) ? <Badge tone="amber">needs review</Badge> : <Badge tone="green">reviewed</Badge>}</Td>
            <Td className="text-muted">{fmtDateTime(a.submittedAt)}</Td>
            <Td>
              <Link href={`/teacher/writing/${a.id}`} className="font-semibold text-red">
                {pending.has(a.id) ? "Assess" : "Edit assessment"} →
              </Link>
            </Td>
          </tr>
        ))}
      </Table>
      {!rows.length ? <div className="p-8 text-center text-[13px] text-muted">No writing submitted yet.</div> : null}
    </Card>
  );
}

async function SkillsTab({ studentId }: { studentId: string }) {
  const db = await getDb();
  const [voc] = await db.select({ n: count(), mastered: count(schema.vocabProgress.wordId) }).from(schema.vocabProgress).where(and(eq(schema.vocabProgress.studentId, studentId), gte(schema.vocabProgress.box, 3)));
  const [seen] = await db.select({ n: count() }).from(schema.vocabProgress).where(eq(schema.vocabProgress.studentId, studentId));
  const [sent] = await db.select({ n: count(), avg: avg(schema.vocabSentences.band) }).from(schema.vocabSentences).where(eq(schema.vocabSentences.studentId, studentId));
  const [ty] = await db.select({ n: count(), best: max(schema.typingResults.wpm), acc: avg(schema.typingResults.accuracy) }).from(schema.typingResults).where(eq(schema.typingResults.studentId, studentId));
  const sentences = await db
    .select({ s: schema.vocabSentences, word: schema.vocabWords.word })
    .from(schema.vocabSentences)
    .innerJoin(schema.vocabWords, eq(schema.vocabWords.id, schema.vocabSentences.wordId))
    .where(eq(schema.vocabSentences.studentId, studentId))
    .orderBy(desc(schema.vocabSentences.createdAt))
    .limit(10);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="p-5">
        <div className="mb-3 text-[14px] font-bold">Vocabulary</div>
        <div className="grid grid-cols-3 gap-2">
          <Mini label="words practised" value={String(seen?.n ?? 0)} />
          <Mini label="mastered" value={String(voc?.n ?? 0)} />
          <Mini label={`sentences (avg ${sent?.avg ? Number(sent.avg).toFixed(1) : "—"})`} value={String(sent?.n ?? 0)} />
        </div>
        <div className="mt-4 divide-y divide-line text-[13px]">
          {sentences.map(({ s, word }) => (
            <div key={s.id} className="flex items-start justify-between gap-3 py-2">
              <span>
                <b>{word}</b>: {s.sentence}
              </span>
              <BandPill band={s.band} size="sm" />
            </div>
          ))}
        </div>
      </Card>
      <Card className="p-5">
        <div className="mb-3 text-[14px] font-bold">Typing</div>
        <div className="grid grid-cols-3 gap-2">
          <Mini label="sessions" value={String(ty?.n ?? 0)} />
          <Mini label="best WPM" value={ty?.best ? Number(ty.best).toFixed(0) : "—"} />
          <Mini label="avg accuracy" value={ty?.acc ? `${Number(ty.acc).toFixed(0)}%` : "—"} />
        </div>
      </Card>
    </div>
  );
}

async function PointsTab({ studentId, isAdmin }: { studentId: string; isAdmin: boolean }) {
  const db = await getDb();
  const tx = await db.select().from(schema.pointTransactions).where(eq(schema.pointTransactions.studentId, studentId)).orderBy(desc(schema.pointTransactions.createdAt)).limit(50);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <CardHeader title="Points history" />
        <div className="divide-y divide-line px-5 pb-3">
          {tx.map((t) => (
            <div key={t.id} className="flex justify-between py-2.5 text-[13.5px]">
              <span>
                {REASON_LABEL[t.reason] ?? t.reason}
                {t.note ? <span className="text-muted"> · {t.note}</span> : null}
                <span className="block text-[11.5px] text-muted">{fmtDateTime(t.createdAt)}</span>
              </span>
              <span className={cx("font-display font-extrabold", t.amount > 0 ? "text-green" : "text-red-600")}>
                {t.amount > 0 ? "+" : ""}
                {t.amount}
              </span>
            </div>
          ))}
        </div>
      </Card>
      <div className="space-y-5">
        <Card>
          <CardHeader title="Grant IELTSPoints" subtitle={isAdmin ? "Negative numbers correct mistakes (audited)." : "Reward effort in class (audited)."} />
          <form action={grantPoints} className="grid gap-3 p-5">
            <input type="hidden" name="studentId" value={studentId} />
            <Field label="Points">
              <Input type="number" name="amount" defaultValue={10} min={isAdmin ? -500 : 1} max={500} required />
            </Field>
            <Field label="Reason">
              <Input name="note" placeholder="e.g. Best essay in the group" />
            </Field>
            <Button variant="dark">Grant</Button>
          </form>
        </Card>
        <Card>
          <CardHeader title="Send a message" subtitle="Appears in the student’s notifications." />
          <form action={sendReminder} className="grid gap-3 p-5">
            <input type="hidden" name="studentId" value={studentId} />
            <textarea name="message" className={cx(inputClass, "h-24 py-2")} placeholder="Don’t forget today’s Reading passage!" />
            <Button variant="outline">Send</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

async function AdminTab({ s, teachers, isAdmin }: { s: typeof schema.users.$inferSelect; teachers: { id: string; name: string }[]; isAdmin: boolean }) {
  const db = await getDb();
  const changes = await db.select().from(schema.teacherChanges).where(eq(schema.teacherChanges.studentId, s.id)).orderBy(desc(schema.teacherChanges.createdAt));
  const tn = (id: string | null) => teachers.find((t) => t.id === id)?.name ?? "—";
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader title="Group & level" />
        <form action={updateStudentInfo} className="grid gap-3 p-5 sm:grid-cols-2">
          <input type="hidden" name="studentId" value={s.id} />
          <Field label="Group">
            <Input name="groupName" defaultValue={s.groupName ?? ""} placeholder="IELTS 7+ · Evening A" />
          </Field>
          <Field label="Level">
            <Input name="level" defaultValue={s.level ?? ""} placeholder="Upper-Intermediate" />
          </Field>
          <div className="sm:col-span-2">
            <Button variant="dark">Save</Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title="Teacher" subtitle="All data is kept." />
        <form action={reassignTeacher} className="flex flex-wrap items-end gap-3 p-5">
          <input type="hidden" name="studentId" value={s.id} />
          <Field label="Assign to" className="min-w-[220px] flex-1">
            <Select name="teacherId" defaultValue={s.teacherId ?? ""}>
              <option value="">—</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button variant="dark">Reassign</Button>
        </form>
        <div className="divide-y divide-line px-5 pb-3 text-[13px]">
          {changes.map((c) => (
            <div key={c.id} className="flex justify-between py-2">
              <span>
                {c.fromTeacherId ? `${tn(c.fromTeacherId)} → ` : ""}
                <b>{tn(c.toTeacherId)}</b>
                <span className="text-muted"> · {c.note ?? (c.requestedBy === s.id ? "by student" : "by staff")}</span>
              </span>
              <span className="text-muted">
                {fmtDate(c.effectiveDate)} · {c.status}
              </span>
            </div>
          ))}
        </div>
      </Card>
      {isAdmin ? (
        <Card>
          <CardHeader title="Tariff" subtitle={s.tier === "vip" ? "VIP — everything is open." : "Standard — first 3 of each, 1 mock."} />
          <form action={setTier} className="flex flex-wrap items-center gap-3 p-5">
            <input type="hidden" name="id" value={s.id} />
            <input type="hidden" name="tier" value={s.tier === "vip" ? "standard" : "vip"} />
            {s.tier === "vip" ? <VipBadge /> : <Badge tone="neutral">Standard</Badge>}
            <Button variant={s.tier === "vip" ? "outline" : "primary"}>{s.tier === "vip" ? "Remove VIP" : "Grant VIP"}</Button>
          </form>
        </Card>
      ) : null}
      {isAdmin ? (
        <Card>
          <CardHeader title="Account" subtitle="Admin only. Suspended students can’t sign in." />
          <div className="flex flex-wrap gap-2 p-5">
            <form action={setUserStatus}>
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="status" value={s.status === "active" ? "suspended" : "active"} />
              <Button variant={s.status === "active" ? "danger" : "dark"}>{s.status === "active" ? "Suspend account" : "Reactivate account"}</Button>
            </form>
            <form action={resetPassword}>
              <input type="hidden" name="id" value={s.id} />
              <Button variant="outline">Reset password</Button>
            </form>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
