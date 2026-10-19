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
        subtitle="By section and question type. Repeated tests don’t count."
      />
      <StudentProgressView studentId={u.id} targetBand={u.targetBand} linkBase="/student" />
    </div>
  );
}
