import test from "node:test";
import assert from "node:assert/strict";
import {
  align,
  hud,
  clipSpeakers,
  freeSpeaker,
  speakerKey,
} from "../mobile/segments.js";

test("400 clips reuse local numbers without inheriting another voice's name", () => {
  const keys = new Set();
  for (let i = 1; i <= 400; i++) {
    const [first, other, again, uncertain] = clipSpeakers(
      [{ id: 288 }, { id: 0 }, { id: 288 }, { id: -1 }],
      i,
    );
    assert.deepEqual(
      [first.id, other.id, again.id, uncertain.id],
      [0, 1, 0, -1],
    );
    assert.equal(speakerKey(first), speakerKey(again));
    assert.notEqual(speakerKey(first), speakerKey({ id: 0 }));
    keys.add(speakerKey(first));
    keys.add(speakerKey(other));
  }
  assert.equal(keys.size, 800);
});
test("a new distinct voice is still welcome after ten speakers", () => {
  const lines = Array.from({ length: 11 }, (_, id) => ({ id }));
  const ids = clipSpeakers([...lines, { id: 3 }, { id: -1 }], undefined).map(
    (l) => l.id,
  );
  assert.deepEqual(ids, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 3, -1]);
  assert.equal(freeSpeaker(ids), 11);
  assert.equal(freeSpeaker(ids.filter((id) => id !== 7)), 7);
});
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
test("single voices stay unnumbered across clips and ambiguous lines do not create voices", () => {
  const [a] = clipSpeakers([{ id: 0 }, { id: -1 }, { id: 0 }], 1);
  const [b] = clipSpeakers([{ id: 0 }], 2);
  assert.ok(a.solo && b.solo);
  assert.notEqual(speakerKey(a), speakerKey(b));
  assert.ok(
    clipSpeakers([{ id: 0 }, { id: 1 }], 3).every((line) => !line.solo),
  );
  assert.equal(clipSpeakers([{ id: 0 }], undefined)[0].solo, false);
});

test("matched speaker keeps a name only in the same gateway conversation", () => {
  const make = (clip, scope) =>
    clipSpeakers([{ id: 5, voiceScope: scope }], clip)[0];
  const a = make(1, "a".repeat(32));
  assert.equal(a.id, 5);
  assert.equal(speakerKey(a), speakerKey(make(2, "a".repeat(32))));
  assert.notEqual(speakerKey(a), speakerKey(make(3, "b".repeat(32))));
  assert.equal(make(4, "bad").solo, true);
});
