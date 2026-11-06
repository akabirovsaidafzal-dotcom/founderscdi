/*
 * Idempotent seed. Safe to run on every deploy:
 *   - base data (settings, staff, 60 tests + speaking drafts, drills, vocabulary, typing texts,
 *     rewards, upcoming Sunday mock sessions) is inserted only once
 *   - demo data (a sample student with history) only when SEED_DEMO=1
 *
 * Passwords come from env: SEED_ADMIN_PASSWORD, SEED_STAFF_PASSWORD, SEED_DEMO_PASSWORD.
 */
import fs from "node:fs";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "../src/lib/db";
import { newId, nameKey } from "../src/lib/ids";
import { hashPassword as hashPasswordRaw } from "../src/lib/password";
import { createTest } from "../src/lib/testbank";
import type { TestContent } from "../src/lib/tests/types";
import { VOCAB_UNITS } from "../content/vocab";
import { TYPING_TEXTS } from "../content/typing";
import { DRILLS, drillToContent } from "../content/drills";
import { nextSundays } from "../src/lib/dates";
import { DEFAULT_SETTINGS } from "../src/lib/settings";

const TEACHERS = [
  ["Madina Rahimova", "IELTS 8.0 · 23+ yrs"],
  ["Abdulloh Muhamedov", "IELTS 8.5 · Webster MA TESOL"],
  ["Gavharshodbegim Rahmatullaeva", "IELTS 8.0 · 4+ yrs"],
  ["Abdugʻaffor Shukurov", "IELTS 8.5 · 4+ yrs"],
  ["Mubina Erkinova", "IELTS 7.5 · 2+ yrs"],
  ["Sarvinoz Zikrullayeva", "IELTS 7.5 · 3+ yrs"],
  ["Parizoda Abdumalikova", "TESOL · 8+ yrs"],
  ["Dilnavoz Qutliboyeva", "IELTS 8.0 · 3+ yrs"],
  ["Muhayyo Odiljonova", "IELTS 7.5 · 3+ yrs"],
  ["Zeboxon Hayitboyeva", "IELTS 8.5 · 3+ yrs"],
  ["Muhabbat Tadjibaeva", "IELTS 8.0 · 24 yrs"],
  ["Aslamxon Jamolov", "IELTS 7.0 · 2+ yrs"],
  ["Leyla Yusupova", "TESOL · 8+ yrs"],
];

const translit = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ʻʼ'’`]/g, "")
    .replace(/[^a-z\s]/g, "")
    .trim()
    .split(/\s+/)
    .join(".");

async function main() {
  if (process.env.VERCEL && !process.env.DATABASE_URL) {
    console.warn("DATABASE_URL is not set yet - skipping this step. Connect a Postgres database in Vercel, then redeploy.");
    process.exit(0);
  }
  const db = await getDb();
  const [done] = await db.select().from(schema.settings).where(eq(schema.settings.key, "seed_v1"));
  if (done) {
    console.log("Base seed already applied.");
  } else {
    await seedBase();
    await db.insert(schema.settings).values({ key: "seed_v1", value: { at: new Date().toISOString() } });
    console.log("Base seed applied.");
  }
  await staffLoginsV2();
  await libraryV2();
  await levelsV2();
  await coversV1();
  await newsV1();
  await cambridgeBooks();
  await ensureSundays();
  if (process.env.SEED_DEMO === "1") {
    const { seedDemo } = await import("./seed-demo");
    await seedDemo();
  }
  process.exit(0);
}

async function seedBase() {
  const db = await getDb();
  const adminPw = process.env.SEED_ADMIN_PASSWORD;
  const staffPw = process.env.SEED_STAFF_PASSWORD;
  if (!adminPw || !staffPw) throw new Error("Set SEED_ADMIN_PASSWORD and SEED_STAFF_PASSWORD before seeding.");

  for (const [k, v] of Object.entries(DEFAULT_SETTINGS))
    await db.insert(schema.settings).values({ key: k, value: v }).onConflictDoNothing();

  const adminHash = await hashPasswordRaw(adminPw);
  const staffHash = await hashPasswordRaw(staffPw);
  await db
    .insert(schema.users)
    .values([
      { id: newId("usr"), publicId: "ADM-1", role: "admin", fullName: "Founders Admin", fullNameKey: nameKey("Founders Admin"), username: "admin", passwordHash: adminHash, onboarded: true },
      { id: newId("usr"), publicId: "CM-1", role: "content_manager", fullName: "Content Manager", fullNameKey: nameKey("Content Manager"), username: "content", passwordHash: staffHash, onboarded: true },
    ])
    .onConflictDoNothing();
  let i = 1;
  for (const [name, bio] of TEACHERS) {
    await db
      .insert(schema.users)
      .values({
        id: newId("usr"),
        publicId: `T-${String(i++).padStart(2, "0")}`,
        role: "teacher",
        fullName: name,
        fullNameKey: nameKey(name),
        username: translit(name),
        passwordHash: staffHash,
        bio,
        onboarded: true,
      })
      .onConflictDoNothing();
  }

  // Tests: content/tests/<skill>-NN.json (converted from the old platform export)
  const dir = path.join(process.cwd(), "content", "tests");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  for (const f of files) {
    const [skill, num] = f.replace(".json", "").split("-");
    const content = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as TestContent;
    content.title = `${skill[0].toUpperCase()}${skill.slice(1)} Test ${Number(num)}`;
    await createTest(db, {
      content,
      number: Number(num),
      slug: `${skill}-${Number(num)}`,
      publish: skill !== "speaking", // speaking kept as drafts for later
    });
  }
  console.log(`Imported ${files.length} tests.`);

  for (const d of DRILLS)
    await createTest(db, { content: drillToContent(d), kind: "drill", slug: d.slug, tags: [d.category], publish: true });
  console.log(`Imported ${DRILLS.length} focus drills.`);

  let u = 0;
  for (const unit of VOCAB_UNITS) {
    const unitId = newId("vu");
    await db.insert(schema.vocabUnits).values({ id: unitId, slug: unit.slug, title: unit.title, topic: unit.topic, description: unit.description, icon: unit.icon, sort: u++ });
    await db.insert(schema.vocabWords).values(
      unit.words.map((w, j) => ({ id: newId("vw"), unitId, sort: j, ...w, forms: [] as string[] })),
    );
  }
  console.log(`Imported ${VOCAB_UNITS.length} vocabulary units.`);

  await db.insert(schema.typingTexts).values(TYPING_TEXTS.map((t, j) => ({ id: newId("tt"), sort: j, ...t })));

  await db.insert(schema.rewards).values([
    { id: newId("rw"), title: "Free IELTS exam seat", description: "A fully paid official IELTS test registration through Founders.", cost: 1_000_000, perStudentLimit: 1, sort: 0 },
    { id: newId("rw"), title: "1-to-1 speaking session", description: "45 minutes with a Founders examiner-trained teacher, with written feedback.", cost: 400_000, sort: 1 },
    { id: newId("rw"), title: "Free Sunday mock (priority seat)", description: "A guaranteed seat at the next offline CDI mock, even when it shows full.", cost: 300_000, sort: 2 },
    { id: newId("rw"), title: "Founders merch pack", description: "Notebook, pen and tote bag.", cost: 200_000, stock: 50, sort: 3 },
  ]);
}

/*
 * Staff logins requested by the school (applied once):
 *   admin → superadmin, content → creator01, each teacher → <first name>01
 * Passwords can be overridden with STAFF_ADMIN_PASSWORD / STAFF_TEACHER_PASSWORD / STAFF_CREATOR_PASSWORD.
 */
async function staffLoginsV2() {
  const db = await getDb();
  const [done] = await db.select().from(schema.settings).where(eq(schema.settings.key, "staff_v2"));
  if (done) return;
  const adminHash = await hashPasswordRaw(process.env.STAFF_ADMIN_PASSWORD || "superadmin123");
  const teacherHash = await hashPasswordRaw(process.env.STAFF_TEACHER_PASSWORD || "teacher123");
  const creatorHash = await hashPasswordRaw(process.env.STAFF_CREATOR_PASSWORD || "creator123");
  await db.update(schema.users).set({ username: "superadmin", passwordHash: adminHash }).where(eq(schema.users.username, "admin"));
  await db.update(schema.users).set({ username: "creator01", fullName: "Creator 01", fullNameKey: nameKey("Creator 01"), passwordHash: creatorHash }).where(eq(schema.users.username, "content"));
  for (const [name] of TEACHERS)
    await db
      .update(schema.users)
      .set({ username: `${translit(name).split(".")[0]}01`, passwordHash: teacherHash })
      .where(eq(schema.users.username, translit(name)));
  await db.insert(schema.settings).values({ key: "staff_v2", value: { at: new Date().toISOString() } });
  console.log("Staff logins updated (superadmin, creator01, <teacher>01).");
}

/** First import of the school website's news (later ones: Admin → News → Import). */
async function newsV1() {
  const db = await getDb();
  const [done] = await db.select().from(schema.settings).where(eq(schema.settings.key, "news_v1"));
  if (done) return;
  try {
    const { importSchoolNews } = await import("../src/lib/news");
    const r = await importSchoolNews();
    await db.insert(schema.settings).values({ key: "news_v1", value: { at: new Date().toISOString(), ...r } });
    console.log(`School news imported: ${r.added}.`);
  } catch (e) {
    console.warn("School news import skipped:", e instanceof Error ? e.message : e);
  }
}

/**
 * Cambridge IELTS Academic books (content/cambridge/c<book>/t<test>-<skill>.json, classic format).
 * One settings key per book, and each paper is skipped if its slot already exists, so admins'
 * later edits are never overwritten. Listening audio is added by the admin.
 */
async function cambridgeBooks() {
  const root = path.join(process.cwd(), "content", "cambridge");
  if (!fs.existsSync(root)) return;
  const db = await getDb();
  const { convertLegacy } = await import("../src/lib/tests/legacy");
  const { CAMBRIDGE_KIND, cambridgeNumber, cambridgeTags } = await import("../src/lib/cambridge");
  for (const dir of fs.readdirSync(root).filter((d) => /^c\d+$/.test(d)).sort()) {
    const book = Number(dir.slice(1));
    const key = `cambridge_${dir}_v1`;
    const [done] = await db.select().from(schema.settings).where(eq(schema.settings.key, key));
    if (done) continue;
    const files = fs.readdirSync(path.join(root, dir)).filter((x) => /^t\d-(listening|reading|writing)\.json$/.test(x)).sort();
    if (!files.length) continue;
    let n = 0;
    for (const f of files) {
      const [, t, skill] = /^t(\d)-(\w+)\.json$/.exec(f)!;
      const slug = `cambridge-${book}-test-${t}-${skill}`;
      const [exists] = await db.select({ id: schema.tests.id }).from(schema.tests).where(eq(schema.tests.slug, slug));
      if (exists) continue;
      const content = convertLegacy(JSON.parse(fs.readFileSync(path.join(root, dir, f), "utf8")));
      await createTest(db, { content, kind: CAMBRIDGE_KIND, number: cambridgeNumber(book, Number(t)), tags: cambridgeTags(book, Number(t)), slug, publish: true, allowMissingAudio: true });
      n++;
    }
    await db.insert(schema.settings).values({ key, value: { at: new Date().toISOString(), papers: n } });
    console.log(`Cambridge ${book}: ${n} papers added.`);
  }
}

/** Existing library covers: big generated PNGs become WebP, and every cover gets a tiny blurred preview. */
async function coversV1() {
  const db = await getDb();
  const [done] = await db.select().from(schema.settings).where(eq(schema.settings.key, "covers_v1"));
  if (done) return;
  const sharp = (await import("sharp")).default;
  const items = await db.select({ id: schema.libraryItems.id, url: schema.libraryItems.thumbnailUrl, extras: schema.libraryItems.extras }).from(schema.libraryItems);
  let n = 0;
  for (const it of items) {
    if (!it.url || it.extras?.coverBlur) continue;
    try {
      let raw: Buffer;
      const media = /^\/api\/media\/(md_[a-z0-9]+)$/i.exec(it.url);
      if (media) {
        const [f] = await db.select().from(schema.mediaFiles).where(eq(schema.mediaFiles.id, media[1]));
        if (!f) continue;
        raw = Buffer.from(f.data, "base64");
        if (f.contentType !== "image/webp" || raw.length > 300_000) {
          const small = await sharp(raw).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
          await db.update(schema.mediaFiles).set({ data: small.toString("base64"), contentType: "image/webp" }).where(eq(schema.mediaFiles.id, f.id));
          raw = small;
        }
      } else if (/^https:\/\//.test(it.url)) {
        const r = await fetch(it.url, { signal: AbortSignal.timeout(15000) });
        if (!r.ok) continue;
        raw = Buffer.from(await r.arrayBuffer());
      } else continue;
      const tiny = await sharp(raw).resize({ width: 16 }).webp({ quality: 60 }).toBuffer();
      await db.update(schema.libraryItems).set({ extras: { ...(it.extras ?? {}), coverBlur: `data:image/webp;base64,${tiny.toString("base64")}` } }).where(eq(schema.libraryItems.id, it.id));
      n++;
    } catch {
      // a missing or broken picture keeps the shimmer placeholder
    }
  }
  await db.insert(schema.settings).values({ key: "covers_v1", value: { at: new Date().toISOString(), n } });
  console.log(`Library covers prepared: ${n}.`);
}

/** Word and library levels re-checked once against the official IELTS↔CEFR rules and word frequency. */
async function levelsV2() {
  const db = await getDb();
  const [done] = await db.select().from(schema.settings).where(eq(schema.settings.key, "levels_v2"));
  if (done) return;
  const { checkedWordLevel, bandToCefr } = await import("../src/lib/cefr");
  const { mapLimit } = await import("../src/lib/pronounce");
  const words = await db.select({ id: schema.vocabWords.id, word: schema.vocabWords.word, level: schema.vocabWords.level }).from(schema.vocabWords);
  const checked = await mapLimit(words, 6, async (w) => ({ ...w, next: await checkedWordLevel(w.word, w.level) }));
  let changed = 0;
  for (const c of checked)
    if (c.next !== c.level) {
      await db.update(schema.vocabWords).set({ level: c.next }).where(eq(schema.vocabWords.id, c.id));
      changed++;
    }
  const items = await db.select({ id: schema.libraryItems.id, band: schema.libraryItems.band, level: schema.libraryItems.level }).from(schema.libraryItems);
  for (const it of items) if (typeof it.band === "number" && it.level !== bandToCefr(it.band)) await db.update(schema.libraryItems).set({ level: bandToCefr(it.band) }).where(eq(schema.libraryItems.id, it.id));
  await db.insert(schema.settings).values({ key: "levels_v2", value: { at: new Date().toISOString(), words: words.length, changed } });
  console.log(`Levels re-checked: ${changed} of ${words.length} words changed.`);
}

/** Starter library items with study packs (added once; edit or remove them in Admin → Library). */
async function libraryV2() {
  const db = await getDb();
  const [done] = await db.select().from(schema.settings).where(eq(schema.settings.key, "library_v2"));
  if (done) return;
  const { LIBRARY } = await import("../content/library");
  for (const it of LIBRARY)
    await db.insert(schema.libraryItems).values({
      id: newId("lib"),
      kind: it.kind,
      title: it.title,
      summary: it.summary,
      body: it.body ?? null,
      url: it.url ?? null,
      thumbnailUrl: it.thumbnailUrl ?? null,
      skills: it.skills,
      level: it.level,
      band: it.band,
      minutes: it.minutes,
      extras: it.extras,
      status: "published",
    });
  await db.insert(schema.settings).values({ key: "library_v2", value: { at: new Date().toISOString(), n: LIBRARY.length } });
  console.log(`Library: added ${LIBRARY.length} items with study packs.`);
}

async function ensureSundays() {
  const db = await getDb();
  const s = DEFAULT_SETTINGS.mock;
  for (const date of nextSundays(s.weeksAhead))
    await db
      .insert(schema.mockSessions)
      .values({ id: newId("ms"), date, startTime: s.startTime, location: s.location, capacity: s.capacity })
      .onConflictDoNothing();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.mockSessions);
  console.log(`Mock sessions: ${n}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
