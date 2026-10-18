import { requireUser } from "@/lib/auth";
import { ensureUpcomingSessions, listSessions } from "@/lib/mock-registration";
import { ensureWebhook } from "@/lib/telegram";
import { PageHeader } from "@/components/ui";
import { SeatBoard } from "./seat-board";

export const metadata = { title: "Sunday mock registration" };

export default async function RegisterPage() {
  const u = await requireUser(["student"]);
  await ensureUpcomingSessions();
  await ensureWebhook().catch(() => false); // instant bot replies when students press Start
  const sessions = await listSessions(u.id);
  return (
    <div>
      <PageHeader
        eyebrow="Founders · offline"
        title="Sunday mock exam"
        subtitle="Every Sunday Founders runs a real CDI mock in the centre. 10 seats per session — the counter updates live as students register."
      />
      <SeatBoard initial={JSON.parse(JSON.stringify(sessions))} phone={u.phone ?? ""} telegram={u.telegram ?? ""} linked={!!u.telegramChatId} botReady={!!process.env.TELEGRAM_BOT_TOKEN} />
    </div>
  );
}
