import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { runMockAutomation } from "@/lib/mock-reminders";
import { retryPendingDeliveries } from "@/lib/telegram";

export const runtime = "nodejs";
export const maxDuration = 60;

/*
 * Hourly tick for Sunday mock reminders and lists (called by .github/workflows/reminders.yml).
 * Everything it does is idempotent and only sends what is due, so it needs no secret;
 * a short cooldown stops it from being hammered.
 */
export async function GET() {
  const db = await getDb();
  const [last] = await db.select().from(schema.settings).where(eq(schema.settings.key, "reminders_tick"));
  const at = Number((last?.value as { at?: number } | undefined)?.at ?? 0);
  if (Date.now() - at < 60_000) return NextResponse.json({ ok: true, skipped: "cooldown" });
  const value = { at: Date.now() };
  await db.insert(schema.settings).values({ key: "reminders_tick", value }).onConflictDoUpdate({ target: schema.settings.key, set: { value } });
  const result = await runMockAutomation();
  const retried = await retryPendingDeliveries(25);
  return NextResponse.json({ ok: true, ...result, telegramRetried: retried.sent });
}
