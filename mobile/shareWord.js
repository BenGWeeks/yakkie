import { words } from "./vocabulary.js";

export const discoveryUrl = "https://getyakk.ie";

// Use the public vocabulary only. Never accept a transcript, speaker or server URL.
export function shareWord(id, lang, ui) {
  if (
    ![id, lang, ui].every(Number.isInteger) ||
    !words[id]?.[lang] ||
    !words[id][ui]
  )
    throw new RangeError("Unknown word or language");
  const word = words[id][lang];
  const meaning = words[id][ui];
  const term = word === meaning ? word : word + " (" + meaning + ")";
  return (
    [
      "Today I learnt “" +
        word +
        "”" +
        (word === meaning ? "" : " means “" + meaning + "”") +
        " with Yakkie!",
      "Ma ezt tanultam a Yakkie-val: „" + term + "”!",
      "Hoy aprendí «" + term + "» con Yakkie.",
      "Aujourd’hui, j’ai appris « " + term + " » avec Yakkie.",
    ][ui] +
    "\n" +
    discoveryUrl
  );
}
