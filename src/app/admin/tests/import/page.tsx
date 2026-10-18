import { requireUser } from "@/lib/auth";
import { TABULAR_TEMPLATE_HEADERS, TABULAR_TYPES } from "@/lib/tests/tabular";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { ImportForm } from "./form";

export const metadata = { title: "Import tests" };

export default async function ImportPage() {
  await requireUser(["admin", "content_manager"]);
  return (
    <div>
      <PageHeader eyebrow="Content" title="Bulk import tests" subtitle="Upload many tests at once. Every file is validated; tests with problems are saved as drafts with a list of what to fix." />
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <ImportForm />
        <div className="space-y-5">
          <Card>
            <CardHeader title="Supported formats" />
            <ul className="space-y-2 p-5 text-[13.5px] text-ink-2">
              <li>
                <b>JSON — old founderscdi.uz export</b> (the format of your 60 current tests). Drop the files in as they are.
              </li>
              <li>
                <b>JSON — Founders CDI format</b> (exported from this builder).
              </li>
              <li>
                <b>Excel (.xlsx) or CSV</b> — one row per question, columns below. Several tests can share one sheet (grouped by <code>test_title</code>).
              </li>
            </ul>
          </Card>
          <Card>
            <CardHeader title="Spreadsheet columns" />
            <div className="p-5 text-[13px]">
              <div className="flex flex-wrap gap-1.5">
                {TABULAR_TEMPLATE_HEADERS.map((h) => (
                  <code key={h} className="rounded-md bg-paper-2 px-1.5 py-0.5 text-[12px]">
                    {h}
                  </code>
                ))}
              </div>
              <p className="mt-3 text-muted">
                <b className="text-ink">type</b>: {TABULAR_TYPES.join(", ")}.
              </p>
              <p className="mt-2 text-muted">
                Options: <code>A) first | B) second</code>. Several correct answers or alternatives: <code>colour | color</code>. Put <code>passage_text</code> and <code>audio_url</code> on the first row of each part only.
              </p>
              <a href="/api/admin/test-template.csv" className="mt-3 inline-block font-semibold text-red">
                Download a sample CSV →
              </a>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
