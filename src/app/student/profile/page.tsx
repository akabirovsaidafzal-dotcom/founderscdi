import { asc, desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { Avatar, Badge, Card, CardHeader, PageHeader } from "@/components/ui";
import { ProfileForms } from "./forms";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const u = await requireUser(["student"]);
  const db = await getDb();
  const teachers = await db.select({ id: schema.users.id, name: schema.users.fullName }).from(schema.users).where(eq(schema.users.role, "teacher")).orderBy(asc(schema.users.fullName));
  const changes = await db.select().from(schema.teacherChanges).where(eq(schema.teacherChanges.studentId, u.id)).orderBy(desc(schema.teacherChanges.createdAt));
  const tname = (id: string | null) => teachers.find((t) => t.id === id)?.name ?? "—";
  return (
    <div>
      <PageHeader eyebrow="Account" title="Profile" />
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <div className="space-y-5">
          <Card className="p-6 text-center">
            <Avatar name={u.fullName} size={72} className="mx-auto" />
            <div className="mt-3 font-display text-[20px] font-extrabold">{u.fullName}</div>
            <div className="mt-1 flex justify-center gap-2">
              <Badge tone={u.isFounders ? "red" : "neutral"}>{u.isFounders ? "Founders student" : "External student"}</Badge>
            </div>
            <div className="mt-5 rounded-2xl border border-dashed border-line-2 bg-paper px-4 py-3">
              <div className="text-[11.5px] font-semibold uppercase tracking-widest text-muted">Student ID</div>
              <div className="font-display tabular text-[28px] font-extrabold tracking-wider">{u.publicId}</div>
              <div className="text-[12px] text-muted">Give this ID to staff to receive points or access</div>
            </div>
            <div className="mt-4 text-[13px] text-muted">
              Teacher: <b className="text-ink">{tname(u.teacherId)}</b>
            </div>
            {u.groupName ? <div className="text-[13px] text-muted">Group: {u.groupName}</div> : null}
          </Card>
          <Card>
            <CardHeader title="Teacher history" subtitle="Changing teacher never deletes your results." />
            <div className="divide-y divide-line px-5 pb-3 text-[13px]">
              {changes.map((c) => (
                <div key={c.id} className="py-2.5">
                  <div>
                    {c.fromTeacherId ? `${tname(c.fromTeacherId)} → ` : ""}
                    <b>{tname(c.toTeacherId)}</b>
                  </div>
                  <div className="text-[11.5px] text-muted">
                    {fmtDate(c.effectiveDate)} · <span className="capitalize">{c.status}</span>
                  </div>
                </div>
              ))}
              {!changes.length ? <div className="py-4 text-muted">No teacher yet.</div> : null}
            </div>
          </Card>
        </div>
        <ProfileForms teachers={teachers} current={{ teacherId: u.teacherId, phone: u.phone ?? "", examDate: u.examDate ?? "", targetBand: u.targetBand ?? 7 }} />
      </div>
    </div>
  );
}
