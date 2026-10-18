import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import type { TestContent } from "@/lib/tests/types";
import { Badge } from "@/components/ui";
import { PreviewRunner } from "./preview-runner";

export const metadata = { title: "Preview" };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(["admin", "content_manager", "teacher"]);
  const { id } = await params;
  const db = await getDb();
  const [t] = await db.select().from(schema.tests).where(eq(schema.tests.id, id));
  if (!t) notFound();
  let content = t.draft as TestContent | null;
  if (!content && t.currentVersionId) content = (await db.select().from(schema.testVersions).where(eq(schema.testVersions.id, t.currentVersionId)))[0].content as TestContent;
  if (!content) notFound();
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href={`/admin/tests/${id}`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
          <ChevronLeft size={15} /> Back to builder
        </Link>
        <Badge tone="amber">{t.draft ? "Previewing unpublished draft" : "Previewing published version"}</Badge>
      </div>
      <PreviewRunner content={content} />
    </div>
  );
}
