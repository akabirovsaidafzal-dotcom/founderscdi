import Link from "next/link";
import { Play, Repeat2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { attemptCounts } from "@/lib/student";
import { byBook, cambridgeTests, isFreeCambridge, testTag, CAMBRIDGE_SKILLS, type CambridgeRow } from "@/lib/cambridge";
import { isVip } from "@/lib/tier";
import { Locked } from "@/components/vip";
import { CambridgeBooks } from "./books";
import { BandPill, Card, EmptyState, PageHeader, SkillIcon, buttonClass, cx } from "@/components/ui";

export const metadata = { title: "Cambridge tests" };

const SKILL_LABEL = { listening: "Listening", reading: "Reading", writing: "Writing" } as const;
const SKILL_TEXT = { listening: "text-listening", reading: "text-reading", writing: "text-writing" } as const;
const SKILL_BG = { listening: "bg-listening/10", reading: "bg-reading/10", writing: "bg-writing/10" } as const;
const partLabel = (s: string, n: number) => (s === "reading" ? `Passage ${n}` : s === "writing" ? `Task ${n}` : `Part ${n}`);
const partScope = (s: string, n: number) => (s === "writing" ? `task:${n}` : `part:${n}`);

export default async function CambridgePage({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  const [rows, counts] = await Promise.all([cambridgeTests({ published: true }), attemptCounts(u.id)]);
  const books = byBook(rows);
  const vip = isVip(u);

  if (!books.length)
    return (
      <div>
        <PageHeader eyebrow="Practice" title="Cambridge tests" subtitle="Authentic Cambridge IELTS Academic papers." />
        <EmptyState title="Coming soon" body="The Cambridge books are being prepared. Check back shortly." />
      </div>
    );

  const active = books.find((b) => String(b.book) === sp.book) ?? books[0];
  const countOf = (id: string, scope?: string) => counts.filter((c) => c.testId === id && (scope ? c.scopeKey === scope : true)).reduce((a, c) => a + Number(c.n), 0);
  const bestOf = (id: string) => {
    const b = counts.filter((c) => c.testId === id && c.best !== null).map((c) => Number(c.best));
    return b.length ? Math.max(...b) : null;
  };
  const done = (b: (typeof books)[number]) => b.tests.reduce((a, t) => a + CAMBRIDGE_SKILLS.filter((s) => t.skills[s] && countOf(t.skills[s]!.id)).length, 0);
  const total = (b: (typeof books)[number]) => b.tests.reduce((a, t) => a + CAMBRIDGE_SKILLS.filter((s) => t.skills[s]).length, 0);

  const panel = (bk: (typeof books)[number]) => (
    <>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-[22px] font-extrabold tracking-tight">Cambridge IELTS {bk.book} Academic</h2>
            <p className="mt-0.5 text-[13.5px] text-muted">
              {bk.tests.length} tests · {done(bk)} of {total(bk)} papers attempted
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {bk.tests.map(({ test, skills }, i) => (
            <Locked key={test} locked={!vip && !isFreeCambridge([testTag(test)])} className={cx("rise", `rise-${(i % 5) + 1}`)}>
            <Card className="flex h-full flex-col overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="font-display tabular grid h-10 w-10 place-items-center rounded-xl bg-ink text-[17px] font-extrabold text-white">{test}</span>
                  <div>
                    <div className="font-display text-[17px] font-extrabold leading-tight">Test {test}</div>
                    <div className="text-[12px] font-medium text-muted">Cambridge {bk.book}</div>
                  </div>
                </div>
                {!vip && test === 1 ? <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-green">Free</span> : null}
              </div>
              <div className="divide-y divide-line/70">
                {CAMBRIDGE_SKILLS.map((s) => {
                  const r = skills[s];
                  if (!r) return null;
                  return (
                    <PaperRow key={s} r={r} total={countOf(r.id)} best={bestOf(r.id)} countOf={countOf} />
                  );
                })}
              </div>
            </Card>
            </Locked>
          ))}
        </div>
    </>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Practice"
        title="Cambridge tests"
        subtitle="Authentic Cambridge IELTS Academic papers. Every Listening, Reading and Writing paper is its own test, marked and analysed like the rest of your practice."
      />
      <CambridgeBooks
        initial={String(active.book)}
        books={books.map((b) => ({ key: String(b.book), label: `Cambridge ${b.book}`, count: b.tests.length, panel: panel(b) }))}
      />
    </div>
  );
}

function PaperRow({ r, total, best, countOf }: { r: CambridgeRow; total: number; best: number | null; countOf: (id: string, scope?: string) => number }) {
  const parts = Array.from({ length: r.partCount ?? 0 }, (_, k) => k + 1);
  const meta = [r.durationMin ? `${r.durationMin} min` : null, r.skill === "writing" ? "2 tasks" : r.questionCount ? `${r.questionCount} questions` : null].filter(Boolean).join(" · ");
  return (
    <div className="group flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-lg", SKILL_BG[r.skill], SKILL_TEXT[r.skill])}>
          <SkillIcon skill={r.skill} className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <div className="text-[14.5px] font-bold">{SKILL_LABEL[r.skill]}</div>
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <span>{meta}</span>
            {total ? (
              <span className="flex items-center gap-1">
                <Repeat2 size={12} /> {total}
              </span>
            ) : null}
          </div>
        </div>
        {best !== null ? (
          <span className="ml-auto sm:ml-2">
            <BandPill band={best} size="sm" />
          </span>
        ) : null}
      </div>
      {r.skill === "listening" && !r.hasAudio ? (
        <span className="inline-flex h-8 items-center rounded-lg bg-paper-2 px-3 text-[12px] font-semibold text-muted">Audio coming soon</span>
      ) : (
      <div className="flex flex-wrap items-center gap-1.5">
        {parts.map((n) => {
          const c = countOf(r.id, partScope(r.skill, n));
          return (
            <Link
              key={n}
              href={`/student/tests/${r.id}/start?scope=${partScope(r.skill, n)}`}
              className={cx(buttonClass("outline", "sm"), "hit-44 relative h-8 px-2.5 text-[12px]")}
              title={c ? `${c} attempt${c > 1 ? "s" : ""}` : `${partLabel(r.skill, n)} only`}
            >
              {r.skill === "writing" ? `T${n}` : r.skill === "reading" ? `P${n}` : `${n}`}
              {c ? <span className="absolute -right-1 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] text-white">{c}</span> : null}
            </Link>
          );
        })}
        <Link href={`/student/tests/${r.id}/start?scope=full`} className={buttonClass("primary", "sm", "h-8")}>
          <Play size={12} fill="currentColor" /> Start
        </Link>
      </div>
      )}
    </div>
  );
}
