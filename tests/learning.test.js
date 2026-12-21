import test from "node:test";
import assert from "node:assert/strict";
import { dailyId } from "../mobile/homeWords.js";
import { shareWord } from "../mobile/shareWord.js";
import { words } from "../mobile/vocabulary.js";

test("daily shares include the current public word, local meaning and site in every language", () => {
  for (let day = 0; day < 31; day++) {
    const id = dailyId(day);
    for (let ui = 0; ui < 4; ui++) {
      for (let lang = 0; lang < 4; lang++) {
        const [caption, url, ...rest] = shareWord(id, lang, ui).split("\n");
        assert.ok(caption.includes(words[id][lang]));
        assert.ok(caption.includes(words[id][ui]));
        assert.equal(url, "https://getyakk.ie");
        assert.deepEqual(rest, []);
      }
    }
  }
});
