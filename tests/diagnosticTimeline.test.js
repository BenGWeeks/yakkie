import test from "node:test";
import assert from "node:assert/strict";
import { appendEvent, settingEntry } from "../mobile/diagnosticEntry.js";

test("diagnostic times use UTC milliseconds and preserve newest-first order across midnight", () => {
  const now = Date.UTC(2026, 11, 21, 23, 59, 59, 999);
  const before = appendEvent([], settingEntry("model", "Tiny"), now);
  const after = appendEvent(before, "LIVE · START", now + 1);
  assert.deepEqual(after, [
    "2026-12-22T00:00:00.000Z LIVE · START",
    "2026-12-21T23:59:59.999Z SETTINGS · model · Tiny",
  ]);
  assert.equal(before.length, 1);
});
test("only allowlisted settings and states may enter reports", () => {
  for (const [key, value] of [
    ["token", "private"],
    ["connection", "secret"],
    ["model", "Tiny\nprivate"],
    ["__proto__", "on"],
    ["from", "unknown"],
  ]) {
    assert.equal(settingEntry(key, value), null);
    assert.deepEqual(appendEvent([], settingEntry(key, value)), []);
  }
  assert.equal(
    settingEntry("connection", "saved"),
    "SETTINGS · connection · saved",
  );
});
test("frequent activity cannot evict recent setting changes", () => {
  let events = [];
  for (let i = 0; i < 20; i++)
    events = appendEvent(
      events,
      settingEntry("background", i % 2 ? "on" : "off"),
      i,
    );
  for (let i = 0; i < 80; i++)
    events = appendEvent(events, "LIVE · BACKLOG", i + 20);
  assert.equal(events.length, 36);
  assert.equal(events.filter((line) => line.includes("SETTINGS")).length, 12);
  assert.match(events.at(-1), /008Z SETTINGS/);
});
