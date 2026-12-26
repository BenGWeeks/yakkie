import test from "node:test";
import assert from "node:assert/strict";
import { speechStats, summary } from "../mobile/speechStats.js";
import { liveQueue } from "../mobile/liveQueue.js";

test("speech diagnostics weight grouped results by clip and compare separate sessions", () => {
  const store = speechStats();
  const run = store.session();
  run("Base", { waiting: 5400 });
  run("Base", { waiting: 3000, missed: 1 });
  run("Base", {
    count: 3,
    duration: 8000,
    elapsed: 4000,
    delay: 12000,
    text: "private",
  });
  run("Base", { count: 1, duration: 2000, elapsed: 1000, delay: 2000 });
  run("private", { count: 42 });
  const next = store.session();
  next("Gateway", { count: 1 });
  assert.deepEqual(Object.keys(store.snapshot()), ["Base", "Gateway"]);
  const row = store.snapshot().Base;
  assert.ok(Number.isFinite(row.updated));
  assert.deepEqual(row, {
    updated: row.updated,
    peak: 5400,
    count: 4,
    duration: 10000,
    elapsed: 5000,
    delay: 14000,
    missed: 1,
  });
  assert.match(summary("Base", row, 0), /3.5 s.*5.4 s\nmissed 1.*0.50×/);
  for (let i = 0; i < 4; i++)
    assert.doesNotMatch(
      summary("Gateway", store.snapshot().Gateway, i),
      /undefined|NaN|Infinity/,
    );
  next("Base", { count: 1 });
  assert.equal(store.snapshot().Base.count, 1);
  store.clear();
  next("Base", { count: 1 });
  assert.deepEqual(store.snapshot(), {});
});
test("peak queued audio excludes the in-flight batch and periods without speech", async () => {
  const samples = [];
  const queue = liveQueue(
    async () => [],
    assert.fail,
    () => {},
    assert.fail,
    (_, ms) => samples.push(ms),
  );
  queue.add({ offset: 0, durationMs: 6000 });
  queue.add({ offset: 15, durationMs: 1300 });
  queue.add({ offset: 20, durationMs: 2400 });
  await queue.end();
  assert.equal(Math.max(...samples), 3700);
  assert.equal(samples.at(-1), 0);
});

test("diagnostics notify active listeners only for accepted updates and resets", () => {
  const store = speechStats();
  const run = store.session();
  const counts = [];
  const unsubscribe = store.subscribe(() =>
    counts.push(store.snapshot().Base?.count),
  );
  run("unknown");
  run("Base", { count: 2 });
  store.clear();
  run("Base", { count: 3 });
  unsubscribe();
  store.session()("Base", { count: 4 });
  assert.deepEqual(counts, [2, undefined]);
  assert.equal(store.snapshot().Base.count, 4);
});
