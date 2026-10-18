/* Converts content/legacy/<skill>/testN.json (old founderscdi.uz export) into content/tests/<skill>-NN.json */
import fs from "node:fs";
import path from "node:path";
import { convertLegacy, type LegacyTest } from "../src/lib/tests/legacy";
import { countQuestions, validateContent } from "../src/lib/tests/engine";

const root = path.join(process.cwd(), "content");
let errors = 0;
for (const skill of fs.readdirSync(path.join(root, "legacy"))) {
  for (const f of fs.readdirSync(path.join(root, "legacy", skill))) {
    const raw = JSON.parse(fs.readFileSync(path.join(root, "legacy", skill, f), "utf8")) as LegacyTest;
    const n = Number(f.match(/\d+/)![0]);
    const content = convertLegacy(raw);
    const issues = validateContent(content).filter((i) => i.level === "error");
    errors += issues.length;
    const qc = countQuestions(content);
    if (issues.length || ((skill === "reading" || skill === "listening") && qc !== 40))
      console.log(skill, n, "questions:", qc, issues.map((i) => `${i.where}: ${i.message}`));
    fs.writeFileSync(path.join(root, "tests", `${skill}-${String(n).padStart(2, "0")}.json`), JSON.stringify(content, null, 1));
  }
}
console.log("done, errors:", errors, "files:", fs.readdirSync(path.join(root, "tests")).length);
