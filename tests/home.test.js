import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dailyId, reviewIds } from "../mobile/homeWords.js";
import { words } from "../mobile/vocabulary.js";

test("Home daily vocabulary stays aligned with all four Android widget translations", () => {
  const source = readFileSync(
    "mobile/widget/native/java/ie/getyakk/yakkie/WordWidget.kt",
    "utf8",
  );
  const rows = Array.from(source.matchAll(/^\s*"([^"]+\|[^"]+)",?$/gm), (m) =>
    m[1].split("|"),
  );
  assert.equal(rows.length, 31);
  for (const [i, row] of rows.entries()) {
    const id = dailyId(20808 + i);
    assert.equal(id, i);
    assert.equal(dailyId(20808 + i - 31), i);
    assert.deepEqual(
      row,
      [1, 0, 2, 3].map((lang) => words[id][lang]),
    );
  }
});
test("flashcards prioritise actual recent words and keep bookmarks separate", () => {
  const saved = [9, 10],
    recent = [3, 4, 5, 6];
  assert.deepEqual(reviewIds(false, saved, recent, 0), [3, 4, 5]);
  assert.deepEqual(reviewIds(true, saved, recent, 0), [10, 9]);
  assert.deepEqual(saved, [9, 10]);
  assert.deepEqual(reviewIds(true, [], recent, 0), []);
  assert.deepEqual(reviewIds(false, [], [], 6), [34, 20, 4]);
});
