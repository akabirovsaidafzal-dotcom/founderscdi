import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";

export async function POST() {
  const u = await apiUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = await getDb();
  await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(eq(schema.notifications.userId, u.id), isNull(schema.notifications.readAt)));
  return NextResponse.json({ ok: true });
}
