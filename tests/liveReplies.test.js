import test from "node:test";
import assert from "node:assert/strict";
import { liveQueue, captureTime } from "../mobile/liveQueue.js";
import { localReply } from "../mobile/recognition.js";

test("resume after 3:24 advances immediately and preserves native clip spacing", () => {
  const first = captureTime({ start: 204.8 }, "new", 0);
  assert.equal(first.start, 205);
  assert.equal(captureTime(first, "new", 6.1).start, 211.1);
  assert.equal(captureTime(first, "another", 0).start, 206);
  assert.equal(captureTime(undefined, "fresh", 4).start, 4);
});
test("complete typed vocabulary and phrasebook matches can stay local", () => {
  assert.equal(localReply("Scorpion", 0, 1), "skorpió");
  assert.equal(localReply(" SKORPIÓ! ", 1, 0), "scorpion");
  assert.equal(localReply("Scorpion", 3, 2), "escorpión");
  assert.equal(localReply("Enjoy your meal!", 0, 1), "Jó étvágyat!");
  assert.equal(localReply("I saw a scorpion", 0, 1), undefined);
  assert.equal(localReply("Scorpion", 0, 4), undefined);
});
test("short clips share the existing time budget and process in ordered bounded groups", async () => {
  const sizes = [],
    missed = [];
  const queue = liveQueue(
    async (_, signal, batch) => {
      sizes.push(batch.length);
      assert.ok(batch.reduce((n, x) => n + x.durationMs, 0) <= 18000);
      return [];
    },
    assert.fail,
    () => {},
    assert.fail,
    () => {},
    (reason) => missed.push(reason),
    () => true,
  );
  for (let i = 0; i < 19; i++) queue.add({ offset: i * 3, durationMs: 3000 });
  await queue.end();
  assert.deepEqual(sizes, [1, 6, 6, 6]);
  assert.deepEqual(missed, []);
});
