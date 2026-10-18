import { getDb, schema } from "./db";
import { newId } from "./ids";

export async function audit(actorId: string | null, action: string, entityType: string, entityId: string | null, details: Record<string, unknown> = {}) {
  try {
    const db = await getDb();
    await db.insert(schema.auditLogs).values({ id: newId("aud"), actorId, action, entityType, entityId, details });
  } catch (e) {
    console.error("audit failed", e);
  }
}

/** In-app notification. `dedupeKey` makes scheduled reminders idempotent. */
export async function notify(userId: string, n: { kind: string; title: string; body?: string; link?: string; dedupeKey?: string }) {
  const db = await getDb();
  await db
    .insert(schema.notifications)
    .values({ id: newId("ntf"), userId, ...n })
    .onConflictDoNothing();
}
