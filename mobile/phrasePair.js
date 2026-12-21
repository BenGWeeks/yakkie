// Auto follows the latest supported conversation language, ignoring personal replies.
export function phrasePair(from, to, fallback, lines, codes) {
  if (from >= 0) return { lang: from, meaning: to };
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.reply) continue;
    const detected = codes.indexOf(line.language);
    if (detected >= 0 && detected !== to)
      return { lang: detected, meaning: to };
  }
  return { lang: fallback, meaning: to };
}
