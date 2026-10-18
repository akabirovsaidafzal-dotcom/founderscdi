import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { loadAttempt } from "@/lib/attempts";
import { completePlanActivity } from "@/lib/plan";
import { AttemptReport } from "@/components/attempt-report";
import { ExitFullscreen } from "@/components/exit-fullscreen";

export const metadata = { title: "Test analysis" };

export default async function AttemptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ task?: string }> }) {
  const u = await requireUser(["student"]);
  const { id } = await params;
  const sp = await searchParams;
  const loaded = await loadAttempt(id);
  if (!loaded || loaded.attempt.studentId !== u.id) notFound();
  if (loaded.attempt.status === "in_progress") {
    return (
      <div className="py-20 text-center">
        <p className="text-[15px]">This test is still running.</p>
        <Link className="mt-3 inline-block font-semibold text-red" href={`/exam/${id}`}>
          Return to the exam →
        </Link>
      </div>
    );
  }
  if (sp.task) await completePlanActivity(u.id, "review", id);
  return (
    <>
      <ExitFullscreen />
      <Link href="/student/history" className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
        <ChevronLeft size={15} /> History of tests
      </Link>
      <AttemptReport loaded={loaded} viewer="student" student={{ id: u.id, fullName: u.fullName, targetBand: u.targetBand }} />
    </>
  );
}
