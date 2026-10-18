/* Applies ./drizzle migrations. With DATABASE_URL → that Postgres; without → local PGlite (migrated on open). */
import path from "node:path";

async function main() {
  if (process.env.VERCEL && !process.env.DATABASE_URL) {
    console.warn("DATABASE_URL is not set yet - skipping this step. Connect a Postgres database in Vercel, then redeploy.");
    process.exit(0);
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    const { getDb } = await import("../src/lib/db");
    await getDb();
    console.log("Local PGlite database is migrated.");
    process.exit(0);
  }
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  const postgres = (await import("postgres")).default;
  const client = postgres(url, { max: 1, prepare: false });
  await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await client.end();
  console.log("Migrations applied.");
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
