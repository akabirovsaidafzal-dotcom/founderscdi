import { createHash, randomBytes } from "node:crypto";
import { and, eq, inArray, lt } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { getSettings, saveSetting } from "./settings";

/*
 * Telegram delivery through an outbox table:
 *  1. the business write (e.g. a mock registration) commits first,
 *  2. a `deliveries` row is queued,
 *  3. we try to send immediately; failures stay queued and are retried by the cron
 *     job or the admin "Retry" button. A Telegram outage can never corrupt a registration.
 *
 * Setup: create a bot with @BotFather, add it as an admin of the @FOUNDERS_IELTS_REGISTRATION
 * channel/group (or have that account press Start in the bot), then set TELEGRAM_BOT_TOKEN.
 */

/** Message to the Founders registration chat (@FOUNDERS_IELTS_REGISTRATION or the chat linked from the admin panel). */
export async function queueTelegram(text: string, ref?: { type: string; id: string }) {
  const db = await getDb();
  const s = await getSettings(db);
  return queueTelegramTo(process.env.TELEGRAM_CHAT_ID || s.telegram.chatId, text, ref);
}

/** Message to any chat id (e.g. a student who pressed Start in the bot). */
export async function queueTelegramTo(target: string, text: string, ref?: { type: string; id: string }) {
  const db = await getDb();
  const id = newId("dlv");
  await db.insert(schema.deliveries).values({
    id,
    channel: "telegram",
    target,
    payload: { text },
    refType: ref?.type,
    refId: ref?.id,
  });
  await sendDelivery(id);
  return id;
}

export async function sendDelivery(id: string) {
  const db = await getDb();
  const [d] = await db.select().from(schema.deliveries).where(eq(schema.deliveries.id, id));
  if (!d || d.status === "sent") return d;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  let ok = false;
  let error: string | null = null;
  if (!token) {
    error = "TELEGRAM_BOT_TOKEN is not configured";
  } else {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: d.target, text: d.payload.text, parse_mode: "HTML", disable_web_page_preview: true }),
        signal: AbortSignal.timeout(8000),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
      ok = res.ok && body.ok !== false;
      if (!ok) error = body.description ?? `HTTP ${res.status}`;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
  const [updated] = await db
    .update(schema.deliveries)
    .set({ status: ok ? "sent" : "failed", attempts: d.attempts + 1, lastError: ok ? null : error, sentAt: ok ? new Date() : null })
    .where(eq(schema.deliveries.id, id))
    .returning();
  return updated;
}

/** Retry queued / failed deliveries (max 8 attempts each). */
export async function retryPendingDeliveries(limit = 25) {
  const db = await getDb();
  const rows = await db
    .select({ id: schema.deliveries.id })
    .from(schema.deliveries)
    .where(and(inArray(schema.deliveries.status, ["pending", "failed"]), lt(schema.deliveries.attempts, 8)))
    .limit(limit);
  let sent = 0;
  for (const r of rows) {
    const d = await sendDelivery(r.id);
    if (d?.status === "sent") sent++;
  }
  return { tried: rows.length, sent };
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---------- bot linking ----------
 * A bot can't write to a Telegram @username — the person must press Start first.
 * Students get a personal link t.me/<bot>?start=u_<token>; the admin panel has one (adm_<token>)
 * that makes the pressing chat the registration inbox. Updates are read with getUpdates (no webhook
 * to configure): on every scheduler tick and whenever someone presses "I've pressed Start".
 */

async function tg<T>(method: string, body?: unknown): Promise<T | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(8000),
    });
    const j = (await res.json()) as { ok: boolean; result: T };
    return j.ok ? j.result : null;
  } catch {
    return null;
  }
}

let botName: string | null = null;
export async function botUsername() {
  if (process.env.TELEGRAM_BOT_USERNAME) return process.env.TELEGRAM_BOT_USERNAME.replace(/^@/, "");
  if (!botName) botName = (await tg<{ username: string }>("getMe"))?.username ?? null;
  return botName;
}

export const normalizeTelegram = (s: string) => {
  const v = s.trim().replace(/^https?:\/\/t\.me\//i, "").replace(/^@/, "");
  return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(v) ? `@${v}` : null;
};

/** Personal deep link that connects this user to the bot (null when the bot isn't configured). */
export async function telegramLinkFor(userId: string) {
  const bot = await botUsername();
  if (!bot) return null;
  const db = await getDb();
  const [u] = await db.select({ token: schema.users.telegramToken }).from(schema.users).where(eq(schema.users.id, userId));
  let token = u?.token;
  if (!token) {
    token = randomBytes(9).toString("base64url");
    await db.update(schema.users).set({ telegramToken: token }).where(eq(schema.users.id, userId));
  }
  return `https://t.me/${bot}?start=u_${token}`;
}

/** Link that makes the chat which presses Start the registration inbox. */
export async function adminInboxLink() {
  const bot = await botUsername();
  if (!bot) return null;
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, "tg_admin_token"));
  let token = (row?.value as { token?: string } | undefined)?.token;
  if (!token) {
    token = randomBytes(12).toString("base64url");
    await db.insert(schema.settings).values({ key: "tg_admin_token", value: { token } }).onConflictDoUpdate({ target: schema.settings.key, set: { value: { token } } });
  }
  return `https://t.me/${bot}?start=adm_${token}`;
}

export type Update = { update_id: number; message?: { text?: string; chat: { id: number; type: string }; from?: { username?: string; first_name?: string } } };

/** Handles one bot update (from the webhook or from polling). Returns true if a chat was linked. */
export async function handleUpdate(u: Update) {
  const db = await getDb();
  const m = u.message;
  const text = m?.text?.trim() ?? "";
  if (!m || !text.startsWith("/start")) return false;
  const payload = text.split(/\s+/)[1] ?? "";
  const chatId = String(m.chat.id);
  if (payload.startsWith("u_")) {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.telegramToken, payload.slice(2)));
    if (!user) return false;
    await db
      .update(schema.users)
      .set({ telegramChatId: chatId, telegram: m.from?.username ? `@${m.from.username}` : user.telegram })
      .where(eq(schema.users.id, user.id));
    await queueTelegramTo(chatId, `✅ <b>Telegram connected</b>\nHi ${esc(user.fullName.split(" ")[0])}! You’ll get your Sunday mock confirmations and reminders here.`, { type: "tg_link", id: user.id });
    return true;
  }
  if (payload.startsWith("adm_")) {
    const [t] = await db.select().from(schema.settings).where(eq(schema.settings.key, "tg_admin_token"));
    if ((t?.value as { token?: string } | undefined)?.token !== payload.slice(4)) return false;
    await saveSetting("telegram", { chatId });
    await queueTelegramTo(chatId, "✅ <b>This chat is now the Founders registration inbox.</b>\nNew Sunday mock registrations and the final lists will arrive here.", { type: "tg_link", id: "admin" });
    return true;
  }
  await queueTelegramTo(chatId, "👋 This is the Founders CDI bot. To get reminders, open the Sunday mock page on the website and press “Connect Telegram”.");
  return false;
}

/* ---------- instant delivery: webhook ----------
 * Telegram pushes each message to /api/telegram/webhook the moment it is sent, so pressing Start
 * links a student (and gets a reply) within a second. The webhook registers itself on production;
 * polling below stays as a fallback for local development.
 */
export function webhookSecret() {
  return createHash("sha256").update(`${process.env.AUTH_SECRET ?? "dev"}:telegram`).digest("hex").slice(0, 48);
}

let webhookOk = false;
export async function ensureWebhook() {
  if (webhookOk || !process.env.TELEGRAM_BOT_TOKEN) return webhookOk;
  const host = process.env.SITE_URL?.replace(/^https?:\/\//, "").replace(/\/$/, "") || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  // SELF_HOSTED=1 is set only on the live server, so a test copy never takes the bot away from the real site
  if (!host || (process.env.VERCEL_ENV !== "production" && process.env.SELF_HOSTED !== "1")) return false;
  const url = `https://${host}/api/telegram/webhook`;
  const info = await tg<{ url: string }>("getWebhookInfo");
  if (info?.url === url) return (webhookOk = true);
  const ok = await tg<boolean>("setWebhook", { url, secret_token: webhookSecret(), allowed_updates: ["message"] });
  webhookOk = !!ok;
  return webhookOk;
}

/** Reads new bot messages and links chats (fallback when no webhook is active). Safe to call often. */
export async function syncTelegramUpdates() {
  if (!process.env.TELEGRAM_BOT_TOKEN) return 0;
  if (await ensureWebhook()) return 0; // updates arrive instantly through the webhook
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, "tg_offset"));
  const offset = Number((row?.value as { offset?: number } | undefined)?.offset ?? 0);
  const updates = await tg<Update[]>("getUpdates", { offset, timeout: 0, allowed_updates: ["message"] });
  if (!updates?.length) return 0;
  let linked = 0;
  for (const u of updates) if (await handleUpdate(u)) linked++;
  const next = updates[updates.length - 1].update_id + 1;
  await db.insert(schema.settings).values({ key: "tg_offset", value: { offset: next } }).onConflictDoUpdate({ target: schema.settings.key, set: { value: { offset: next } } });
  return linked;
}
