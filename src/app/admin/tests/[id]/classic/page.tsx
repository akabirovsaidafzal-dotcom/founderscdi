import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { toLegacy } from "@/lib/tests/to-legacy";
import type { TestContent } from "@/lib/tests/types";
import { PageHeader } from "@/components/ui";
import { ClassicEditor } from "../../classic/editor";

export const metadata = { title: "Edit test" };

export default async function ClassicEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(["admin", "content_manager"]);
  const { id } = await params;
  const db = await getDb();
  const [t] = await db.select().from(schema.tests).where(eq(schema.tests.id, id));
  if (!t) notFound();
  const [v] = t.currentVersionId ? await db.select().from(schema.testVersions).where(eq(schema.testVersions.id, t.currentVersionId)) : [];
  const content = (t.draft ?? v?.content) as TestContent | undefined;
  if (!content) notFound();
  return (
    <div>
      <PageHeader eyebrow="Test bank" title={t.title} subtitle={t.draft ? "Showing your unpublished draft." : undefined} />
      <ClassicEditor blob={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} testId={t.id} initial={toLegacy(content)} advancedHref={`/admin/tests/${t.id}`} />
    </div>
  );
}
