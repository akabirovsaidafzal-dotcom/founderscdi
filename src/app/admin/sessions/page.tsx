import Link from "next/link";
import { asc, desc, eq, gte } from "drizzle-orm";
import { Send } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { addDays, fmtDateTime, fmtDay, isoDay } from "@/lib/dates";
import { ensureUpcomingSessions } from "@/lib/mock-registration";
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select, Table, Td, cx } from "@/components/ui";
import { FlashNotice } from "@/components/flash-notice";
import { checkTelegram, retryDelivery, saveSession, sendListNow, sendTestMessage, setAttendance } from "./actions";
import { adminInboxLink } from "@/lib/telegram";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Sunday mocks" };

export default async function SessionsAdmin({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await requireUser(["admin"]);
  await ensureUpcomingSessions();
  const sp = await searchParams;
  const db = await getDb();
  const sessions = await db.select().from(schema.mockSessions).where(gte(schema.mockSessions.date, addDays(isoDay(), -28))).orderBy(asc(schema.mockSessions.date));
  const cur = sessions.find((s) => s.id === sp.s) ?? sessions.find((s) => s.date >= isoDay()) ?? sessions[0];
  const regs = cur
    ? await db
        .select({ r: schema.mockRegistrations, publicId: schema.users.publicId })
        .from(schema.mockRegistrations)
        .leftJoin(schema.users, eq(schema.users.id, schema.mockRegistrations.studentId))
        .where(eq(schema.mockRegistrations.sessionId, cur.id))
        .orderBy(asc(schema.mockRegistrations.createdAt))
    : [];
  const deliveries = await db.select().from(schema.deliveries).orderBy(desc(schema.deliveries.createdAt)).limit(25);
  const tokenSet = Boolean(process.env.TELEGRAM_BOT_TOKEN);
  const inboxLink = tokenSet ? await adminInboxLink() : null;
  const inbox = process.env.TELEGRAM_CHAT_ID || (await getSettings(db)).telegram.chatId;

  return (
    <div>
      <PageHeader eyebrow="Operations" title="Sunday offline mocks" subtitle="Registrations go to @FOUNDERS_IELTS_REGISTRATION." />
      <FlashNotice />
      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#3a3b40] text-white">
            <Send size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[14.5px] font-bold">Fully automatic</div>
            <p className="text-[12.5px] text-muted">
              Lists: 1 day before and 1 hour before. Reminders: 48, 24, 12, 6 and 1 h. Inbox: <b className="text-ink">{/^-?\d+$/.test(inbox) ? "connected chat" : inbox}</b>
              {tokenSet ? null : <span className="text-red-600"> · TELEGRAM_BOT_TOKEN is not set yet</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {inboxLink ? (
              <a href={inboxLink} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#3a3b40] px-3.5 text-[13px] font-semibold text-white hover:brightness-110">
                Connect inbox in Telegram
              </a>
            ) : null}
            <form action={checkTelegram}>
              <Button size="sm" variant="outline" disabled={!tokenSet}>
                Check now
              </Button>
            </form>
            {cur ? (
              <form action={sendListNow}>
                <input type="hidden" name="id" value={cur.id} />
                <Button size="sm" variant="dark" disabled={!tokenSet}>
                  Send list now
                </Button>
              </form>
            ) : null}
          </div>
        </div>
      </Card>
      <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-2">
          {sessions.map((s) => (
            <Link key={s.id} href={`/admin/sessions?s=${s.id}`} className={cx("block rounded-2xl border p-3.5 transition", cur?.id === s.id ? "border-ink bg-card shadow-card" : "border-line bg-card/60 hover:border-line-2", s.date < isoDay() && "opacity-60")}>
              <div className="flex items-center justify-between text-[13.5px]">
                <b>{fmtDay(s.date, { weekday: "short", day: "numeric", month: "short" })}</b>
                <Badge tone={s.status === "open" ? "green" : s.status === "cancelled" ? "red" : "neutral"}>{s.status}</Badge>
              </div>
              <div className="mt-1 text-[12.5px] text-muted">
                {s.startTime}–{s.endTime} · {s.seatsTaken}/{s.capacity} booked
              </div>
            </Link>
          ))}
          <Card className="p-4">
            <div className="mb-2 text-[13px] font-bold">Extra session</div>
            <form action={saveSession} className="grid gap-2">
              <Field label="Date">
                <Input type="date" name="date" required />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Start">
                  <Input name="startTime" defaultValue="10:00" />
                </Field>
                <Field label="End">
                  <Input name="endTime" defaultValue="13:00" />
                </Field>
              </div>
              <Field label="Location">
                <Input name="location" defaultValue="Founders English School — main branch" />
              </Field>
              <Field label="Capacity">
                <Input type="number" name="capacity" defaultValue={10} min={1} />
              </Field>
              <Button size="sm" variant="dark">Create</Button>
            </form>
          </Card>
        </div>
        {cur ? (
          <div className="space-y-5">
            <Card>
              <CardHeader title={`${fmtDay(cur.date, { weekday: "long", day: "numeric", month: "long" })}`} subtitle={`${regs.filter((r) => r.r.status === "registered" || r.r.status === "attended").length} registered · ${regs.filter((r) => r.r.status === "waitlist").length} waiting`} />
              <form action={saveSession} className="grid gap-3 p-5 sm:grid-cols-6">
                <input type="hidden" name="id" value={cur.id} />
                <input type="hidden" name="date" value={cur.date} />
                <Field label="Start">
                  <Input name="startTime" defaultValue={cur.startTime} />
                </Field>
                <Field label="End">
                  <Input name="endTime" defaultValue={cur.endTime} />
                </Field>
                <Field label="Capacity">
                  <Input type="number" name="capacity" defaultValue={cur.capacity} min={cur.seatsTaken || 1} />
                </Field>
                <Field label="Location" className="sm:col-span-2">
                  <Input name="location" defaultValue={cur.location} />
                </Field>
                <Field label="Status">
                  <Select name="status" defaultValue={cur.status}>
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                    <option value="cancelled">Cancelled</option>
                  </Select>
                </Field>
                <div className="sm:col-span-5">
                  <Button size="sm" variant="dark">Save session</Button>
                </div>
              </form>
            </Card>
            <Card className="overflow-hidden">
              <Table head={["#", "Student", "Phone", "Status", "Registered", "Actions"]}>
                {regs.map(({ r, publicId }) => (
                  <tr key={r.id}>
                    <Td className="tabular">{r.seatNo ?? "—"}</Td>
                    <Td>
                      <Link href={`/teacher/students/${r.studentId}`} className="font-semibold hover:text-red">
                        {r.fullName}
                      </Link>
                      <div className="text-[12px] text-muted">{publicId}</div>
                    </Td>
                    <Td className="text-muted">{r.phone ?? "—"}</Td>
                    <Td>
                      <Badge tone={r.status === "registered" ? "green" : r.status === "waitlist" ? "amber" : r.status === "attended" ? "dark" : r.status === "no_show" ? "red" : "neutral"}>{r.status}</Badge>
                    </Td>
                    <Td className="text-muted">{fmtDateTime(r.createdAt)}</Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {(["attended", "no_show", "cancelled"] as const)
                          .filter((s) => s !== r.status && r.status !== "cancelled")
                          .map((s) => (
                            <form key={s} action={setAttendance}>
                              <input type="hidden" name="id" value={r.id} />
                              <input type="hidden" name="status" value={s} />
                              <button className="h-7 rounded-lg px-2 text-[12px] font-semibold text-muted hover:bg-paper-2 hover:text-ink">{s === "no_show" ? "No-show" : s === "attended" ? "Attended" : "Cancel"}</button>
                            </form>
                          ))}
                      </div>
                    </Td>
                  </tr>
                ))}
              </Table>
              {!regs.length ? <div className="p-6 text-center text-[13px] text-muted">No registrations yet.</div> : null}
            </Card>
            <Card>
              <CardHeader
                title="Telegram deliveries"
                subtitle={tokenSet ? `Bot connected · target ${process.env.TELEGRAM_CHAT_ID || "@FOUNDERS_IELTS_REGISTRATION"}` : "TELEGRAM_BOT_TOKEN is not set — messages are queued and will send once it is configured."}
                action={
                  <div className="flex gap-2">
                    <form action={sendTestMessage}>
                      <Button size="sm" variant="outline">
                        <Send size={14} /> Send test
                      </Button>
                    </form>
                    <form action={retryDelivery}>
                      <Button size="sm" variant="dark">Retry failed</Button>
                    </form>
                  </div>
                }
              />
              <div className="divide-y divide-line px-5 pb-3 text-[12.5px]">
                {deliveries.map((d) => (
                  <div key={d.id} className="flex items-start justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="line-clamp-2 whitespace-pre-line">{d.payload.text.replace(/<[^>]+>/g, "")}</span>
                      {d.lastError ? <span className="block text-red-600">{d.lastError}</span> : null}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Badge tone={d.status === "sent" ? "green" : d.status === "failed" ? "red" : "amber"}>
                        {d.status} {d.attempts > 1 ? `×${d.attempts}` : ""}
                      </Badge>
                      {d.status !== "sent" ? (
                        <form action={retryDelivery}>
                          <input type="hidden" name="id" value={d.id} />
                          <button className="font-semibold text-muted hover:text-ink">Retry</button>
                        </form>
                      ) : null}
                    </span>
                  </div>
                ))}
                {!deliveries.length ? <div className="py-6 text-center text-muted">Nothing sent yet.</div> : null}
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
