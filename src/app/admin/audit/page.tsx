import { desc, ilike, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { fmtDateTime } from "@/lib/dates";
import { Card, PageHeader, Table, Td } from "@/components/ui";

export const metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireUser(["admin"]);
  const sp = await searchParams;
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.auditLogs)
    .where(sp.q ? ilike(schema.auditLogs.action, `%${sp.q}%`) : undefined)
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(300);
  const actorIds = [...new Set(rows.map((r) => r.actorId).filter(Boolean))] as string[];
  const actors = actorIds.length ? await db.select({ id: schema.users.id, name: schema.users.fullName }).from(schema.users).where(inArray(schema.users.id, actorIds)) : [];
  return (
    <div>
      <PageHeader eyebrow="System" title="Audit log" subtitle="Who did what and when — the last 300 events." />
      <form className="mb-4">
        <input name="q" defaultValue={sp.q} placeholder="Filter by action, e.g. points, test.publish, student" className="h-11 w-full max-w-md rounded-2xl border border-line bg-card px-4 text-[14px] outline-none focus:border-ink" />
      </form>
      <Card className="overflow-hidden">
        <Table head={["When", "Who", "Action", "Entity", "Details"]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <Td className="whitespace-nowrap text-muted">{fmtDateTime(r.createdAt)}</Td>
              <Td className="font-semibold">{actors.find((a) => a.id === r.actorId)?.name ?? "system"}</Td>
              <Td className="font-mono text-[12px]">{r.action}</Td>
              <Td className="text-[12px] text-muted">
                {r.entityType}
                {r.entityId ? ` · ${r.entityId}` : ""}
              </Td>
              <Td className="max-w-[360px] truncate font-mono text-[11.5px] text-muted">{Object.keys(r.details).length ? JSON.stringify(r.details) : ""}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
