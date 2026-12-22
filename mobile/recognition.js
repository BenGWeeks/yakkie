// Auto sends to the configured gateway first. Once offline, stay offline until Stop.
export function recognizer(mode, remote, local, switched) {
  let device = mode === "device";
  function fallback(code) {
    if (
      mode !== "auto" ||
      device ||
      ![
        "TIMEOUT",
        "CONNECT",
        "IO",
        "DNS",
        "NETWORK",
        "HTTP_408",
        "HTTP_429",
        "HTTP_500",
        "HTTP_502",
        "HTTP_503",
        "HTTP_504",
      ].includes(code)
    )
      return false;
    device = true;
    switched();
    return true;
  }
  return {
    fallback,
    async run(part, signal) {
      if (!device) {
        try {
          return await remote(part, signal);
        } catch (error) {
          if (signal.aborted || !fallback(error?.code)) throw error;
        }
      }
      if (signal.aborted) throw Error("Cancelled");
      return local(part, signal);
    },
  };
}

import { sections } from "./phraseData.js";
import { words } from "./vocabulary.js";
const phrases = sections.flatMap((section) => section.rows).concat(words);
function phraseKey(text) {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/^[¡¿]+|[.!?…]+$/gu, "")
    .trim();
}
// Preserve the raw transcript. Only use the dictionary for a complete phrase.
export function knownEnglish(text, lang) {
  if (lang < 1 || lang > 3) return undefined;
  let key = phraseKey(text);
  if (lang === 1 && key === "köszönöm szépén") key = "köszönöm szépen";
  return phrases.find((row) => phraseKey(row[lang]) === key)?.[0];
}
export function spokenText(text) {
  return text
    .replace(/\[(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE)\]/gi, "")
    .trim();
}

export function localReply(text, source, target) {
  if (
    ![0, 1, 2, 3].includes(source) ||
    ![0, 1, 2, 3].includes(target) ||
    source === target
  )
    return;
  const key = phraseKey(text.trim());
  if (!key) return;
  return phrases.find((row) => phraseKey(row[source]) === key)?.[target];
}
