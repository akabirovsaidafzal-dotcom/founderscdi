import { FilePicker, SubmitButton } from "@/components/choice";
import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { Badge, Button, Card, CardHeader, Field, Input, Notice, PageHeader, Select, Tabs, Textarea, buttonClass, cx } from "@/components/ui";
import { deleteWord, importWords, saveTypingText, saveUnit, saveWord } from "./actions";
import { VocabTools } from "./vocab-tools";
import { RecheckLevels, TopicWithAi } from "./topic-ai";
import { aiEnabled } from "@/lib/ai";

export const metadata = { title: "Vocabulary & typing" };

export default async function VocabAdmin({ searchParams }: { searchParams: Promise<{ tab?: string; unit?: string; text?: string; ai_error?: string }> }) {
  await requireUser(["admin", "content_manager"]);
  const sp = await searchParams;
  const tab = sp.tab === "typing" ? "typing" : "vocab";
  const db = await getDb();
  const units = await db
    .select({ u: schema.vocabUnits, n: sql<number>`(select count(*)::int from ${schema.vocabWords} w where w.unit_id = ${schema.vocabUnits.id})` })
    .from(schema.vocabUnits)
    .orderBy(asc(schema.vocabUnits.sort));
  const unit = units.find((x) => x.u.id === sp.unit)?.u ?? units[0]?.u;
  const words = unit ? await db.select().from(schema.vocabWords).where(eq(schema.vocabWords.unitId, unit.id)).orderBy(asc(schema.vocabWords.sort)) : [];
  const texts = await db.select().from(schema.typingTexts).orderBy(asc(schema.typingTexts.band), asc(schema.typingTexts.sort));
  const text = texts.find((t) => t.id === sp.text);

  return (
    <div>
      <PageHeader eyebrow="Content" title="Vocabulary & typing" subtitle="20 topic units and typing essays." />
      <Tabs
        active={tab}
        items={[
          { key: "vocab", href: "/admin/vocabulary", label: "Vocabulary units", count: units.length },
          { key: "typing", href: "/admin/vocabulary?tab=typing", label: "Typing essays", count: texts.length },
        ]}
      />
      {tab === "vocab" ? (
        <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <Card className="h-fit p-2">
            {units.map(({ u, n }) => (
              <Link key={u.id} href={`/admin/vocabulary?unit=${u.id}`} className={cx("flex items-center justify-between rounded-xl px-3 py-2 text-[13.5px]", unit?.id === u.id ? "bg-ink text-white" : "hover:bg-paper-2")}>
                <span className="truncate">{u.title}</span>
                <span className="tabular text-[12px] opacity-60">{n}</span>
              </Link>
            ))}
            <form action={saveUnit} className="mt-2 flex gap-1 border-t border-line p-2">
              <input name="title" placeholder="New unit title" required className="h-9 min-w-0 flex-1 rounded-lg border border-line px-2 text-[13px]" />
              <button className="grid h-9 w-9 place-items-center rounded-lg bg-ink text-white" aria-label="Add unit">
                <Plus size={15} />
              </button>
            </form>
            <TopicWithAi ai={aiEnabled()} />
            <RecheckLevels />
          </Card>
          {unit ? (
            <div className="space-y-5">
              {sp.ai_error ? (
                <Notice tone="red" title="The topic was created, but the AI couldn’t write its words">
                  {sp.ai_error} Use “Generate words with AI” below to try again.
                </Notice>
              ) : null}
              <Card>
                <CardHeader
                  title={unit.title}
                  action={
                    <a href={`/api/vocab/pdf?unit=${unit.slug}`} className={buttonClass("outline", "sm")}>
                      <Download size={14} /> PDF
                    </a>
                  }
                />
                <form action={saveUnit} className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_160px_140px]">
                  <input type="hidden" name="id" value={unit.id} />
                  <Field label="Title">
                    <Input name="title" defaultValue={unit.title} />
                  </Field>
                  <Field label="Description">
                    <Input name="description" defaultValue={unit.description} />
                  </Field>
                  <Field label="Icon">
                    <Input name="icon" defaultValue={unit.icon} />
                  </Field>
                  <Field label="Status">
                    <Select name="status" defaultValue={unit.status}>
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </Select>
                  </Field>
                  <div className="sm:col-span-4">
                    <Button variant="dark" size="sm">
                      Save unit
                    </Button>
                  </div>
                </form>
              </Card>
              <VocabTools unitId={unit.id} unitTitle={unit.topic || unit.title} ai={aiEnabled()} />
              {words.map((w) => (
                <Card key={w.id} className="p-4">
                  <form action={saveWord} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
                    <input type="hidden" name="id" value={w.id} />
                    <input type="hidden" name="unitId" value={unit.id} />
                    <Field label="Word">
                      <Input name="word" defaultValue={w.word} />
                    </Field>
                    <Field label="Pronunciation (IPA)">
                      <Input name="ipa" defaultValue={w.ipa} placeholder="/ˈwɜːd/" />
                    </Field>
                    <Field label="Part of speech">
                      <Input name="pos" defaultValue={w.pos} />
                    </Field>
                    <Field label="Level">
                      <Select name="level" defaultValue={w.level}>
                        {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Uzbek">
                      <Input name="uz" defaultValue={w.uz} />
                    </Field>
                    <Field label="Russian">
                      <Input name="ru" defaultValue={w.ru} />
                    </Field>
                    <Field label="Definition" className="sm:col-span-2 lg:col-span-3">
                      <Input name="definition" defaultValue={w.definition} />
                    </Field>
                    <Field label="Example sentence" className="sm:col-span-2 lg:col-span-3">
                      <Input name="example" defaultValue={w.example} />
                    </Field>
                    <Field label="Context text (word-in-context question)" className="sm:col-span-2 lg:col-span-3 2xl:col-span-4">
                      <Textarea name="context" rows={2} defaultValue={w.context} />
                    </Field>
                    <Field label="Collocations (comma-separated)" className="sm:col-span-2 lg:col-span-3 2xl:col-span-2">
                      <Textarea name="collocations" rows={2} defaultValue={w.collocations.join(", ")} />
                    </Field>
                    <div className="flex gap-2 sm:col-span-2 lg:col-span-3 2xl:col-span-6">
                      <Button size="sm" variant="dark">
                        Save
                      </Button>
                    </div>
                  </form>
                  <form action={deleteWord} className="-mt-8 flex justify-end">
                    <input type="hidden" name="id" value={w.id} />
                    <button className="flex items-center gap-1 text-[12px] font-semibold text-muted hover:text-red">
                      <Trash2 size={13} /> Delete word
                    </button>
                  </form>
                </Card>
              ))}
              <Card>
                <CardHeader title="Add a word" />
                <form action={saveWord} className="grid gap-3 p-5 md:grid-cols-3">
                  <input type="hidden" name="unitId" value={unit.id} />
                  <Field label="Word">
                    <Input name="word" required />
                  </Field>
                  <Field label="Part of speech">
                    <Input name="pos" defaultValue="noun" />
                  </Field>
                  <Field label="Level">
                    <Select name="level" defaultValue="C1">
                      {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Definition" className="sm:col-span-2 lg:col-span-3">
                    <Input name="definition" required />
                  </Field>
                  <Field label="Uzbek">
                    <Input name="uz" />
                  </Field>
                  <Field label="Russian">
                    <Input name="ru" />
                  </Field>
                  <Field label="Collocations">
                    <Input name="collocations" />
                  </Field>
                  <Field label="Example" className="md:col-span-3">
                    <Input name="example" />
                  </Field>
                  <Field label="Context text" className="md:col-span-3">
                    <Textarea name="context" rows={2} />
                  </Field>
                  <div>
                    <Button>Add word</Button>
                  </div>
                </form>
              </Card>
              <Card>
                <CardHeader title="Import words (CSV)" subtitle="Columns: word, pos, definition, uz, ru, example, context, collocations, level" />
                <form action={importWords} className="flex flex-wrap items-center gap-3 p-5">
                  <input type="hidden" name="unitId" value={unit.id} />
                  <FilePicker name="file" accept=".csv" required compact label="Choose a .csv file" />
                  <SubmitButton pendingText="Importing…">
                    <Upload size={14} /> Import into “{unit.title}”
                  </SubmitButton>
                </form>
              </Card>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <Card className="h-fit p-2">
            {[6, 7, 8, 9].map((b) => (
              <div key={b} className="mb-2">
                <div className="px-3 pb-1 pt-2 text-[12px] font-bold uppercase tracking-wider text-muted">Band {b}</div>
                {texts
                  .filter((t) => t.band === b)
                  .map((t) => (
                    <Link key={t.id} href={`/admin/vocabulary?tab=typing&text=${t.id}`} className={cx("flex items-center justify-between rounded-xl px-3 py-2 text-[13.5px]", text?.id === t.id ? "bg-ink text-white" : "hover:bg-paper-2")}>
                      <span className="truncate">{t.title}</span>
                      {t.status === "draft" ? <Badge>draft</Badge> : null}
                    </Link>
                  ))}
              </div>
            ))}
          </Card>
          <Card>
            <CardHeader title={text ? "Edit essay" : "Add an essay"} />
            <form action={saveTypingText} className="grid gap-3 p-5">
              {text ? <input type="hidden" name="id" value={text.id} /> : null}
              <div className="grid grid-cols-3 gap-3">
                <Field label="Band">
                  <Select name="band" defaultValue={String(text?.band ?? 7)}>
                    {[6, 7, 8, 9].map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Task type">
                  <Input name="taskType" defaultValue={text?.taskType ?? "Task 2 · Opinion"} />
                </Field>
                <Field label="Status">
                  <Select name="status" defaultValue={text?.status ?? "published"}>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </Select>
                </Field>
              </div>
              <Field label="Title">
                <Input name="title" defaultValue={text?.title} required />
              </Field>
              <Field label="Question / prompt">
                <Textarea name="prompt" rows={2} defaultValue={text?.prompt} />
              </Field>
              <Field label="Essay text">
                <Textarea name="body" rows={16} defaultValue={text?.body} required />
              </Field>
              <div className="flex gap-2">
                <Button>Save essay</Button>
                {text ? (
                  <Link href="/admin/vocabulary?tab=typing" className={buttonClass("ghost", "md")}>
                    New essay
                  </Link>
                ) : null}
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
