import { align, hud } from "../mobile/segments.js";
import test from "node:test";
import assert from "node:assert/strict";
test("a speaker can return, ambiguous speech stays unlabelled", () => {
  const turns = [0, 1, 0].map((speaker, start) => ({
    speaker,
    start,
    end: start + 1,
  }));
  const words = [
    [0, 1],
    [1, 2],
    [2, 3],
    [0, 2],
    [4, 5],
  ].map(([start, end]) => ({ text: "Hello", start, end }));
  assert.deepEqual(
    align(words, turns).map((t) => t.id),
    [0, 1, 0, -1, -1],
  );
  assert.throws(() => align(words, [{}]));
});
test("position requires a direction signal", () => {
  assert.equal(hud("A", "Hello", "Hi", undefined).side, "center");
  assert.equal(hud("B", "Hello", "Hi", "left").side, "left");
});
