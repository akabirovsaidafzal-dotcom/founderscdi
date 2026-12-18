import Link from "next/link";
import { asc, desc, eq, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { REASON_LABEL } from "@/lib/points";
import { fmtDateTime } from "@/lib/dates";
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Table, Td, cx } from "@/components/ui";
import { decide, saveReward } from "./actions";

export const metadata = { title: "IELTSPoints & rewards" };

export default async function RewardsAdmin() {
  await requireUser(["admin"]);
  const db = await getDb();
  const rewards = await db.select().from(schema.rewards).orderBy(asc(schema.rewards.sort));
  const reds = await db
    .select({ r: schema.redemptions, title: schema.rewards.title, name: schema.users.fullName, publicId: schema.users.publicId })
    .from(schema.redemptions)
    .innerJoin(schema.rewards, eq(schema.rewards.id, schema.redemptions.rewardId))
    .innerJoin(schema.users, eq(schema.users.id, schema.redemptions.studentId))
    .orderBy(desc(schema.redemptions.createdAt))
    .limit(100);
  const tx = await db
    .select({ t: schema.pointTransactions, name: schema.users.fullName })
    .from(schema.pointTransactions)
    .innerJoin(schema.users, eq(schema.users.id, schema.pointTransactions.studentId))
    .orderBy(desc(schema.pointTransactions.createdAt))
    .limit(40);
  const [tot] = await db.select({ earned: sql<number>`coalesce(sum(amount) filter (where amount > 0), 0)::int`, spent: sql<number>`coalesce(-sum(amount) filter (where reason = 'redemption'), 0)::int` }).from(schema.pointTransactions);

  return (
    <div>
      <PageHeader eyebrow="Operations" title="IELTSPoints & rewards" subtitle={`${Number(tot?.earned ?? 0).toLocaleString()} points earned in total · ${Number(tot?.spent ?? 0).toLocaleString()} spent. Earning rules are in Settings; every change is in the transaction log.`} action={<Link href="/admin/settings" className="text-[13px] font-semibold text-red">Earning rules →</Link>} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <CardHeader title="Redemption requests" subtitle="Rejecting refunds the points." />
          <Table head={["Student", "Reward", "Cost", "Status", "Requested", ""]}>
            {reds.map(({ r, title, name, publicId }) => (
              <tr key={r.id}>
                <Td>
                  <Link href={`/teacher/students/${r.studentId}?tab=points`} className="font-semibold hover:text-red">
                    {name}
                  </Link>
                  <div className="text-[12px] text-muted">{publicId}</div>
                </Td>
                <Td>{title}</Td>
                <Td className="tabular">{r.cost}</Td>
                <Td>
                  <Badge tone={r.status === "pending" ? "amber" : r.status === "rejected" ? "red" : "green"}>{r.status}</Badge>
                </Td>
                <Td className="text-muted">{fmtDateTime(r.createdAt)}</Td>
                <Td>
                  <div className="flex gap-1">
                    {(r.status === "pending" ? (["approved", "rejected"] as const) : r.status === "approved" ? (["fulfilled", "rejected"] as const) : []).map((d) => (
                      <form key={d} action={decide}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="decision" value={d} />
                        <button className={cx("h-7 rounded-lg px-2 text-[12px] font-semibold", d === "rejected" ? "text-red-600 hover:bg-red-50" : "text-green hover:bg-green-50")}>{d === "approved" ? "Approve" : d === "fulfilled" ? "Mark given" : "Reject"}</button>
                      </form>
                    ))}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
          {!reds.length ? <div className="p-6 text-center text-[13px] text-muted">No requests yet.</div> : null}
        </Card>
        <div className="space-y-5">
          {rewards.map((r) => (
            <Card key={r.id} className="p-4">
              <form action={saveReward} className="grid gap-2">
                <input type="hidden" name="id" value={r.id} />
                <div className="grid grid-cols-[minmax(0,1fr)_100px] gap-2">
                  <Input name="title" aria-label="Reward title" defaultValue={r.title} />
                  <Input name="cost" type="number" aria-label="Cost (points)" defaultValue={r.cost} />
                </div>
                <Input name="description" aria-label="Description" defaultValue={r.description} />
                <div className="grid grid-cols-2 gap-2">
                  <Input name="stock" type="number" aria-label="Stock" placeholder="Stock (empty = unlimited)" defaultValue={r.stock ?? ""} />
                  <Input name="perStudentLimit" type="number" aria-label="Limit per student" placeholder="Limit per student" defaultValue={r.perStudentLimit ?? ""} />
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[13px]">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" name="requiresApproval" defaultChecked={r.requiresApproval} className="h-4 w-4" /> Needs approval
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" name="active" defaultChecked={r.active} className="h-4 w-4" /> Active
                  </label>
                  <Button size="sm" variant="dark" className="ml-auto">
                    Save
                  </Button>
                </div>
              </form>
            </Card>
          ))}
          <Card>
            <CardHeader title="New reward" />
            <form action={saveReward} className="grid gap-2 p-5">
              <Field label="Title">
                <Input name="title" required />
              </Field>
              <Field label="Description">
                <Input name="description" />
              </Field>
              <Field label="Cost (points)">
                <Input name="cost" type="number" defaultValue={200} />
              </Field>
              <input type="hidden" name="requiresApproval" value="on" />
              <input type="hidden" name="active" value="on" />
              <Button>Create reward</Button>
            </form>
          </Card>
        </div>
      </div>
      <Card className="mt-5 overflow-hidden">
        <CardHeader title="Latest transactions" subtitle="Every point change." />
        <Table head={["Student", "Reason", "Amount", "Note", "When"]}>
          {tx.map(({ t, name }) => (
            <tr key={t.id}>
              <Td className="font-semibold">{name}</Td>
              <Td>{REASON_LABEL[t.reason] ?? t.reason}</Td>
              <Td className={cx("tabular font-bold", t.amount > 0 ? "text-green" : "text-red-600")}>{t.amount > 0 ? `+${t.amount}` : t.amount}</Td>
              <Td className="text-muted">{t.note ?? ""}</Td>
              <Td className="text-muted">{fmtDateTime(t.createdAt)}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
