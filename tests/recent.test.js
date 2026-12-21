import test from "node:test";
import assert from "node:assert/strict";
import {
  addMatches,
  prune,
  recentList,
  dayNumber,
} from "../mobile/recentWords.js";
import { words, matchedWords } from "../mobile/vocabulary.js";
const codes = ["en", "hu", "es", "fr"];
const first = {
  language: "hu",
  text: "Az óváros gyönyörű.",
  translation: "The old town is beautiful.",
};
const next = {
  language: "hu",
  text: "Holnap, holnap!",
  translation: "Tomorrow, tomorrow!",
};
test("multiple words, newest first, counted once per utterance across sessions", () => {
  const before = addMatches([], [first, next], -1, 0, codes, 10);
  const entries = addMatches(
    JSON.parse(JSON.stringify(before)),
    [first],
    1,
    0,
    codes,
    11,
  );
  assert.deepEqual(
    recentList(entries, 1).map((r) => [words[r.id][1], r.day, r.count]),
    [
      ["gyönyörű", 11, 2],
      ["óváros", 11, 2],
      ["holnap", 10, 1],
    ],
  );
  assert.ok(
    entries.every((row) => row.length === 3 && row.every(Number.isInteger)),
  );
});
test("skip personal replies, unsupported sources and unmatched translations", () => {
  assert.deepEqual(
    addMatches(
      [],
      [
        { ...next, reply: "hu" },
        { ...next, language: "xx" },
        { ...next, translation: "today" },
        { ...next, translation: "" },
      ],
      1,
      0,
      codes,
      10,
    ),
    [],
  );
  assert.equal(matchedWords("Jó reggelt!", "Good morning!", 1, 0).length, 1);
  assert.equal(matchedWords("hidak", "bridge", 1, 0).length, 0);
});
test("separate detected languages and use explicit source when detection is absent", () => {
  const rows = addMatches(
    [],
    [
      { text: "Merci", translation: "Thank you", language: "fr" },
      { text: "puente", translation: "bridge" },
    ],
    2,
    0,
    codes,
    11,
  );
  assert.equal(recentList(rows, 1).length, 0);
  assert.equal(words[recentList(rows, 2)[0].id][2], "puente");
  assert.equal(words[recentList(rows, 3)[0].id][3], "merci");
});
test("seven local days, bounded storage and invalid records", () => {
  const d = dayNumber(new Date(2026, 1, 1));
  assert.equal(dayNumber(new Date(2026, 0, 31, 23, 59)), d - 1);
  const valid = [d - 6, 1, 0];
  assert.deepEqual(
    prune(
      [
        null,
        [d - 7, 1, 0],
        valid,
        [d + 1, 1, 0],
        [d, 1, -1],
        [d, 4, 0],
        [d, 0, 0, "sentence"],
      ],
      d,
    ),
    [valid],
  );
  assert.equal(
    addMatches([], Array(300).fill(next), 1, 0, codes, d).length,
    256,
  );
});
