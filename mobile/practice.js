// Compare the whole utterance. Never accept a phrase embedded in a longer sentence.
function normalise(value) {
  return value
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
export function matchesPhrase(target, heard) {
  const a = normalise(target),
    b = normalise(heard);
  if (!a || !b) return false;
  if (a === b) return true;
  if (
    a.length < 8 ||
    a.length > 256 ||
    a.split(" ").length !== b.split(" ").length
  )
    return false;
  // Allow occasional spelling errors, but not substitutions of short words or numbers.
  const words = a.split(" "),
    other = b.split(" ");
  let changes = 0;
  for (const [i, word] of words.entries()) {
    const next = other[i];
    if (word === next) continue;
    if (Math.min(word.length, next.length) < 4 || /\d/.test(word + next))
      return false;
    const row = Array.from({ length: next.length + 1 }, (_, j) => j);
    for (let k = 1; k <= word.length; k++) {
      let diagonal = row[0];
      row[0] = k;
      for (let j = 1; j <= next.length; j++) {
        const old = row[j];
        row[j] = Math.min(
          old + 1,
          row[j - 1] + 1,
          diagonal + Number(word[k - 1] !== next[j - 1]),
        );
        diagonal = old;
      }
    }
    if (row[next.length] > 1) return false;
    changes++;
  }
  return changes <= Math.min(2, Math.floor(a.length / 8));
}

// Only end an attempt after sustained speech followed by a pause.
export function pauseDetector() {
  let voiced = 0,
    lastVoice = 0;
  return (level, elapsed) => {
    if (!Number.isFinite(level)) return false;
    if (level > -40) {
      voiced++;
      lastVoice = elapsed;
    }
    return voiced >= 2 && elapsed - lastVoice >= 1600;
  };
}

export function queuedReplies(queue, reply, replace = false) {
  if (
    queue.some(
      (r) =>
        r.language === reply.language &&
        normalise(r.text) === normalise(reply.text),
    )
  )
    return queue;
  if (queue.length < 3) return [...queue, reply];
  return replace ? [queue[0], queue[1], reply] : queue;
}
// A phrase the user chose takes priority over automatic suggestions.
export function pinFirst(queue, item, replace = false) {
  const rest = queue.filter(
    (r) =>
      r.language !== item.language ||
      normalise(r.text) !== normalise(item.text),
  );
  if (rest.length >= 3 && !replace) return queue;
  return [{ ...item, pinned: true }, ...rest.slice(0, 2)];
}
export function afterAttempt(queue, heard) {
  return queue.length && matchesPhrase(queue[0].text, heard)
    ? queue.slice(1)
    : queue;
}

// Approximate English spelling for Hungarian text without a curated guide.
const sounds = {
  dzs: "j",
  cs: "ch",
  gy: "dy",
  ly: "y",
  ny: "ny",
  sz: "s",
  ty: "ty",
  zs: "zh",
  a: "aw",
  á: "ah",
  c: "ts",
  e: "eh",
  é: "ay",
  i: "ee",
  í: "ee",
  j: "y",
  o: "o",
  ó: "oh",
  ö: "ö",
  ő: "öö",
  s: "sh",
  u: "oo",
  ú: "oo",
  ü: "ü",
  ű: "üü",
};
export function hungarianGuide(text) {
  return text.toLowerCase().replace(/[a-záéíóöőúüű]+/gu, (word) => {
    const parts = [""];
    let vowel = false;
    for (const ch of word.match(/dzs|cs|gy|ly|ny|sz|ty|zs|./gu) || []) {
      if (/[aeiouáéíóöőúüű]/u.test(ch)) {
        if (vowel) {
          const prev = parts.pop();
          const split = prev.lastIndexOf("|");
          parts.push(prev.slice(0, split), prev.slice(split + 1));
        }
        vowel = true;
        parts[parts.length - 1] += (sounds[ch] || ch) + "|";
      } else parts[parts.length - 1] += sounds[ch] || ch;
    }
    parts[0] = parts[0].toUpperCase();
    return parts.join("-").replaceAll("|", "");
  });
}
export function browseReply(index, size, dx, dy) {
  if (size < 2 || Math.abs(dx) <= 48 || Math.abs(dx) <= 2 * Math.abs(dy))
    return index;
  return (index + size + (dx < 0 ? 1 : -1)) % size;
}
export function isQuestion(original, translation = "") {
  return (
    /[?]/.test(original + translation) ||
    /^(mi|mit|milyen|hogy|ker(sz|tek)|szeretnel|hol|mennyibe|merre|mikor|hany|melyik|mennyi|hova|kinek)\b/.test(
      normalise(original),
    ) ||
    /^(what|when|why|how|where|would you|could you|do you|are you|which|can you)\b/.test(
      normalise(translation),
    )
  );
}
export function questionReplies(original, english, source) {
  const hu = normalise(original),
    en = normalise(english);
  const colour = /kedvenc szin/.test(hu) || /favou?rite colou?r/.test(en);
  if (
    source !== 1 &&
    !(
      source === -1 &&
      /kedvenc szin|vagy itt|hogy vagy|ker(sz|tek)|szeretnel|ajanlasz|erdemes|magyarul/.test(
        hu,
      )
    )
  )
    return [];
  if (!colour && !isQuestion(original, english)) return [];
  const rows = colour
    ? [
        ["Blue", "A kék.", "aw KAYK"],
        ["Black", "A fekete.", "aw FEH-keh-teh"],
      ]
    : /what .*drink|mit .*inni/.test(en + " " + hu)
      ? [
          ["Water, please.", "Vizet kérek.", "VEE-zet KAY-rek"],
          ["Tea, please.", "Teát kérek.", "TEH-aht KAY-rek"],
        ]
      : /first time|eloszor/.test(en + " " + hu)
        ? [
            ["Yes, first time!", "Igen, először!", "EE-gen EH-löh-sör"],
            ["I've been here before.", "Már jártam itt.", "MAAR YAAR-tawm eet"],
          ]
        : /how are you|hogy vagy/.test(en + " " + hu)
          ? [
              [
                "I'm well, thanks.",
                "Jól vagyok, köszönöm.",
                "YOHL VAW-dyok KÖ-sö-nöm",
              ],
              [
                "A little tired.",
                "Kicsit fáradt vagyok.",
                "KEE-cheet FAA-rawdt VAW-dyok",
              ],
            ]
          : /would you like|ker(sz|tek)|szeretnel/.test(en + " " + hu)
            ? [
                ["Yes, please.", "Igen, kérek.", "EE-gen KAY-rek"],
                ["No, thank you.", "Nem, köszönöm.", "NEM KÖ-sö-nöm"],
              ]
            : [];
  return rows.map(([meaning, text, hint]) => ({
    meaning,
    text,
    hint,
    language: 1,
  }));
}

// Only untouched automatic suggestions age out. Explicit pins are never evicted.
export function advanceReplies(queue, turns, suggestion) {
  const heard = turns.map((t) => t.text).join(" ");
  const first = queue[0];
  const spoken =
    first &&
    [first, ...(first.options || [])].find(
      (item) =>
        matchesPhrase(item.text, heard) ||
        turns.some((t) => matchesPhrase(item.text, t.text)),
    );
  if (spoken) suggestion = undefined;
  if (
    first?.question &&
    !first.pinned &&
    suggestion?.reaction &&
    (first.age || 0) < 2
  )
    suggestion = undefined;
  const remaining = spoken ? queue.slice(1) : queue;
  const duplicate =
    suggestion &&
    remaining.some((item) => item.question === suggestion.question);
  const next = [];
  for (const item of remaining) {
    if (!item.question || item.pinned) {
      next.push(item);
      continue;
    }
    if (duplicate) {
      next.push(item);
      continue;
    }
    if (suggestion) continue;
    const age = (item.age || 0) + turns.length;
    if (age < 3) next.push({ ...item, age });
  }
  if (suggestion && !duplicate && next.length < 3) next.push(suggestion);
  return next;
}

export function cleanTurn(turn) {
  return turn.filter(({ text, translation }) =>
    [text, translation].every((value) => {
      if (!value?.trim() || /\uFFFD|(\S)\1{8,}/iu.test(value)) return false;
      const words = normalise(value);
      if (!words) return false;
      const tokens = words.split(" ");
      for (let width = 1; width <= 4; width++) {
        let matched = 0;
        for (let i = width; i < tokens.length; i++) {
          matched = tokens[i] === tokens[i - width] ? matched + 1 : 0;
          if (matched >= width * 4) return false;
        }
      }
      return true;
    }),
  );
}

export function conversationReplies(original, translation, language, ui) {
  if (language === ui || language < 0 || language > 3) return [];
  const said = normalise(original);
  const thanks = ["thank you", "koszonom", "gracias", "merci"];
  if (
    [
      thanks[language],
      "thanks",
      "koszonom szepen",
      "koszi",
      "muchas gracias",
      "merci beaucoup",
    ].includes(said)
  ) {
    const responses = [
      ["You're welcome!", "My pleasure."],
      ["Szívesen!", "Örömmel."],
      ["De nada.", "Con mucho gusto."],
      ["De rien.", "Avec plaisir."],
    ];
    return responses[language].map((text, i) => ({
      text,
      language,
      meaning: responses[ui][i],
      hint: language === 1 && ui === 0 ? hungarianGuide(text) : undefined,
    }));
  }
  return ui === 0 ? questionReplies(original, translation, language) : [];
}

// Drop generic filler even if the model supplies it with different punctuation.
const filler = new Set([
  "tell me more",
  "what happened next",
  "meselj meg",
  "es mi tortent utana",
  "cuentame mas",
  "y que paso despues",
  "raconte moi la suite",
  "et apres que s est il passe",
]);
export function relevantOptions(choices) {
  const seen = new Set();
  return choices.filter((item) => {
    const text = normalise(item.text),
      meaning = normalise(item.meaning || "");
    if (
      !text ||
      !meaning ||
      filler.has(text) ||
      filler.has(meaning) ||
      seen.has(text) ||
      seen.has(meaning)
    )
      return false;
    seen.add(text);
    seen.add(meaning);
    return true;
  });
}

// In-memory only. Suppress both the dismissed prompt and recycled fallback answers.
export function dismissalHistory() {
  const prompts = new Map(),
    answers = new Map();
  let turn = 0;
  const key = (item) => item.language + ":" + normalise(item.text);
  const prompt = (item) => item.language + ":" + normalise(item.question);
  function keep(item) {
    if (!item.question || item.pinned) return item;
    if (prompts.has(prompt(item))) return null;
    const options = (item.options || []).filter((o) => !answers.has(key(o)));
    if (options.length < 2) return null;
    return { ...item, ...options[0], options };
  }
  return {
    advance() {
      turn++;
      for (const entries of [prompts, answers]) {
        for (const [key, until] of entries)
          if (turn > until) entries.delete(key);
      }
    },
    clear() {
      prompts.clear();
      answers.clear();
    },
    keep,
    dismiss(queue, all = false) {
      for (const item of all ? queue : queue.slice(0, 1)) {
        if (item.question) prompts.set(prompt(item), turn + 6);
        for (const o of item.options || [item]) answers.set(key(o), turn + 6);
      }
      return all ? [] : queue.slice(1).map(keep).filter(Boolean);
    },
  };
}
