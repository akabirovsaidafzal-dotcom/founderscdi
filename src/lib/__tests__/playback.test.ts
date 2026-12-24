import assert from "node:assert/strict";
import { test } from "node:test";
import { playlists, positionAt } from "../tests/playback";
import type { Part } from "../tests/types";

const parts = (urls: (string | undefined)[]) => urls.map((audioUrl, i) => ({ id: `p${i}`, number: i + 1, title: "", audioUrl, groups: [] }) as Part);
const listening = (urls: (string | undefined)[]) => ({ skill: "listening" as const, parts: parts(urls) });

test("a full test plays the main recording first and keeps the parts as a fallback", () => {
  assert.deepEqual(playlists(listening(["1", "2", "3", "4"]), "main", true), [["main"], ["1", "2", "3", "4"]]);
});
test("a full test without a main recording plays the parts in order", () => {
  assert.deepEqual(playlists(listening(["1", "2", "3", "4"]), null, true), [["1", "2", "3", "4"]]);
});
test("an incomplete set of parts is never used for a full test", () => {
  assert.deepEqual(playlists(listening(["1", undefined, "3", "4"]), null, true), []);
  assert.deepEqual(playlists(listening(["1", undefined, "3", "4"]), "main", true), [["main"]]);
});
test("part practice plays its own file, with or without a main recording", () => {
  const c = listening(["1", undefined]);
  assert.deepEqual(playlists(c, null, false, c.parts[0]), [["1"]]);
  assert.deepEqual(playlists(c, "main", false, c.parts[1]), [["main"]]);
  assert.deepEqual(playlists(c, null, false, c.parts[1]), []);
});
test("reading never has a recording", () => {
  assert.deepEqual(playlists({ skill: "reading", parts: parts(["1"]) }, "main", true), []);
});
test("a reload resumes in the right part", () => {
  assert.deepEqual(positionAt([100, 50, 70], 0), { track: 0, at: 0 });
  assert.deepEqual(positionAt([100, 50, 70], 100), { track: 1, at: 0 });
  assert.deepEqual(positionAt([100, 50, 70], 160), { track: 2, at: 10 });
  assert.equal(positionAt([100, 50, 70], 220), null);
});
