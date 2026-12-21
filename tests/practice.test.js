import test from "node:test";
import assert from "node:assert/strict";
import { matchesPhrase, pauseDetector } from "../mobile/practice.js";
test("practice tolerates punctuation, accents and small transcription errors", () => {
  for (const [a, b] of [
    ["Köszönöm!", "koszonom"],
    ["Nagyon finom!", "Nagyon finon."],
    ["¿Dónde está?", "donde esta"],
    ["C’est bon", "c'est bon!"],
    ["Hello!", "hello"],
  ])
    assert.ok(matchesPhrase(a, b));
});
test("silence, short fragments, changed intent and unrelated speech keep the card", () => {
  for (const b of [
    "",
    "!!!",
    "Nem",
    "Köszönöm",
    "Igen, köszönöm",
    "Nem köszönöm szépen",
  ])
    assert.equal(matchesPhrase("Nem, köszönöm!", b), false);
  assert.equal(matchesPhrase("I need 1234", "I need 1235"), false);
});
test("wait for speech and a full pause, or allow manual stop without metering", () => {
  const pause = pauseDetector();
  assert.equal(pause(-120, 3000), false);
  assert.equal(pause(-18, 3200), false);
  assert.equal(pause(-24, 3400), false);
  assert.equal(pause(-90, 4600), false);
  assert.equal(pause(undefined, 5000), false);
  assert.equal(pause(-95, 5000), true);
});
import { queuedReplies, afterAttempt } from "../mobile/practice.js";
test("the pinned reply survives new choices, full queue, duplicate taps and misses", () => {
  const replies = ["Igen", "Nem", "Szia", "Kérek"].map((text) => ({
    language: 1,
    text,
  }));
  const full = replies.reduce((q, item) => queuedReplies(q, item), []);
  assert.deepEqual(full, replies.slice(0, 3));
  assert.equal(queuedReplies(full, replies[3]), full);
  const changed = queuedReplies(full, replies[3], true);
  assert.deepEqual(changed, [replies[0], replies[1], replies[3]]);
  assert.equal(afterAttempt(changed, "Nem"), changed);
  assert.deepEqual(afterAttempt(changed, "Igen!"), changed.slice(1));
  assert.equal(
    queuedReplies(changed, { language: 1, text: "IGEN!" }, true),
    changed,
  );
});
import {
  hungarianGuide,
  browseReply,
  questionReplies,
} from "../mobile/practice.js";
test("questions offer two alternatives and horizontal swipes browse without dismissing", () => {
  const replies = questionReplies(
    "Mi a kedvenc színed?",
    "What's your favourite colour?",
    -1,
  );
  assert.deepEqual(
    replies.map((r) => r.meaning),
    ["Blue", "Black"],
  );
  assert.equal(replies[1].text, "A fekete.");
  assert.equal(hungarianGuide("Kék fekete"), "KAYK FEH-keh-teh");
  assert.equal(browseReply(0, 4, -90, 10), 1);
  assert.equal(browseReply(0, 4, 90, 10), 3);
  assert.equal(browseReply(3, 4, -90, 0), 0);
  assert.equal(browseReply(1, 2, -90, 100), 1);
  assert.equal(browseReply(0, 2, -25, 0), 0);
  assert.equal(browseReply(0, 1, 100, 0), 0);
});
import { entry } from "../mobile/diagnosticEntry.js";
test("diagnostics discard raw errors, token fragments and exception messages", () => {
  for (const input of [
    "HTTP_401 private",
    "my transcript",
    new Error("private"),
    "TLS\nsecret",
    null,
  ]) {
    assert.equal(
      entry(true, input, 12, true),
      "TEST · custom TLS · NETWORK · 12ms",
    );
  }
  assert.equal(
    entry(false, "HTTP_401", 15, false),
    "CLIP · system TLS · HTTP_401 · 15ms",
  );
});

import { pinFirst } from "../mobile/practice.js";
test("a phrase selected on another tab immediately leads the reply dock", () => {
  const old = { text: "Kék.", language: 1, question: "Colour?" };
  const phrase = { text: "Hol van a mosdó?", language: 1 };
  const pinned = { ...phrase, pinned: true };
  assert.deepEqual(pinFirst([old], phrase), [pinned, old]);
  assert.deepEqual(
    pinFirst([old, { ...phrase, text: "HOL VAN A MOSDÓ!" }], phrase),
    [pinned, old],
  );
  const full = [
    old,
    { text: "Tea", language: 1 },
    { text: "Kávé", language: 1 },
  ];
  assert.equal(pinFirst(full, phrase), full);
  assert.deepEqual(pinFirst(full, phrase, true), [pinned, ...full.slice(0, 2)]);
});
