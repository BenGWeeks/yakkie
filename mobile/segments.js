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
export const speakerLimit = 10;

export function clipSpeakers(lines, clip) {
  const slots = new Map();
  for (const line of lines) {
    if (
      Number.isSafeInteger(line.id) &&
      line.id >= 0 &&
      slots.size < speakerLimit &&
      !slots.has(line.id)
    )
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
  for (let i = 0; i < speakerLimit; i++) if (!ids.includes(i)) return i;
  return -1;
}
