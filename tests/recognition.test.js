import assert from "node:assert/strict";
import test from "node:test";
import { recognizer } from "../mobile/recognition.js";

function setup(mode, code) {
  const calls = [];
  const route = recognizer(
    mode,
    async (part) => {
      calls.push(["gateway", part]);
      if (code) throw { code };
      return ["server"];
    },
    async (part) => {
      calls.push(["device", part]);
      return ["local"];
    },
    () => calls.push("switch"),
  );
  return { route, calls };
}
const signal = { aborted: false };
test("device mode never invokes the gateway", async () => {
  const { route, calls } = setup("device");
  assert.deepEqual(await route.run("a", signal), ["local"]);
  assert.deepEqual(calls, [["device", "a"]]);
});
test("auto retries the failed clip locally and stays offline", async () => {
  const { route, calls } = setup("auto", "TIMEOUT");
  await route.run("a", signal);
  await route.run("b", signal);
  assert.deepEqual(calls, [
    ["gateway", "a"],
    "switch",
    ["device", "a"],
    ["device", "b"],
  ]);
});
test("an unavailable gateway on startup can fall back before uploading", async () => {
  const { route, calls } = setup("auto");
  assert.equal(route.fallback("CONNECT"), true);
  await route.run("a", signal);
  assert.deepEqual(calls, ["switch", ["device", "a"]]);
});
test("explicit gateway mode, bad credentials, TLS and cancellations do not switch", async () => {
  for (const [mode, code, aborted] of [
    ["gateway", "TIMEOUT", false],
    ["auto", "HTTP_401", false],
    ["auto", "TLS", false],
    ["auto", "IO", true],
  ]) {
    const { route, calls } = setup(mode, code);
    await assert.rejects(route.run("a", { aborted }));
    assert.deepEqual(calls, [["gateway", "a"]]);
  }
});

import { knownEnglish, spokenText } from "../mobile/recognition.js";
test("offline dictionary matches whole utterances without replacing longer sentences", () => {
  assert.equal(knownEnglish("Köszönöm szépen!", 1), "Thank you very much.");
  assert.equal(knownEnglish("Köszönöm szépén.", 1), "Thank you very much.");
  assert.equal(knownEnglish("Köszönöm, hogy eljöttél!", 1), undefined);
  assert.equal(knownEnglish("Gracias", 2), "thank you");
  assert.equal(knownEnglish("Merci beaucoup!", 3), "Thank you very much.");
  assert.equal(spokenText("[BLANK_AUDIO]"), "");
  assert.equal(spokenText("[MUSIC] Hello!"), "Hello!");
});
