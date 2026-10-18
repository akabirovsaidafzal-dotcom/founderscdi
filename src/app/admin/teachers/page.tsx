import { inArray, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { relTime } from "@/lib/dates";
import { Avatar, Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select, Table, Td } from "@/components/ui";
import { FlashNotice } from "@/components/flash-notice";
import { createStaff, resetPassword, setUserStatus, toggleAllStudents } from "../people-actions";

export const metadata = { title: "Teachers & staff" };

const ROLE: Record<string, string> = { teacher: "Teacher", admin: "Super admin", content_manager: "Content manager" };

export default async function StaffPage() {
  await requireUser(["admin"]);
  const db = await getDb();
  const staff = await db
    .select({
      u: schema.users,
      students: sql<number>`(select count(*)::int from ${schema.users} s where s.teacher_id = ${schema.users.id} and s.role = 'student')`,
    })
    .from(schema.users)
    .where(inArray(schema.users.role, ["teacher", "admin", "content_manager"]))
    .orderBy(schema.users.role, schema.users.fullName);
  return (
    <div>
      <PageHeader eyebrow="People" title="Teachers & staff" subtitle="Roles: Super admin — everything. Teacher — their own students, plans, assignments, writing and reports (no scoring rules, keys or rewards). Content manager — tests, vocabulary and library only, no student records." />
      <FlashNotice />
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <Table head={["Name", "Role", "Username / ID", "Students", "Last active", "Access", ""]}>
            {staff.map(({ u, students }) => (
              <tr key={u.id} className={u.status === "suspended" ? "opacity-50" : ""}>
                <Td>
                  <span className="flex items-center gap-2.5">
                    <Avatar name={u.fullName} size={30} />
                    <span>
                      <span className="block font-semibold">{u.fullName}</span>
                      {u.bio ? <span className="block text-[11.5px] text-muted">{u.bio}</span> : null}
                    </span>
                  </span>
                </Td>
                <Td>
                  <Badge tone={u.role === "admin" ? "dark" : u.role === "teacher" ? "red" : "blue"}>{ROLE[u.role]}</Badge>
                </Td>
                <Td className="font-mono text-[12px]">
                  {u.username}
                  <div className="text-muted">{u.publicId}</div>
                </Td>
                <Td className="tabular">{u.role === "teacher" ? students : "—"}</Td>
                <Td className="text-muted">{u.lastActiveAt ? relTime(u.lastActiveAt) : "never"}</Td>
                <Td>
                  {u.role === "teacher" ? (
                    <form action={toggleAllStudents}>
                      <input type="hidden" name="id" value={u.id} />
                      <button className="text-[12px] font-semibold text-muted hover:text-ink">{u.meta?.allStudents ? "All students ✓" : "Own students"}</button>
                    </form>
                  ) : (
                    <span className="text-[12px] text-muted">—</span>
                  )}
                </Td>
                <Td>
                  <div className="flex gap-2">
                    <form action={resetPassword}>
                      <input type="hidden" name="id" value={u.id} />
                      <button className="text-[12px] font-semibold text-muted hover:text-ink">Reset password</button>
                    </form>
                    <form action={setUserStatus}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="status" value={u.status === "active" ? "suspended" : "active"} />
                      <button className="text-[12px] font-semibold text-red-600">{u.status === "active" ? "Suspend" : "Reactivate"}</button>
                    </form>
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card className="h-fit">
          <CardHeader title="Add staff account" />
          <form action={createStaff} className="grid gap-3 p-5">
            <Field label="Full name">
              <Input name="fullName" required />
            </Field>
            <Field label="Username" hint="Used to sign in (lowercase, e.g. madina.rahimova)">
              <Input name="username" required pattern="[a-z0-9._-]{3,}" />
            </Field>
            <Field label="Role">
              <Select name="role" defaultValue="teacher">
                <option value="teacher">Teacher</option>
                <option value="content_manager">Content manager</option>
                <option value="admin">Super admin</option>
              </Select>
            </Field>
            <Field label="Short bio (optional)">
              <Input name="bio" placeholder="IELTS 8.5 · 5+ yrs" />
            </Field>
            <Field label="Password" hint="Leave empty to generate one">
              <Input name="password" />
            </Field>
            <Button>Create account</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
