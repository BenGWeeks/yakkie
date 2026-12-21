import test from "node:test";
import assert from "node:assert/strict";
import { liveQueue, listeningHealth, livePcm } from "../mobile/liveQueue.js";

function session() {
  const sent = [],
    published = [],
    deleted = [],
    errors = [],
    pending = [];
  const missed = [];
  const queue = liveQueue(
    (part, signal) =>
      new Promise((resolve, reject) => {
        sent.push(part.offset);
        signal.addEventListener("abort", () => reject(Error("cancelled")));
        pending.push({ resolve, reject });
      }),
    (_, offset) => published.push(offset),
    (part) => deleted.push(part.offset),
    (error) => errors.push(error),
    () => {},
    () => missed.push(true),
  );
  return { missed, queue, sent, published, deleted, errors, pending };
}
test("live speech stays in order and Stop drains outstanding translations", async () => {
  const { queue, sent, published, deleted, errors, pending } = session();
  for (const offset of [0, 2, 4]) queue.add({ offset });
  const end = queue.end();
  assert.deepEqual(sent, [0]);
  pending[0].resolve(["first"]);
  await Promise.resolve();
  pending[1].resolve([]);
  await Promise.resolve();
  pending[2].resolve(["third"]);
  await end;
  assert.deepEqual(sent, [0, 2, 4]);
  assert.deepEqual(published, [0, 4]);
  assert.deepEqual(deleted, [0, 2, 4]);
  assert.deepEqual(errors, []);
});
test("live cancellation discards pending audio and ignores late events", async () => {
  const { queue, published, deleted, errors } = session();
  queue.add({ offset: 0 });
  queue.add({ offset: 1 });
  queue.cancel();
  queue.add({ offset: 2 });
  await queue.end();
  assert.deepEqual(published, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(deleted.sort(), [0, 1, 2]);
});
test("a slow gateway skips the oldest waiting clip without stopping", async () => {
  const { queue, pending, sent, deleted, errors, missed } = session();
  for (let offset = 0; offset < 5; offset++) queue.add({ offset });
  assert.deepEqual(deleted, [1]);
  assert.equal(missed.length, 1);
  const done = queue.end();
  for (let i = 0; i < 4; i++) {
    pending[i].resolve([]);
    await Promise.resolve();
  }
  await done;
  assert.deepEqual(sent, [0, 2, 3, 4]);
  assert.equal(deleted.length, 5);
  assert.deepEqual(errors, []);
});
test("a brief outage recovers and a good clip resets the failure count", async () => {
  const { queue, pending, published, errors, missed } = session();
  for (let i = 0; i < 6; i++) {
    queue.add({ offset: i });
    if (i === 2) pending[i].resolve(["ok"]);
    else pending[i].reject({ code: "TIMEOUT" });
    await Promise.resolve();
    assert.equal(errors.length, i === 5 ? 1 : 0);
  }
  await queue.end();
  assert.deepEqual(published, [2]);
  assert.equal(missed.length, 4);
});
test("authentication and TLS errors stop immediately", async () => {
  for (const code of ["HTTP_401", "TLS"]) {
    const { queue, pending, errors, deleted } = session();
    queue.add({ offset: 0 });
    queue.add({ offset: 1 });
    pending[0].reject({ code });
    await Promise.resolve();
    await queue.end();
    assert.equal(deleted.length, 2);
    assert.deepEqual(errors, ["connection"]);
  }
});
import { advanceReplies } from "../mobile/practice.js";
import { learn, preferred, rank } from "../mobile/stylePreferences.js";
test("selected replies survive a topic change, either spoken choice clears the card", () => {
  const options = [{ text: "A kék." }, { text: "A fekete." }];
  const a = { ...options[0], options, question: "What colour?" };
  const b = { text: "Igen", question: "Do you like it?" };
  const heard = [{ text: "Tetszik?" }];
  assert.deepEqual(advanceReplies([a], heard, b), [b]);
  const pinned = { ...a, pinned: true };
  assert.deepEqual(advanceReplies([pinned], heard, b), [pinned, b]);
  assert.deepEqual(advanceReplies([pinned], [{ text: "A fekete!" }]), []);
  assert.deepEqual(advanceReplies([a], [...heard, ...heard, ...heard]), []);
});
test("local style ranking stores counts only and learns from user phrasing", () => {
  const counts = learn([], "Thanks for the invitation!");
  assert.equal(preferred(counts), "warm");
  assert.ok(counts.every(Number.isInteger));
  assert.equal(
    rank([{ meaning: "No" }, { meaning: "Thank you!" }], preferred(counts))[0]
      .meaning,
    "Thank you!",
  );
  assert.equal(preferred(learn(counts, "Just kidding!")), "playful");
});
import { questionReplies } from "../mobile/practice.js";
test("recognises an offer even when the transcript lost its question mark", () => {
  assert.equal(
    questionReplies("Kérsz még egy szelet tortát!", "You want some cake!", 1)[0]
      .meaning,
    "Yes, please.",
  );
});
test("a drink question suggests actual drinks", () => {
  assert.deepEqual(
    questionReplies(
      "Mit szeretnél inni?",
      "What would you like to drink?",
      1,
    ).map((v) => v.text),
    ["Vizet kérek.", "Teát kérek."],
  );
});

import {
  relevantOptions,
  cleanTurn,
  conversationReplies,
} from "../mobile/practice.js";
test("live filters runaway output on either side, retaining normal repetition", () => {
  const good = { text: "Igen, igen!", translation: "Yes, yes!" };
  for (const bad of [
    "3".repeat(60),
    "ლ".repeat(30),
    "no, ".repeat(20),
    "too much ".repeat(8),
    "\uFFFD",
    "안녕",
  ]) {
    assert.deepEqual(
      cleanTurn([good, { ...good, text: bad }, { ...good, translation: bad }]),
      [good],
    );
  }
});
test("comments can offer two replies and speaking one clears the suggestion", () => {
  const options = conversationReplies("Köszönöm!", "Thank you!", 1, 0);
  assert.equal(options.length, 2);
  assert.ok(options.every((x) => x.hint && x.meaning));
  const card = { ...options[0], options, question: "Thank you!" };
  assert.deepEqual(
    advanceReplies([card], [{ text: options[1].text }], card),
    [],
  );
  assert.equal(
    advanceReplies([card], [{ text: "Más." }], {
      question: "Another.",
      reaction: true,
    })[0].question,
    card.question,
  );
});
import { setupLink } from "../mobile/setupLink.js";
test("setup links allow language and HTTPS host only", () => {
  assert.deepEqual(
    setupLink("yakkie://setup?gateway=https%3A%2F%2Fexample.org&from=hu&to=en"),
    { gateway: "https://example.org", from: "hu", to: "en" },
  );
  for (const bad of [
    "#token",
    "?token=secret",
    "?gateway=http://example.org",
    "?gateway=https://a%40example.org",
    "?from=hu&from=en",
    "?from=%",
    "?to=auto",
  ])
    assert.equal(setupLink("yakkie://setup" + bad), null);
});
import { keyword } from "../mobile/vocabulary.js";
test("word hints require whole words on both sides", () => {
  assert.deepEqual(keyword("Az oroszlán!", "The lion!", 1, 0), {
    word: "oroszlán",
    meaning: "lion",
  });
  assert.equal(keyword("majd", "today", 1, 0), undefined);
  assert.equal(keyword("villa", "villa", 1, 0), undefined);
  assert.equal(keyword("Merci", "Gracias", 3, 2).meaning, "gracias");
});

import { dismissalHistory } from "../mobile/practice.js";
import { hasMoreBelow, transcriptMode } from "../mobile/liveQueue.js";
test("dismissal filters recycled options in queued and later suggestions until clear", () => {
  const history = dismissalHistory();
  const card = (question, ...texts) => ({
    question,
    language: 1,
    text: texts[0],
    options: texts.map((text) => ({ language: 1, text })),
  });
  const a = card("Are you here?", "Igen!", "Nem.");
  const b = card("Different question?", "nem", "IGEN");
  const fresh = card("Another?", "Nem!", "Tea", "Víz");
  const manual = { language: 1, text: "Igen" };
  assert.deepEqual(history.dismiss([a, b, manual]), [manual]);
  assert.equal(history.keep(b), null);
  assert.equal(history.keep(card("Are you here", "One", "Two")), null);
  assert.equal(history.keep(fresh).text, "Tea");
  assert.deepEqual(history.dismiss([fresh], true), []);
  assert.equal(history.keep(fresh), null);
  history.clear();
  assert.deepEqual(history.keep(a), a);
});
test("even a small scrollback pauses through new clips and dock resizing", () => {
  const dragging = transcriptMode("following", "drag");
  assert.equal(dragging, "dragging");
  const paused = transcriptMode(
    dragging,
    "release",
    hasMoreBelow(1000, 400, 590, 3),
  );
  assert.equal(paused, "paused");
  for (const action of ["layout", "append", "interrupt", "settle"])
    assert.equal(transcriptMode(paused, action, false), "paused");
  assert.equal(transcriptMode(paused, "jump"), "following");
});
test("resume on dragging or flinging back to the last visible card", () => {
  const drag = transcriptMode("paused", "drag");
  const bottom = hasMoreBelow(1000, 400, 597, 3);
  const released = transcriptMode(drag, "release", bottom);
  assert.equal(released, "settling");
  assert.equal(transcriptMode(released, "quiet", bottom), "following");
  const fling = transcriptMode(transcriptMode(drag, "release", true), "fling");
  assert.equal(transcriptMode(fling, "settle", true), "paused");
  assert.equal(transcriptMode(fling, "settle", bottom), "following");
  assert.equal(
    transcriptMode(transcriptMode(fling, "drag"), "settle", false),
    "dragging",
  );
  assert.equal(
    transcriptMode(transcriptMode(fling, "jump"), "settle", true),
    "following",
  );
});
import { setupFile } from "../mobile/setupLink.js";
test("setup files keep the address and credentials together", () => {
  const good = "https://example.org#dummy#YQ==";
  assert.equal(setupFile(good + "\n").certificate, "YQ==");
  for (const bad of [
    good + "#extra",
    "http://example.org#dummy",
    "https://example.org",
    "https://example.org#bad token",
  ])
    assert.equal(setupFile(bad), null);
});
test("no stock replies to unrelated statements or unknown questions", () => {
  for (const [a, b] of [
    ["Jó jó annyi.", "That's good."],
    ["Ne szegnek.", "Don't break."],
    ["Mikor megyünk?", "When are we going?"],
  ])
    assert.deepEqual(conversationReplies(a, b, 1, 0), []);
  assert.deepEqual(
    conversationReplies("Köszönöm!", "Thank you!", 1, 0).map((o) => o.text),
    ["Szívesen!", "Örömmel."],
  );
  const good = { text: "Szívesen!", meaning: "You're welcome!" };
  assert.deepEqual(
    relevantOptions([
      { text: "Mesélj még!", meaning: "Go on." },
      { text: "Folytasd!", meaning: "What happened next?" },
      good,
      good,
    ]),
    [good],
  );
});

test("jump follows actual overflow, including resizes and stopped history", () => {
  assert.equal(hasMoreBelow(1400, 0, 0), false);
  assert.equal(hasMoreBelow(300, 400, -120), false);
  assert.equal(hasMoreBelow(1400, 400, 0), true);
  assert.equal(hasMoreBelow(1400, 400, 990), true);
  assert.equal(hasMoreBelow(1400, 400, 1000), false);
  assert.equal(hasMoreBelow(1400, 300, 1000), true);
  assert.equal(hasMoreBelow(1500, 400, 1000), true);
});

test("thanks can get fresh suggestions again after six intervening turns", () => {
  const history = dismissalHistory();
  const options = conversationReplies(
    "Köszönöm szépen!",
    "Thank you very much!",
    1,
    0,
  );
  assert.equal(options.length, 2);
  const card = { ...options[0], question: "Thank you very much!", options };
  history.dismiss([card]);
  for (let i = 0; i < 6; i++) {
    history.advance();
    assert.equal(history.keep(card), null);
  }
  history.advance();
  assert.deepEqual(history.keep(card), card);
});

import { phrasePair } from "../mobile/phrasePair.js";
test("common phrases follow the selected source and translation, independent of app language", () => {
  const codes = ["en", "hu", "es", "fr"];
  for (let from = 0; from < 4; from++)
    for (let to = 0; to < 4; to++) {
      assert.deepEqual(phrasePair(from, to, 1, [{ language: "es" }], codes), {
        lang: from,
        meaning: to,
      });
    }
});
test("Auto uses the latest supported foreign speech and ignores own replies", () => {
  const codes = ["en", "hu", "es", "fr"];
  const lines = [
    { language: "hu" },
    { language: "fr" },
    { language: "es", reply: "es" },
    { language: "en" },
    { language: "unknown" },
  ];
  assert.deepEqual(phrasePair(-1, 0, 1, lines, codes), { lang: 3, meaning: 0 });
  assert.deepEqual(phrasePair(-1, 0, 1, [], codes), { lang: 1, meaning: 0 });
});
import { pairLink } from "../mobile/setupLink.js";
test("one-time pairing links are distinct from settings and require a strict HTTPS origin", () => {
  const code = "A".repeat(43),
    link =
      "yakkie://setup?gateway=https%3A%2F%2Fexample.org%3A8765&pair=" + code;
  assert.deepEqual(pairLink(link + "&cert=YWJj"), {
    gateway: "https://example.org:8765",
    code,
    cert: "YWJj",
  });
  assert.equal(setupLink(link), null);
  for (const bad of [
    link + "#secret",
    link + "&token=x",
    link.replace("https", "http"),
    link.replace("example.org", "example.org%2Fpath"),
    link.slice(0, -1),
  ])
    assert.equal(pairLink(bad), null);
});

test("learns from personal replies in each interface language", () => {
  for (const text of ["Thank you", "Köszönöm", "Muchas gracias", "Merci"])
    assert.equal(preferred(learn([], text)), "warm");
  for (const text of [
    "Just kidding",
    "Vicces",
    "Es una broma",
    "Une blague",
    "Très drôle",
  ])
    assert.equal(preferred(learn([], text)), "playful");
});

test("the latest arrow ignores blank space below the last visible card", () => {
  for (const space of [6, 40]) {
    const height = 900 + space;
    assert.equal(hasMoreBelow(height, 400, 490, space), true);
    assert.equal(hasMoreBelow(height, 400, 500, space), false);
    assert.equal(hasMoreBelow(height, 400, 499.5, space), false);
    assert.equal(hasMoreBelow(height, 400, 500 + space, space), false);
    assert.equal(hasMoreBelow(height, 300, 500, space), true);
    assert.equal(hasMoreBelow(height, 450, 500, space), false);
    assert.equal(hasMoreBelow(400 + space, 400, 0, space), false);
  }
});

test("a late fling after lifting at the bottom never triggers a jump back", () => {
  const release = transcriptMode("dragging", "release", false);
  assert.equal(release, "settling");
  const moving = transcriptMode(release, "fling");
  assert.equal(moving, "coasting");
  assert.equal(transcriptMode(moving, "quiet", false), "coasting");
  assert.equal(transcriptMode(moving, "settle", true), "paused");
  assert.equal(transcriptMode(release, "quiet", true), "paused");
  assert.equal(
    transcriptMode(transcriptMode(release, "drag"), "quiet", false),
    "dragging",
  );
  assert.equal(transcriptMode(release, "jump"), "following");
});

test("a quiet room has microphone frames but a stalled recorder does not", () => {
  assert.equal(listeningHealth(20000, 19900, 0, null, 0), "NO_SPEECH");
  assert.equal(listeningHealth(20000, 16000, 0, null, 0), "MIC_STALLED");
  assert.equal(listeningHealth(20000, 19900, 19999, null, 0), "LISTENING");
});
test("processing, queued speech and a delayed response are distinct", () => {
  assert.equal(listeningHealth(20000, 19900, 19000, 19000, 1), "PROCESSING");
  assert.equal(listeningHealth(20000, 19900, 19000, 18000, 2), "QUEUED");
  assert.equal(listeningHealth(20000, 19900, 19000, 12000, 3), "SLOW_CLIP");
  assert.equal(listeningHealth(20000, 19900, 19000, null, 0), "LISTENING");
});

test("offline catches up in ordered groups without waiting for a full batch", async () => {
  const batches = [],
    deleted = [],
    missed = [],
    counts = [];
  const queue = liveQueue(
    async (_, signal, batch) => {
      assert.equal(signal.aborted, false);
      batches.push(batch.map((x) => x.offset));
      return [];
    },
    () => {},
    (item) => deleted.push(item.offset),
    assert.fail,
    (n) => counts.push(n),
    (why) => missed.push(why),
    () => true,
  );
  const offsets = [0, 6, 12, 18, 24, 40, 46, 52, 58, 64];
  for (const offset of offsets) queue.add({ offset });
  assert.deepEqual(batches, [[0]]);
  await queue.end();
  assert.deepEqual(batches, [[0], [6, 12, 18], [24], [40, 46, 52], [58, 64]]);
  assert.deepEqual(deleted, offsets);
  assert.deepEqual(missed, []);
  assert.equal(Math.max(...counts), 10);
  assert.equal(counts.at(-1), 0);
});

test("offline overflow reports loss and cancellation cleans up every grouped file", async () => {
  const deleted = [],
    missed = [];
  const queue = liveQueue(
    async (part, signal, batch) => {
      if (part.offset === 0) return [];
      assert.equal(batch.length, 3);
      await new Promise((resolve) => signal.addEventListener("abort", resolve));
      return ["cancelled"];
    },
    assert.fail,
    (item) => deleted.push(item.offset),
    assert.fail,
    () => {},
    (why) => missed.push(why),
    () => true,
  );
  for (let offset = 0; offset < 11; offset++) queue.add({ offset });
  await Promise.resolve();
  assert.deepEqual(missed, ["backlog"]);
  assert.deepEqual(deleted, [1, 0]);
  queue.cancel();
  await queue.end();
  assert.deepEqual(
    deleted.sort((a, b) => a - b),
    Array.from({ length: 11 }, (_, i) => i),
  );
});

test("grouped live WAVs pass signed PCM16 samples to Whisper without headers", () => {
  const clip = Uint8Array.from(
    Buffer.from(
      "524946462800000057415645666d74201000000001000100803e0000007d00000200100064617461040000000080ff7f",
      "hex",
    ),
  );
  const next = new Uint8Array(50).subarray(2);
  next.set(clip);
  next.set([1, 0, 255, 255], 44);
  assert.deepEqual(
    [...new Uint8Array(livePcm([clip, next]))],
    [0, 128, 255, 127, 1, 0, 255, 255],
  );
  assert.throws(() => livePcm([clip.subarray(0, 46)]));
  next[22] = 2;
  assert.throws(() => livePcm([clip, next]));
});
