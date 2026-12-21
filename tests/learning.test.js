import test from "node:test";
import assert from "node:assert/strict";
import { dailyId } from "../mobile/homeWords.js";
import { shareWord } from "../mobile/shareWord.js";
import { words, withTips } from "../mobile/vocabulary.js";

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

const codes = ["en", "hu", "es", "fr"];
const thanks = {
  text: "Köszönöm szépen!",
  translation: "Thank you very much!",
  language: "hu",
};
test("skip a recent tip, keep the spoken line and prefer another matched word", () => {
  const [first, repeat] = withTips(
    [],
    [thanks, { ...thanks, text: "KÖSZÖNÖM." }],
    -1,
    0,
    codes,
  );
  assert.equal(words[first.tip.id][1], "köszönöm");
  assert.equal(repeat.tip, undefined);
  assert.equal(repeat.translation, thanks.translation);
  const [next] = withTips(
    [first, repeat],
    [{ text: "Köszönöm, kávé!", translation: "Thank you, coffee!" }],
    1,
    0,
    codes,
  );
  assert.equal(words[next.tip.id][1], "kávé");
});
test("tips resume after 30 intervening lines or a fresh conversation", () => {
  const first = withTips([], [thanks], -1, 0, codes);
  const batch = withTips(first, Array(31).fill(thanks), -1, 0, codes);
  assert.equal(batch.filter((line) => line.tip).length, 1);
  assert.deepEqual(batch[30].tip, first[0].tip);
  assert.deepEqual(withTips([], [thanks], -1, 0, codes), first);
});
