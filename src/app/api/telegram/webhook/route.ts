import { NextResponse } from "next/server";
import { handleUpdate, webhookSecret, type Update } from "@/lib/telegram";

export const runtime = "nodejs";

/** Telegram pushes bot messages here instantly (registered by ensureWebhook). */
export async function POST(req: Request) {
  if (req.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret()) return NextResponse.json({ ok: false }, { status: 401 });
  const update = (await req.json().catch(() => null)) as Update | null;
  if (update) await handleUpdate(update).catch((e) => console.error("telegram webhook", e));
  return NextResponse.json({ ok: true });
}
