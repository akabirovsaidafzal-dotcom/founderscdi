"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { cancel } from "@/lib/mock-registration";
import { queueTelegram, retryPendingDeliveries, sendDelivery } from "@/lib/telegram";
import { setFlash } from "@/lib/flash";

export async function saveSession(form: FormData) {
  const u = await requireUser(["admin"]);
  const db = await getDb();
  const id = String(form.get("id") ?? "");
  const v = {
    date: String(form.get("date")),
    startTime: String(form.get("startTime") ?? "09:00"),
    location: String(form.get("location") ?? "").trim(),
    capacity: Math.max(1, Number(form.get("capacity")) || 10),
    status: (["open", "closed", "cancelled"].includes(String(form.get("status"))) ? form.get("status") : "open") as "open" | "closed" | "cancelled",
  };
  if (id) {
    const [cur] = await db.select().from(schema.mockSessions).where(eq(schema.mockSessions.id, id));
    if (cur && v.capacity < cur.seatsTaken) throw new Error(`Capacity can’t be below the ${cur.seatsTaken} seats already booked.`);
    await db.update(schema.mockSessions).set(v).where(eq(schema.mockSessions.id, id));
  } else await db.insert(schema.mockSessions).values({ id: newId("ms"), ...v }).onConflictDoNothing();
  await audit(u.id, id ? "mock_session.update" : "mock_session.create", "mock_session", id || null, v);
  revalidatePath("/admin/sessions");
}

export async function setAttendance(form: FormData) {
  const u = await requireUser(["admin", "teacher"]);
  const id = String(form.get("id"));
  const status = String(form.get("status"));
  const db = await getDb();
  if (status === "cancelled") await cancel(id, u.id);
  else if (status === "attended" || status === "no_show")
    await db.update(schema.mockRegistrations).set({ status, updatedAt: new Date() }).where(eq(schema.mockRegistrations.id, id));
  await audit(u.id, `mock_registration.${status}`, "mock_registration", id);
  revalidatePath("/admin/sessions");
}

export async function retryDelivery(form: FormData) {
  await requireUser(["admin"]);
  const id = String(form.get("id") ?? "");
  if (id) await sendDelivery(id);
  else await retryPendingDeliveries(50);
  revalidatePath("/admin/sessions");
}

export async function sendTestMessage() {
  const u = await requireUser(["admin"]);
  const id = await queueTelegram(`✅ Founders CDI test message from ${u.fullName}. Mock registrations will arrive here.`, { type: "test", id: u.id });
  const db = await getDb();
  const [d] = await db.select().from(schema.deliveries).where(eq(schema.deliveries.id, id));
  await setFlash({ title: d?.status === "sent" ? "Test message delivered to Telegram" : "Telegram test failed", body: d?.lastError ?? "Check the channel.", tone: d?.status === "sent" ? "green" : "amber" });
  revalidatePath("/admin/sessions");
}
