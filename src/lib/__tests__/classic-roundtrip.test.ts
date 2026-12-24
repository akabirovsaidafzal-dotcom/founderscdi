import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { convertLegacy } from "../tests/legacy";
import { toLegacy } from "../tests/to-legacy";
import type { TestContent } from "../tests/types";

const load = (f: string) => JSON.parse(fs.readFileSync(`content/tests/${f}.json`, "utf8")) as TestContent;

test("the classic editor keeps where each part starts", () => {
  const c = load("listening-20");
  c.parts.forEach((p, i) => (p.audioStartSec = 40 + i * 500));
  assert.deepEqual(convertLegacy(toLegacy(c)).parts.map((p) => p.audioStartSec), [40, 540, 1040, 1540]);
});
test("the classic editor keeps the map of a listening test", () => {
  const c = load("listening-20");
  const map = c.parts[1].groups.find((g) => g.render === "MAP_LABELING")!;
  map.imageUrl = "/uploads/up_map.png";
  const back = convertLegacy(toLegacy(c)).parts[1].groups.find((g) => g.render === "MAP_LABELING")!;
  assert.equal(back.imageUrl, "/uploads/up_map.png");
});
test("the classic editor keeps the chart of a writing test", () => {
  const c = load("writing-03");
  c.parts[0].task!.imageUrl = "/uploads/up_chart.jpg";
  assert.equal(convertLegacy(toLegacy(c)).parts[0].task!.imageUrl, "/uploads/up_chart.jpg");
});
