import { and, eq, inArray, lt } from "drizzle-orm";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { getSettings } from "./settings";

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

export async function queueTelegram(text: string, ref?: { type: string; id: string }) {
  const db = await getDb();
  const s = await getSettings(db);
  const id = newId("dlv");
  await db.insert(schema.deliveries).values({
    id,
    channel: "telegram",
    target: process.env.TELEGRAM_CHAT_ID || s.telegram.chatId,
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
