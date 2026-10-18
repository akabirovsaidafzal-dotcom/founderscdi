import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { StudentProgressView } from "@/components/progress-view";

export const metadata = { title: "Progress tracker" };

export default async function ProgressPage() {
  const u = await requireUser(["student"]);
  return (
    <div>
      <PageHeader
        eyebrow="Analysis"
        title="Progress tracker"
        subtitle="How each section and each question type is moving — calculated only from different tests, so repeating a test you already know never counts as improvement."
      />
      <StudentProgressView studentId={u.id} targetBand={u.targetBand} linkBase="/student" />
    </div>
  );
}
