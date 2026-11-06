import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { aiEnabled } from "@/lib/ai";
import { byBook, cambridgeTests, CAMBRIDGE_SKILLS } from "@/lib/cambridge";
import { Badge, Card, EmptyState, PageHeader, SkillIcon, cx } from "@/components/ui";
import { BookActions, BookImporter, RowActions } from "./client";

export const metadata = { title: "Cambridge tests" };

const LABEL = { listening: "Listening", reading: "Reading", writing: "Writing" } as const;

export default async function AdminCambridgePage() {
  await requireUser(["admin", "content_manager"]);
  const books = byBook(await cambridgeTests());
  const nextBook = books.length ? Math.max(...books.map((b) => b.book)) + 1 : 18;

  return (
    <div>
      <PageHeader
        eyebrow="Content"
        title="Cambridge tests"
        subtitle="Cambridge IELTS Academic books for the students’ Cambridge tests section. Upload a book or a single test as PDF, convert it, review it in the editor and publish. Speaking is skipped."
      />

      <BookImporter suggestedBook={nextBook} blob={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} ai={aiEnabled()} />

      {!books.length ? (
        <div className="mt-6">
          <EmptyState title="No Cambridge books yet" body="Upload the first book above." />
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {books.map(({ book, tests }) => {
            const all = tests.flatMap((t) => CAMBRIDGE_SKILLS.map((s) => t.skills[s]).filter((x) => !!x));
            const live = all.filter((r) => r.status === "published").length;
            return (
              <Card key={book} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                  <div>
                    <div className="font-display text-[19px] font-extrabold">Cambridge IELTS {book}</div>
                    <div className="text-[12.5px] text-muted">
                      {tests.length} test{tests.length === 1 ? "" : "s"} · {live} of {all.length} papers live
                    </div>
                  </div>
                  <BookActions book={book} />
                </div>
                <div className="overflow-x-auto thin-scroll">
                  <table className="w-full min-w-[760px] border-collapse text-[13.5px]">
                    <thead>
                      <tr className="border-b border-line text-left text-[11.5px] font-semibold uppercase tracking-wide text-muted">
                        <th className="px-5 py-2.5 font-semibold">Paper</th>
                        <th className="px-3 py-2.5 font-semibold">Status</th>
                        <th className="px-3 py-2.5 font-semibold">Questions</th>
                        <th className="px-3 py-2.5 font-semibold">Updated</th>
                        <th className="px-5 py-2.5 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="[&>tr]:border-b [&>tr]:border-line/70 [&>tr:last-child]:border-0">
                      {tests.flatMap(({ test, skills }) =>
                        CAMBRIDGE_SKILLS.map((s) => {
                          const r = skills[s];
                          if (!r) return null;
                          return (
                            <tr key={r.id} className="hover:bg-paper/60">
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-2.5">
                                  <SkillIcon skill={s} className={cx("h-4 w-4", s === "listening" ? "text-listening" : s === "reading" ? "text-reading" : "text-writing")} />
                                  <span className="font-semibold">Test {test}</span>
                                  <span className="text-muted">{LABEL[s]}</span>
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                {r.status === "published" ? <Badge tone="green">Live</Badge> : <Badge tone="neutral">{r.questionCount === null ? "Draft" : "Hidden"}</Badge>}
                                {r.hasDraft && r.questionCount !== null ? (
                                  <Badge tone="amber" className="ml-1.5">
                                    Unpublished changes
                                  </Badge>
                                ) : null}
                              </td>
                              <td className="tabular px-3 py-3 text-ink-2">{r.questionCount ?? "—"}</td>
                              <td className="px-3 py-3 text-muted">{r.updatedAt.toISOString().slice(0, 10)}</td>
                              <td className="px-5 py-3">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Link href={`/admin/tests/${r.id}/classic`} className="rounded-lg border border-line-2 px-2.5 py-1 text-[12.5px] font-semibold hover:border-ink/40">
                                    Review & edit
                                  </Link>
                                  {r.questionCount !== null ? (
                                    <Link href={`/admin/tests/${r.id}/preview`} className="rounded-lg border border-line-2 px-2.5 py-1 text-[12.5px] font-semibold hover:border-ink/40">
                                      Preview
                                    </Link>
                                  ) : null}
                                  <RowActions id={r.id} live={r.status === "published"} hasDraft={r.hasDraft} />
                                </div>
                              </td>
                            </tr>
                          );
                        }),
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
