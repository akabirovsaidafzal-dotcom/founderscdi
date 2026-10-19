import { getDb, schema, type DB } from "./db";

export type PointRules = {
  planTask: number;
  firstCompletionFull: number;
  firstCompletionPart: number;
  improvement: number;
  mockCompleted: number;
  vocabUnitMastered: number;
  typingSession: number;
  drillCompleted: number;
  dailyStreak: number;
};

export type AppSettings = {
  points: PointRules;
  mock: { capacity: number; startTime: string; location: string; weeksAhead: number };
  telegram: { chatId: string };
  /** Founders Speaking Telegram bot (Speaking practice happens there, not on the website). Empty = not configured. */
  speaking: { botUrl: string };
  exam: { gracePeriodSec: number; requireFullscreen: boolean };
  teacherChange: { requireApproval: boolean };
};

export const DEFAULT_SETTINGS: AppSettings = {
  points: {
    planTask: 10,
    firstCompletionFull: 20,
    firstCompletionPart: 8,
    improvement: 15,
    mockCompleted: 50,
    vocabUnitMastered: 25,
    typingSession: 3,
    drillCompleted: 6,
    dailyStreak: 2,
  },
  mock: { capacity: 10, startTime: "09:00", location: "Founders English School — main branch", weeksAhead: 6 },
  telegram: { chatId: "@FOUNDERS_IELTS_REGISTRATION" },
  speaking: { botUrl: "https://t.me/FoundersSpeakingBot" },
  exam: { gracePeriodSec: 90, requireFullscreen: true },
  teacherChange: { requireApproval: false },
};

export async function getSettings(db?: DB): Promise<AppSettings> {
  const d = db ?? (await getDb());
  const rows = await d.select().from(schema.settings);
  const out = structuredClone(DEFAULT_SETTINGS) as unknown as Record<string, unknown>;
  for (const r of rows) {
    if (r.key in out && typeof r.value === "object" && r.value) out[r.key] = { ...(out[r.key] as object), ...(r.value as object) };
  }
  return out as unknown as AppSettings;
}

export async function saveSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
  const db = await getDb();
  await db
    .insert(schema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
}
