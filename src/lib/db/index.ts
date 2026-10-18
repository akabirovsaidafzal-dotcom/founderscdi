import path from "node:path";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

/*
 * One Postgres schema, two drivers:
 *  - DATABASE_URL set (Vercel / production): postgres-js against Neon, Supabase, Vercel Postgres…
 *  - no DATABASE_URL (local dev): an embedded PGlite database in ./.data/pglite,
 *    migrated automatically on first use. Zero setup for local work.
 */

export type DB = PostgresJsDatabase<typeof schema>;

type G = { __fcdiDb?: Promise<DB> };
const g = globalThis as unknown as G;

async function create(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    const client = postgres(url, {
      max: Number(process.env.DB_POOL_MAX ?? 5),
      prepare: false, // pgbouncer / Supabase pooler friendly
      idle_timeout: 20,
    });
    return drizzle(client, { schema });
  }
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Add a Postgres connection string in Vercel → Settings → Environment Variables.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
  const fs = await import("node:fs");
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  if (!g.__fcdiDb) {
    g.__fcdiDb = create().catch((e) => {
      g.__fcdiDb = undefined;
      throw e;
    });
  }
  return g.__fcdiDb;
}

export { schema };

/** db.execute() returns an array (postgres-js) or { rows } (PGlite) — normalise. */
export function rowsOf<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  return ((res as { rows?: T[] })?.rows ?? []) as T[];
}

/** Allocate the next student number (FC10002, FC10003…). */
export async function nextStudentPublicId(db: DB) {
  const { sql } = await import("drizzle-orm");
  const [r] = rowsOf<{ no: number }>(await db.execute(sql`select nextval('student_no_seq')::int as no`));
  return `FC${r.no}`;
}
