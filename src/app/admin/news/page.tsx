import Link from "next/link";
import { desc } from "drizzle-orm";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { aiEnabled } from "@/lib/ai";
import { fmtNewsDate, lastNewsSync } from "@/lib/news";
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select, Textarea, buttonClass } from "@/components/ui";
import { CoverField } from "../content/cover-field";
import { deleteNews, saveNews } from "./actions";
import { ImportSchoolNews } from "./import-button";

export const metadata = { title: "News" };
// AI cover pictures can take a while
export const maxDuration = 300;

export default async function AdminNews({ searchParams }: { searchParams: Promise<{ edit?: string; new?: string }> }) {
  await requireUser(["admin", "content_manager"]);
  const sp = await searchParams;
  const db = await getDb();
  const items = await db.select().from(schema.news).orderBy(desc(schema.news.publishedAt));
  const lastSync = await lastNewsSync();
  const editing = sp.edit ? items.find((n) => n.id === sp.edit) : null;
  const showForm = Boolean(sp.new || editing);
  // date input value in Tashkent time
  const day = (d: Date) => new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10);

  return (
    <div>
      <PageHeader
        eyebrow="Content"
        title="News"
        subtitle="Shown to students and on the public News page."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/news" target="_blank" className={buttonClass("ghost", "md")}>
              <ExternalLink size={15} /> View page
            </Link>
            <Link href="/admin/news?new=1" className={buttonClass("primary", "md")}>
              <Plus size={15} /> New post
            </Link>
          </div>
        }
      />
      <div className="mb-5">
        <ImportSchoolNews last={lastSync} />
      </div>

      {showForm ? (
        <Card className="mb-5">
          <CardHeader title={editing ? "Edit post" : "New post"} />
          <form action={saveNews} className="grid gap-4 p-5 lg:grid-cols-2">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <Field label="Title" className="lg:col-span-2">
              <Input name="title" defaultValue={editing?.title} required />
            </Field>
            <Field label="Short text (shown on the card)" className="lg:col-span-2">
              <Input name="summary" defaultValue={editing?.summary} maxLength={400} />
            </Field>
            <Field label="Cover image" className="lg:col-span-2">
              <CoverField key={editing?.id ?? "new"} name="thumbnailUrl" defaultValue={editing?.coverUrl ?? ""} defaultBlur={editing?.coverBlur ?? undefined} blob={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} ai={aiEnabled()} />
            </Field>
            <Field label="Text" className="lg:col-span-2">
              <Textarea name="body" rows={10} defaultValue={editing?.body ?? ""} placeholder="Paragraphs separated by an empty line" />
            </Field>
            <Field label="Date">
              <Input name="date" type="date" defaultValue={editing ? day(editing.publishedAt) : day(new Date())} />
            </Field>
            <Field label="Status">
              <Select name="status" defaultValue={editing?.status ?? "published"}>
                <option value="published">Published</option>
                <option value="draft">Draft (hidden)</option>
              </Select>
            </Field>
            <div className="flex flex-wrap gap-2 lg:col-span-2">
              <Button variant="dark">Save</Button>
              <Link href="/admin/news" className={buttonClass("ghost", "md")}>
                Cancel
              </Link>
            </div>
          </form>
          {editing ? (
            <form action={deleteNews} className="border-t border-line px-5 py-3">
              <input type="hidden" name="id" value={editing.id} />
              <button className="text-[13px] font-semibold text-bad hover:underline">Delete this post</button>
            </form>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <div className="divide-y divide-line">
          {items.map((n) => (
            <div key={n.id} className="flex items-center gap-4 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{n.title}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                  {fmtNewsDate(n.publishedAt)}
                  {n.status === "draft" ? <Badge tone="amber">Draft</Badge> : null}
                  {n.sourceId ? <Badge>From the school website</Badge> : null}
                </div>
              </div>
              <Link href={`/admin/news?edit=${n.id}`} className={buttonClass("outline", "sm")}>
                <Pencil size={14} /> Edit
              </Link>
            </div>
          ))}
          {!items.length ? <p className="px-5 py-10 text-center text-[14px] text-muted">No posts yet. Import the school&apos;s news or write the first one.</p> : null}
        </div>
      </Card>
    </div>
  );
}
