import { and, eq, gte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { freeTypingIds, isVip } from "@/lib/tier";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { award } from "@/lib/points";
import { getSettings } from "@/lib/settings";
import { completePlanActivity } from "@/lib/plan";
import { isoDay } from "@/lib/dates";

const Body = z.object({
  textId: z.string(),
  wpm: z.number().min(0).max(300),
  accuracy: z.number().min(0).max(100),
  durationSec: z.number().int().min(1).max(7200),
  charsTyped: z.number().int().min(0),
  completed: z.boolean(),
});

export async function POST(req: Request) {
  const u = await apiUser(["student"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });
  if (!isVip(u) && !(await freeTypingIds()).has(parsed.data.textId)) return NextResponse.json({ error: "This essay is part of VIP." }, { status: 403 });
  const db = await getDb();
  const [row] = await db.insert(schema.typingResults).values({ id: newId("ty"), studentId: u.id, ...parsed.data }).returning();
  let points = 0;
  if (parsed.data.completed && parsed.data.accuracy >= 90) {
    const s = await getSettings(db);
    // once per day — repeated sessions can't farm points
    if (await award(u.id, s.points.typingSession, "typing", isoDay())) points = s.points.typingSession;
    await completePlanActivity(u.id, "typing", row.id);
  }
  const best = await db
    .select()
    .from(schema.typingResults)
    .where(and(eq(schema.typingResults.studentId, u.id), gte(schema.typingResults.accuracy, 0)));
  return NextResponse.json({ id: row.id, points, bestWpm: Math.max(...best.map((b) => b.wpm)) });
}
