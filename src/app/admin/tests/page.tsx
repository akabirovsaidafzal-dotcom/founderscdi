import Link from "next/link";
import { and, asc, eq, ilike, sql } from "drizzle-orm";
import { Eye, Lock, Pencil, Plus, Search, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { relTime } from "@/lib/dates";
import { Badge, Button, Card, PageHeader, Table, Tabs, Td, buttonClass, cx } from "@/components/ui";
import { checkMedia, newTest, setTestMeta } from "./actions";

export const metadata = { title: "Test bank" };

export default async function TestBank({ searchParams }: { searchParams: Promise<{ skill?: string; q?: string; status?: string; kind?: string }> }) {
  await requireUser(["admin", "content_manager"]);
  const sp = await searchParams;
  const skill = ["listening", "reading", "writing", "speaking"].includes(sp.skill ?? "") ? sp.skill! : "all";
  const db = await getDb();
  const rows = await db
    .select({
      t: schema.tests,
      version: schema.testVersions.version,
      qn: schema.testVersions.questionCount,
      attempts: sql<number>`(select count(*)::int from ${schema.attempts} a where a.test_id = ${schema.tests.id})`,
    })
    .from(schema.tests)
    .leftJoin(schema.testVersions, eq(schema.testVersions.id, schema.tests.currentVersionId))
    .where(
      and(
        skill !== "all" ? eq(schema.tests.skill, skill as "reading") : undefined,
        sp.q ? ilike(schema.tests.title, `%${sp.q}%`) : undefined,
        sp.status ? eq(schema.tests.status, sp.status as "draft") : undefined,
        eq(schema.tests.kind, sp.kind === "drill" ? "drill" : "test"),
      ),
    )
    .orderBy(asc(schema.tests.skill), asc(schema.tests.number));
  const counts = await db.select({ skill: schema.tests.skill, n: sql<number>`count(*)::int` }).from(schema.tests).where(eq(schema.tests.kind, "test")).groupBy(schema.tests.skill);
  const c = (s: string) => Number(counts.find((x) => x.skill === s)?.n ?? 0);
  const [mc] = await db.select().from(schema.settings).where(eq(schema.settings.key, "media_check"));
  const media = mc?.value as { at: string; broken: { testId: string; title: string; url: string; status: number }[] } | undefined;

  return (
    <div>
      <PageHeader
        eyebrow="Content"
        title="Test bank"
        subtitle="Every test is structured data with versions — edit, preview and publish without touching code. Attempts keep the exact version they were taken on."
        action={
          <>
            <Link href="/admin/tests/import" className={buttonClass("outline", "md")}>
              <Upload size={16} /> Bulk import
            </Link>
            <form action={newTest} className="flex gap-1">
              <select name="skill" className="h-10 rounded-xl border border-line-2 bg-card px-2 text-[13.5px]">
                <option value="reading">Reading</option>
                <option value="listening">Listening</option>
                <option value="writing">Writing</option>
              </select>
              <Button>
                <Plus size={16} /> New test
              </Button>
            </form>
          </>
        }
      />
      <Card className="mb-5 flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1 text-[13.5px]">
          <b>Media health</b>{" "}
          {media ? (
            media.broken.length ? (
              <span className="text-red-600">
                {media.broken.length} audio/image file{media.broken.length > 1 ? "s" : ""} unreachable (checked {relTime(media.at)}) — open the test and upload the file again:{" "}
                {media.broken.slice(0, 12).map((b, i) => (
                  <Link key={i} href={`/admin/tests/${b.testId}`} className="mr-2 font-semibold underline">
                    {b.title}
                  </Link>
                ))}
              </span>
            ) : (
              <span className="text-green">all audio and images load (checked {relTime(media.at)}).</span>
            )
          ) : (
            <span className="text-muted">check that every listening audio and every image in the bank still loads.</span>
          )}
        </div>
        <form action={checkMedia}>
          <Button size="sm" variant="outline">Check media now</Button>
        </form>
      </Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Tabs
          active={sp.kind === "drill" ? "drill" : skill}
          items={[
            { key: "all", href: "/admin/tests", label: "All", count: c("listening") + c("reading") + c("writing") + c("speaking") },
            { key: "listening", href: "/admin/tests?skill=listening", label: "Listening", count: c("listening") },
            { key: "reading", href: "/admin/tests?skill=reading", label: "Reading", count: c("reading") },
            { key: "writing", href: "/admin/tests?skill=writing", label: "Writing", count: c("writing") },
            { key: "speaking", href: "/admin/tests?skill=speaking", label: "Speaking (drafts)", count: c("speaking") },
            { key: "drill", href: "/admin/tests?kind=drill", label: "Focus drills" },
          ]}
        />
        <form className="relative mb-5 w-full sm:w-64">
          {skill !== "all" ? <input type="hidden" name="skill" value={skill} /> : null}
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={sp.q} placeholder="Search titles" className="h-11 w-full rounded-2xl border border-line bg-card pl-10 pr-3 text-[14px] outline-none focus:border-ink" />
        </form>
      </div>
      <Card className="overflow-hidden">
        <Table head={["Test", "Status", "Visibility", "Questions", "Version", "Attempts", "Updated", ""]}>
          {rows.map(({ t, version, qn, attempts }) => (
            <tr key={t.id} className={cx(t.status === "archived" && "opacity-55")}>
              <Td>
                <Link href={`/admin/tests/${t.id}`} className="font-semibold hover:text-red">
                  {t.title}
                </Link>
                <div className="text-[12px] capitalize text-muted">
                  {t.skill} · #{t.number}
                  {t.draft && t.currentVersionId ? " · unpublished changes" : ""}
                </div>
              </Td>
              <Td>
                <Badge tone={t.status === "published" ? "green" : t.status === "draft" ? "amber" : "neutral"}>{t.status}</Badge>
              </Td>
              <Td>
                <form action={setTestMeta}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="op" value="visibility" />
                  <button title="Toggle" className="inline-flex">
                    {t.visibility === "mock_only" ? (
                      <Badge tone="dark">
                        <Lock size={11} /> Mock only
                      </Badge>
                    ) : (
                      <Badge>Practice</Badge>
                    )}
                  </button>
                </form>
              </Td>
              <Td className="tabular">{qn ?? "—"}</Td>
              <Td className="tabular text-muted">{version ? `v${version}` : "—"}</Td>
              <Td className="tabular">{attempts}</Td>
              <Td className="whitespace-nowrap text-muted">{relTime(t.updatedAt)}</Td>
              <Td>
                <div className="flex items-center gap-1">
                  <Link href={`/admin/tests/${t.id}`} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-paper-2 hover:text-ink" title="Edit">
                    <Pencil size={15} />
                  </Link>
                  <Link href={`/admin/tests/${t.id}/preview`} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-paper-2 hover:text-ink" title="Preview">
                    <Eye size={15} />
                  </Link>
                  <form action={setTestMeta}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="op" value="duplicate" />
                    <button className="h-8 rounded-lg px-2 text-[12px] font-semibold text-muted hover:bg-paper-2 hover:text-ink">Duplicate</button>
                  </form>
                  <form action={setTestMeta}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="op" value={t.status === "archived" ? "unarchive" : "archive"} />
                    <button className="h-8 rounded-lg px-2 text-[12px] font-semibold text-muted hover:bg-paper-2 hover:text-ink">{t.status === "archived" ? "Restore" : "Archive"}</button>
                  </form>
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
