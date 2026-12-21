export function align(words, turns) {
  if (!Array.isArray(words) || !Array.isArray(turns) || !words.length)
    throw Error("Invalid transcript");
  const valid = (t) =>
    Number.isFinite(t.start) && Number.isFinite(t.end) && t.end > t.start;
  if (
    !turns.every(
      (t) => valid(t) && Number.isSafeInteger(t.speaker) && t.speaker >= 0,
    )
  )
    throw Error("Invalid speaker");
  return words.map((w) => {
    if (!valid(w) || typeof w.text !== "string") throw Error("Invalid text");
    const ids = new Set(
      turns
        .filter((t) => Math.min(t.end, w.end) > Math.max(t.start, w.start))
        .map((t) => t.speaker),
    );
    return {
      text: w.text.trim(),
      start: w.start,
      id: ids.size === 1 ? [...ids][0] : -1,
    };
  });
}
export function hud(name, caption, reply, side) {
  return {
    name,
    caption,
    reply,
    side: ["left", "right"].includes(side) ? side : "center",
  };
}

// Diarization IDs only identify voices within one gateway response.

export function clipSpeakers(lines, clip) {
  const scope = lines[0]?.voiceScope;
  if (
    clip !== undefined &&
    typeof scope === "string" &&
    /^[a-f0-9]{32}$/.test(scope) &&
    lines.every(
      (line) =>
        line.voiceScope === scope &&
        Number.isSafeInteger(line.id) &&
        line.id >= -1,
    )
  )
    return lines.map((line) => ({ ...line, clip: scope, solo: false }));
  const slots = new Map();
  for (const line of lines) {
    if (Number.isSafeInteger(line.id) && line.id >= 0 && !slots.has(line.id))
      slots.set(line.id, slots.size);
  }
  const solo = clip !== undefined && slots.size === 1;
  return lines.map((line) => ({
    ...line,
    clip,
    solo,
    id: slots.get(line.id) ?? -1,
  }));
}

export function speakerKey(line) {
  const { id, clip } = line;
  return clip === undefined ? String(id) : clip + ":" + id;
}

export function freeSpeaker(ids) {
  const taken = new Set(ids);
  let i = 0;
  while (taken.has(i)) i++;
  return i;
}
