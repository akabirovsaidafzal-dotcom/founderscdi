/* Dev sanity check: prints demo data summary and evidence-locator coverage. */
import fs from "node:fs";
import { getDb, schema } from "../src/lib/db";
import { analysePart } from "../src/lib/tests/analysis";
import type { TestContent } from "../src/lib/tests/types";

(async () => {
  const db = await getDb();
  const rows = await db
    .select({ s: schema.attempts.skill, k: schema.attempts.scopeKey, b: schema.attempts.band, r: schema.attempts.rawScore, m: schema.attempts.maxScore })
    .from(schema.attempts);
  console.log(rows.map((r) => `${r.s}/${r.k}:${r.r}/${r.m}=${r.b}`).join("  "));
  const tasks = await db.select().from(schema.planTasks);
  console.log("plan tasks", tasks.length, tasks.slice(0, 6).map((t) => `${t.dueDate} ${t.title} (${t.minutes}m)`));
  let found = 0;
  let total = 0;
  for (const f of fs.readdirSync("content/tests").filter((x) => x.startsWith("reading"))) {
    const c = JSON.parse(fs.readFileSync(`content/tests/${f}`, "utf8")) as TestContent;
    for (const p of c.parts) {
      const a = analysePart(p);
      for (const g of p.groups)
        for (const q of g.questions) {
          total++;
          const e = a.byQuestion[q.id].evidence;
          if (e) found++;
          if (f === "reading-01.json" && p.number === 1 && e && q.number <= 3)
            console.log("Q", q.number, q.text.slice(0, 60), "=>", a.paras[e.para].slice(e.start, e.end).slice(0, 120));
        }
    }
  }
  console.log("evidence located", found, "/", total);
  process.exit(0);
})();
