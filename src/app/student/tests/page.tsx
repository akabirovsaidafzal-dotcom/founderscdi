import Link from "next/link";
import { and, asc, eq, sql } from "drizzle-orm";
import { Lock, Play, Repeat2, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { attemptCounts, studentAssignments } from "@/lib/student";
import { AssignedPanel } from "@/components/assigned-panel";
import { CATEGORY_LABEL } from "@/lib/tests/engine";
import { Badge, BandPill, Card, PageHeader, Tabs, cx, buttonClass, LinkButton } from "@/components/ui";
import { freeTestIds, isVip } from "@/lib/tier";
import { Locked } from "@/components/vip";

export const metadata = { title: "Tests" };

const SKILLS = ["listening", "reading", "writing"] as const;
type SkillKey = (typeof SKILLS)[number] | "types";

export default async function TestsPage({ searchParams }: { searchParams: Promise<{ skill?: string; q?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  const skill: SkillKey = (SKILLS as readonly string[]).includes(sp.skill ?? "") ? (sp.skill as SkillKey) : sp.skill === "types" ? "types" : "reading";
  const db = await getDb();

  const all = await db
    .select({
      id: schema.tests.id,
      skill: schema.tests.skill,
      number: schema.tests.number,
      title: schema.tests.title,
      kind: schema.tests.kind,
      tags: schema.tests.tags,
      questionCount: schema.testVersions.questionCount,
      durationMin: schema.testVersions.durationMin,
      types: schema.testVersions.questionTypes,
      partTitles: sql<string[]>`coalesce(jsonb_path_query_array(${schema.testVersions.content}, '$.parts[*].passage.title'), '[]'::jsonb)`,
      partCount: sql<number>`jsonb_array_length(${schema.testVersions.content}->'parts')`,
    })
    .from(schema.tests)
    .innerJoin(schema.testVersions, eq(schema.testVersions.id, schema.tests.currentVersionId))
    .where(and(eq(schema.tests.status, "published"), eq(schema.tests.visibility, "practice")))
    .orderBy(asc(schema.tests.number));

  const vip = isVip(u);
  const free = vip ? null : await freeTestIds();
  const counts = await attemptCounts(u.id);
  const assigned = await studentAssignments(u.id);
  const countOf = (testId: string, scope?: string) =>
    counts.filter((c) => c.testId === testId && (scope ? c.scopeKey === scope : true)).reduce((a, c) => a + Number(c.n), 0);
  const bestOf = (testId: string) => {
    const b = counts.filter((c) => c.testId === testId && c.best !== null).map((c) => Number(c.best));
    return b.length ? Math.max(...b) : null;
  };

  const tests = all.filter((t) => t.kind === "test");
  const drills = all.filter((t) => t.kind === "drill");
  const q = (sp.q ?? "").toLowerCase().trim();
  const list = tests
    .filter((t) => t.skill === skill)
    .filter((t) => !q || t.title.toLowerCase().includes(q) || t.partTitles.some((p) => p?.toLowerCase().includes(q)) || String(t.number) === q);

  const partLabel = (s: string, n: number) => (s === "reading" ? `Passage ${n}` : s === "writing" ? `Task ${n}` : `Part ${n}`);
  const partScope = (s: string, n: number) => (s === "writing" ? `task:${n}` : `part:${n}`);

  return (
    <div>
      <PageHeader
        eyebrow="Practice"
        title="Tests"
        subtitle="Full tests, or one passage, part or task at a time."
        action={
          <LinkButton href="/student/mocks" variant="outline">
            <Lock size={15} /> Exam mocks
          </LinkButton>
        }
      />
      <div className="mb-6">
        <AssignedPanel items={assigned} />
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Tabs
          active={skill}
          items={[
            ...SKILLS.map((s) => ({ key: s, href: `/student/tests?skill=${s}`, label: <span className="capitalize">{s}</span>, count: tests.filter((t) => t.skill === s).length })),
            { key: "types", href: "/student/tests?skill=types", label: "By question type", count: drills.length },
          ]}
        />
        {skill !== "types" ? (
          <form className="relative mb-5 w-full sm:w-72">
            <input type="hidden" name="skill" value={skill} />
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={sp.q}
              placeholder="Search by title or number"
              className="h-11 w-full rounded-2xl border border-line bg-card pl-10 pr-3 text-[14px] outline-none focus:border-ink"
            />
          </form>
        ) : null}
      </div>

      {skill === "types" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(
            drills.reduce<Record<string, typeof drills>>((acc, d) => {
              const k = d.tags[0] ?? "OTHER";
              (acc[k] ??= []).push(d);
              return acc;
            }, {}),
          ).map(([cat, ds]) => (
            <Card key={cat} className="flex flex-col p-5">
              <Badge tone="red" className="self-start">
                Focus drill
              </Badge>
              <div className="mt-3 font-display text-[17px] font-extrabold">{CATEGORY_LABEL[cat] ?? cat}</div>
              <p className="mt-1 flex-1 text-[13px] text-muted">
                {ds.length} short IELTS-level text{ds.length > 1 ? "s" : ""} with 5–6 questions and worked explanations, plus unlimited practice from real tests.
              </p>
              <Link href={`/student/drills/${cat}`} className={buttonClass("dark", "sm", "mt-4 self-start")}>
                Practise {CATEGORY_LABEL[cat] ?? cat}
              </Link>
            </Card>
          ))}
          {["NOTE_COMPLETION", "FORM_COMPLETION", "MAP_LABELING", "MATCHING"].map((cat) => (
            <Card key={cat} className="flex flex-col p-5">
              <Badge tone="listening" className="self-start">
                Listening
              </Badge>
              <div className="mt-3 font-display text-[17px] font-extrabold">{CATEGORY_LABEL[cat]}</div>
              <p className="mt-1 flex-1 text-[13px] text-muted">Real listening question sets, with audio.</p>
              <Link href={`/student/drills/${cat}`} className={buttonClass("dark", "sm", "mt-4 self-start")}>
                Practise
              </Link>
            </Card>
          ))}
        </div>
      ) : list.length ? (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((t, i) => {
            const total = countOf(t.id);
            const best = bestOf(t.id);
            const parts = Array.from({ length: Number(t.partCount) }, (_, k) => k + 1);
            return (
              <Locked key={t.id} locked={!!free && !free.has(t.id)} className={cx("rise", `rise-${(i % 5) + 1}`)}>
              <Card className="lift group flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold uppercase tracking-wider text-muted">
                      {t.skill} · {t.durationMin} min · {t.questionCount ? `${t.questionCount} questions` : "2 tasks"}
                    </div>
                    <div className="mt-1 font-display text-[19px] font-extrabold">{t.title}</div>
                  </div>
                  {best !== null ? <BandPill band={best} label="best" /> : null}
                </div>
                {t.skill === "reading" && t.partTitles.length ? (
                  <ol className="mt-3 space-y-1 text-[13px] text-ink-2">
                    {t.partTitles.map((p, k) => (
                      <li key={k} className="flex gap-2 truncate">
                        <span className="tabular w-4 shrink-0 text-muted">{k + 1}.</span>
                        <span className="truncate">{p}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {t.types.length ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {t.types.slice(0, 5).map((ty) => (
                      <span key={ty} className="rounded-md bg-paper-2 px-2 py-0.5 text-[11px] font-medium text-ink-2">
                        {CATEGORY_LABEL[ty] ?? ty}
                      </span>
                    ))}
                    {t.types.length > 5 ? <span className="px-1 text-[11px] text-muted">+{t.types.length - 5}</span> : null}
                  </div>
                ) : null}
                <div className="flex-1" />
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  <Link href={`/student/tests/${t.id}/start?scope=full`} className={buttonClass("primary", "sm")}>
                    <Play size={13} fill="currentColor" /> Full test
                  </Link>
                  {parts.map((n) => {
                    const c = countOf(t.id, partScope(t.skill, n));
                    return (
                      <Link
                        key={n}
                        href={`/student/tests/${t.id}/start?scope=${partScope(t.skill, n)}`}
                        className={cx(buttonClass("outline", "sm"), "relative")}
                        title={c ? `${c} attempt${c > 1 ? "s" : ""}` : undefined}
                      >
                        {partLabel(t.skill, n)}
                        {c ? <span className="absolute -right-1 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] text-white">{c}</span> : null}
                      </Link>
                    );
                  })}
                  {total ? (
                    <span className="ml-auto flex items-center gap-1 text-[12px] text-muted">
                      <Repeat2 size={13} /> {total} attempt{total > 1 ? "s" : ""}
                    </span>
                  ) : null}
                </div>
              </Card>
              </Locked>
            );
          })}
        </div>
      ) : (
        <Card className="p-10 text-center text-[14px] text-muted">No tests match “{sp.q}”.</Card>
      )}
    </div>
  );
}
