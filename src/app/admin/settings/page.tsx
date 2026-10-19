import { revalidatePath } from "next/cache";
import { CheckCircle2, XCircle } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings, saveSetting, type AppSettings } from "@/lib/settings";
import { aiConfigured } from "@/lib/writing";
import { audit } from "@/lib/audit";
import { Button, Card, CardHeader, Field, Input, PageHeader, Select } from "@/components/ui";

export const metadata = { title: "Settings" };

async function savePoints(form: FormData) {
  "use server";
  const u = await requireUser(["admin"]);
  const s = await getSettings();
  const next = Object.fromEntries(Object.keys(s.points).map((k) => [k, Math.max(0, Math.min(1000, Number(form.get(k)) || 0))])) as AppSettings["points"];
  await saveSetting("points", next);
  await audit(u.id, "settings.points", "settings", "points", next);
  revalidatePath("/admin/settings");
}

async function saveOps(form: FormData) {
  "use server";
  const u = await requireUser(["admin"]);
  const mock = { capacity: Number(form.get("capacity")) || 10, startTime: String(form.get("startTime") || "09:00"), location: String(form.get("location") || ""), weeksAhead: Number(form.get("weeksAhead")) || 6 };
  const exam = { gracePeriodSec: Number(form.get("grace")) || 90, requireFullscreen: form.get("requireFullscreen") === "on" };
  const teacherChange = { requireApproval: form.get("requireApproval") === "on" };
  const telegram = { chatId: String(form.get("chatId") || "@FOUNDERS_IELTS_REGISTRATION") };
  const rawBot = String(form.get("speakingBot") ?? "").trim();
  // accept @username, t.me/username or a full https://t.me/... link; anything else is ignored
  const m = /^(?:https?:\/\/)?(?:t\.me\/|@)?([A-Za-z][A-Za-z0-9_]{4,31})(\?start=[\w-]{1,64})?$/.exec(rawBot);
  const speaking = { botUrl: rawBot && m ? `https://t.me/${m[1]}${m[2] ?? ""}` : "" };
  await saveSetting("mock", mock);
  await saveSetting("exam", exam);
  await saveSetting("teacherChange", teacherChange);
  await saveSetting("telegram", telegram);
  await saveSetting("speaking", speaking);
  await audit(u.id, "settings.operations", "settings", "ops", { mock, exam, teacherChange, telegram });
  revalidatePath("/admin/settings");
}

const POINT_LABELS: Record<string, string> = {
  planTask: "Plan task completed (default)",
  firstCompletionFull: "First full test of a test",
  firstCompletionPart: "First passage / part / task",
  improvement: "New personal best (+0.5 band)",
  mockCompleted: "Exam mock completed",
  vocabUnitMastered: "Vocabulary unit mastered",
  typingSession: "Typing session (once a day)",
  drillCompleted: "Focus drill (first time)",
  dailyStreak: "Daily streak",
};

export default async function SettingsPage() {
  await requireUser(["admin"]);
  const s = await getSettings();
  const env = [
    { label: "Database", ok: Boolean(process.env.DATABASE_URL), note: process.env.DATABASE_URL ? "Postgres connected via DATABASE_URL" : "Local embedded database (development only)" },
    { label: "Session secret", ok: Boolean(process.env.AUTH_SECRET), note: "AUTH_SECRET" },
    { label: "Telegram bot", ok: Boolean(process.env.TELEGRAM_BOT_TOKEN), note: "TELEGRAM_BOT_TOKEN — registrations are queued until set" },
    { label: "Writing AI", ok: aiConfigured(), note: "WRITING_AI_ENDPOINT — until set, writing goes to teachers" },
    { label: "Scheduled jobs", ok: Boolean(process.env.CRON_SECRET), note: "CRON_SECRET — reminders, auto-submit sweep, Telegram retries" },
  ];
  return (
    <div>
      <PageHeader eyebrow="System" title="Settings" subtitle="Scoring rules, operations and integrations. API keys live only in server environment variables — never in the browser." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="IELTSPoints earning rules" subtitle="Repeating the same test never pays twice; points are idempotent per activity." />
          <form action={savePoints} className="grid gap-3 p-5 sm:grid-cols-2">
            {Object.entries(s.points).map(([k, v]) => (
              <Field key={k} label={POINT_LABELS[k] ?? k}>
                <Input type="number" name={k} defaultValue={v} min={0} max={1000} />
              </Field>
            ))}
            <div className="sm:col-span-2">
              <Button variant="dark">Save rules</Button>
            </div>
          </form>
        </Card>
        <Card>
          <CardHeader title="Operations" />
          <form action={saveOps} className="grid gap-3 p-5 sm:grid-cols-2">
            <Field label="Sunday mock seats">
              <Input type="number" name="capacity" defaultValue={s.mock.capacity} />
            </Field>
            <Field label="Start time">
              <Input name="startTime" defaultValue={s.mock.startTime} />
            </Field>
            <Field label="Location" className="sm:col-span-2">
              <Input name="location" defaultValue={s.mock.location} />
            </Field>
            <Field label="Sessions created ahead (weeks)">
              <Input type="number" name="weeksAhead" defaultValue={s.mock.weeksAhead} />
            </Field>
            <Field label="Telegram chat">
              <Input name="chatId" defaultValue={s.telegram.chatId} />
            </Field>
            <Field label="Speaking practice bot" hint="The Founders Speaking Telegram bot, e.g. @FoundersSpeakingBot — opened by the boat on the student map">
              <Input name="speakingBot" defaultValue={s.speaking.botUrl} placeholder="@YourSpeakingBot" />
            </Field>
            <Field label="Auto-submit grace period (seconds)" hint="Answers sent this long after time ends still count">
              <Input type="number" name="grace" defaultValue={s.exam.gracePeriodSec} />
            </Field>
            <Field label="Teacher change by students">
              <Select name="requireApproval" defaultValue={s.teacherChange.requireApproval ? "on" : ""}>
                <option value="">Applies immediately (recorded)</option>
                <option value="on">Needs admin approval</option>
              </Select>
            </Field>
            <label className="flex items-center gap-2 text-[13.5px] sm:col-span-2">
              <input type="checkbox" name="requireFullscreen" defaultChecked={s.exam.requireFullscreen} className="h-4 w-4" /> Lock tests in full screen (leaving = warning, confirmed leave scores 0)
            </label>
            <div className="sm:col-span-2">
              <Button variant="dark">Save</Button>
            </div>
          </form>
        </Card>
        <Card>
          <CardHeader title="Integrations & security" />
          <div className="divide-y divide-line px-5 pb-3">
            {env.map((e) => (
              <div key={e.label} className="flex items-start gap-3 py-3 text-[13.5px]">
                {e.ok ? <CheckCircle2 size={18} className="mt-0.5 text-green" /> : <XCircle size={18} className="mt-0.5 text-amber" />}
                <div>
                  <div className="font-semibold">{e.label}</div>
                  <div className="text-[12.5px] text-muted">{e.note}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5 text-[13.5px] text-ink-2">
          <div className="mb-2 text-[14px] font-bold text-ink">Data protection</div>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Permissions are enforced on the server for every page and API call; teachers only see their own students.</li>
            <li>Answer keys never reach the browser during a test — they are stripped before the exam page is sent.</li>
            <li>Attempts, plans, teacher changes and point transactions are never deleted; tests are versioned.</li>
            <li>Every administrative action is written to the audit log.</li>
            <li>Backups: enable daily backups / point-in-time recovery in your Postgres provider (Neon, Supabase or Vercel Postgres all include it).</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
