import { CoverField } from "./cover-field";
import { StudyPackEditor } from "./study-pack-editor";
import { aiEnabled } from "@/lib/ai";
import { FilePicker, SubmitButton } from "@/components/choice";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { Plus, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { fmtDateTime, relTime } from "@/lib/dates";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Table, Td, Textarea, buttonClass } from "@/components/ui";
import { deleteLibraryItem, importLibrary, saveLibraryItem } from "./actions";
import { UploadInput } from "@/components/upload-input";

export const metadata = { title: "Library" };
// AI cover pictures and study-pack generation can take a while
export const maxDuration = 300;

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ edit?: string; new?: string }> }) {
  await requireUser(["admin", "content_manager"]);
  const sp = await searchParams;
  const db = await getDb();
  const items = await db.select().from(schema.libraryItems).orderBy(desc(schema.libraryItems.createdAt));
  const editing = sp.edit ? items.find((i) => i.id === sp.edit) : null;
  const showForm = Boolean(sp.new || editing);
  return (
    <div>
      <PageHeader
        eyebrow="Content"
        title="Library"
        subtitle="Articles, videos, podcasts and sample essays."
        action={
          <Link href="/admin/content?new=1" className={buttonClass("primary", "md")}>
            <Plus size={16} /> Add material
          </Link>
        }
      />
      {showForm ? (
        <Card className="mb-5">
          <CardHeader title={editing ? "Edit material" : "New material"} />
          <form action={saveLibraryItem} className="grid gap-4 p-5 lg:grid-cols-2">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <Field label="Type">
              <Select name="kind" defaultValue={editing?.kind ?? "article"}>
                <option value="article">Article</option>
                <option value="video">Video (YouTube or MP4 link)</option>
                <option value="podcast">Podcast (MP3 link)</option>
                <option value="essay">Sample essay</option>
              </Select>
            </Field>
            <Field label="Title">
              <Input name="title" defaultValue={editing?.title} required />
            </Field>
            <Field label="Short summary" className="lg:col-span-2">
              <Input name="summary" defaultValue={editing?.summary} />
            </Field>
            <Field label="Link (YouTube, MP3, MP4 or web page)">
              <UploadInput name="url" defaultValue={editing?.url ?? ""} placeholder="https://" accept="audio/*,video/mp4,application/pdf" blob={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} />
            </Field>
            <Field label="Cover image (optional)" className="lg:col-span-2">
              <CoverField key={editing?.id ?? "new"} name="thumbnailUrl" defaultValue={editing?.thumbnailUrl ?? ""} defaultBlur={editing?.extras?.coverBlur} blob={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} ai={aiEnabled()} />
            </Field>
            <Field label="Text (article body, essay or transcript)" className="lg:col-span-2">
              <Textarea name="body" rows={10} defaultValue={editing?.body ?? ""} />
            </Field>
            <div className="rounded-2xl border border-line bg-paper/60 p-4 lg:col-span-2">
              <div className="mb-3 text-[13px] font-semibold text-ink-2">Study pack (shown under the text)</div>
              <StudyPackEditor key={editing?.id ?? "new"} quiz={editing?.extras?.quiz ?? []} vocab={editing?.extras?.vocab ?? []} ai={aiEnabled()} />
            </div>
            <div className="grid grid-cols-3 gap-3 lg:col-span-2">
              <Field label="Level">
                <Input name="level" defaultValue={editing?.level ?? ""} placeholder="B2 / C1" />
              </Field>
              <Field label="Band (essays)">
                <Input name="band" type="number" step="0.5" defaultValue={editing?.band ?? ""} />
              </Field>
              <Field label="Minutes">
                <Input name="minutes" type="number" defaultValue={editing?.minutes ?? ""} />
              </Field>
            </div>
            <div className="lg:col-span-2">
              <div className="mb-1.5 text-[13px] font-semibold text-ink-2">Skills</div>
              <div className="flex flex-wrap gap-3 text-[13.5px]">
                {["listening", "reading", "writing", "speaking", "vocabulary"].map((s) => (
                  <label key={s} className="flex items-center gap-1.5 capitalize">
                    <input type="checkbox" name="skills" value={s} defaultChecked={editing?.skills.includes(s)} className="h-4 w-4 accent-[#ED1515]" /> {s}
                  </label>
                ))}
              </div>
            </div>
            <Field label="Status">
              <Select name="status" defaultValue={editing?.status ?? "draft"}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published</option>
                <option value="scheduled">Scheduled</option>
              </Select>
            </Field>
            <Field label="Publish at (for scheduled)">
              <Input type="datetime-local" name="publishAt" />
            </Field>
            <div className="flex gap-2 lg:col-span-2">
              <Button>Save</Button>
              <Link href="/admin/content" className={buttonClass("ghost", "md")}>
                Cancel
              </Link>
            </div>
          </form>
        </Card>
      ) : null}
      {items.length ? (
        <Card className="overflow-hidden">
          <Table head={["Title", "Type", "Status", "Created", ""]}>
            {items.map((i) => (
              <tr key={i.id}>
                <Td>
                  <Link href={`/admin/content?edit=${i.id}`} className="font-semibold hover:text-red">
                    {i.title}
                  </Link>
                  <div className="text-[12px] text-muted">{i.summary.slice(0, 80)}</div>
                </Td>
                <Td>
                  <Badge className="capitalize">{i.kind}</Badge>
                </Td>
                <Td>
                  <Badge tone={i.status === "published" ? "green" : i.status === "scheduled" ? "blue" : "neutral"}>{i.status === "scheduled" ? `scheduled ${fmtDateTime(i.publishAt)}` : i.status}</Badge>
                </Td>
                <Td className="text-muted">{relTime(i.createdAt)}</Td>
                <Td>
                  {i.status !== "draft" ? (
                    <form action={deleteLibraryItem}>
                      <input type="hidden" name="id" value={i.id} />
                      <button className="text-[12.5px] font-semibold text-muted hover:text-red">Unpublish</button>
                    </form>
                  ) : null}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <EmptyState title="The library is empty" body="Shown to students under Library." action={<Link href="/admin/content?new=1" className={buttonClass("primary", "md")}>Add the first item</Link>} />
      )}
      <Card className="mt-5">
        <CardHeader title="Import" subtitle="JSON from the File converter, or CSV: kind, title, summary, url, body, skills, level, band, minutes, status" />
        <form action={importLibrary} className="flex flex-wrap items-center gap-3 p-5">
          <FilePicker name="file" accept=".csv,.json" required compact label="Choose a .json or .csv file" />
          <SubmitButton pendingText="Importing…">
            <Upload size={14} /> Import
          </SubmitButton>
        </form>
      </Card>
    </div>
  );
}
