import test from "node:test";
import assert from "node:assert/strict";
import { shareWord, discoveryUrl } from "../mobile/shareWord.js";
test("share uses one vocabulary entry and only a fixed public link", () => {
  assert.equal(
    shareWord(0, 1, 0),
    "Today I learnt “oroszlán” means “lion” with Yakkie!\n" + discoveryUrl,
  );
  for (const ui of [0, 1, 2, 3]) {
    const message = shareWord(0, 1, ui);
    assert.ok(message.endsWith("\n" + discoveryUrl));
    assert.equal(message.split("oroszlán").length, 2);
  }
  assert.throws(() => shareWord("private text", 1, 0));
  assert.throws(() => shareWord(-1, 1, 0));
});
