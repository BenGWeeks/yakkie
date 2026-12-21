import { matchedWords, words } from "./vocabulary.js";
const limit = 256;
export function dayNumber(now = new Date()) {
  return Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
  );
}
// One record per matched dictionary entry per utterance, with no free text.
export function prune(entries, today) {
  if (!Array.isArray(entries)) return [];
  return entries
    .slice(-limit)
    .filter(
      (e) =>
        Array.isArray(e) &&
        e.length === 3 &&
        e.every(Number.isInteger) &&
        e[0] <= today &&
        e[0] > today - 7 &&
        e[1] >= 0 &&
        e[1] < 4 &&
        e[2] >= 0 &&
        e[2] < words.length,
    );
}
export function addMatches(entries, lines, from, to, codes, today) {
  const next = prune(entries, today);
  for (const line of lines) {
    if (line.reply) continue;
    const lang = line.language ? codes.indexOf(line.language) : from;
    for (const id of matchedWords(line.text, line.translation, lang, to))
      next.push([today, lang, id]);
  }
  return next.slice(-limit);
}
export function recentList(entries, lang) {
  const found = new Map();
  for (let i = entries.length - 1; i >= 0; i--) {
    const [day, source, id] = entries[i];
    if (source !== lang) continue;
    const key = words[id][lang];
    const existing = found.get(key);
    if (existing) existing.count++;
    else found.set(key, { id, day, count: 1 });
  }
  return Array.from(found.values());
}
