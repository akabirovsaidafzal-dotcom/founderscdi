import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { canSeeStudent, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { loadAttempt } from "@/lib/attempts";
import { AttemptReport } from "@/components/attempt-report";

export const metadata = { title: "Attempt analysis" };

export default async function StaffAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(["teacher", "admin"]);
  const { id } = await params;
  const loaded = await loadAttempt(id);
  if (!loaded) notFound();
  const db = await getDb();
  const [s] = await db.select().from(schema.users).where(eq(schema.users.id, loaded.attempt.studentId));
  if (!s || !canSeeStudent(u, s)) notFound();
  return (
    <>
      <Link href={`/teacher/students/${s.id}?tab=results`} className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
        <ChevronLeft size={15} /> {s.fullName}
      </Link>
      {loaded.attempt.status === "in_progress" ? (
        <p className="text-[14px] text-muted">This test is still in progress.</p>
      ) : (
        <AttemptReport loaded={loaded} viewer="staff" student={{ id: s.id, fullName: s.fullName, targetBand: s.targetBand }} />
      )}
    </>
  );
}
