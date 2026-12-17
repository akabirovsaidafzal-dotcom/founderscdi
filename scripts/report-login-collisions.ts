/*
 * READ-ONLY report: accounts that become indistinguishable at sign-in after normalising
 * (case, Unicode NFKC, apostrophe variants, extra spaces — the same rules sign-in uses).
 * Changes nothing. Run on the server:  npx tsx scripts/report-login-collisions.ts
 */
import { sql } from "drizzle-orm";
import { getDb } from "../src/lib/db";

async function main() {
  const db = await getDb();
  const q = async (title: string, query: ReturnType<typeof sql>) => {
    const res = (await db.execute(query)) as unknown as { rows?: Record<string, unknown>[] } | Record<string, unknown>[];
    const rows = Array.isArray(res) ? res : (res.rows ?? []);
    console.log(`\n== ${title}: ${rows.length} group(s)`);
    for (const r of rows) console.log("  ", JSON.stringify(r));
  };

  // Students sharing a name key: "Founders student" sign-in then needs the teacher to tell them apart.
  await q(
    "students with the same name key (same teacher = cannot be told apart by name)",
    sql`select full_name_key, teacher_id, count(*)::int as n, array_agg(public_id order by public_id) as ids
        from users where role = 'student' and full_name_key is not null
        group by full_name_key, teacher_id having count(*) > 1 order by n desc`,
  );
  // Identifier sign-in takes the FIRST match only, so these would shadow each other.
  await q(
    "usernames equal ignoring case",
    sql`select lower(username) as k, count(*)::int as n, array_agg(public_id) as ids from users
        where username is not null group by 1 having count(*) > 1`,
  );
  await q(
    "emails equal ignoring case",
    sql`select lower(email) as k, count(*)::int as n, array_agg(public_id) as ids from users
        where email is not null group by 1 having count(*) > 1`,
  );
  await q(
    "phones with the same last 9 digits",
    sql`select right(regexp_replace(phone, '[^0-9]', '', 'g'), 9) as k, count(*)::int as n, array_agg(public_id) as ids from users
        where phone is not null and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 9 group by 1 having count(*) > 1 order by n desc`,
  );
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
