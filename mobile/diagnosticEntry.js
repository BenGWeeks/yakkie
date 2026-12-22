// Only fixed result codes and numeric timing are ever included in reports.
const codes = new Set([
  "TLS",
  "CERT_EXPIRED",
  "VOICE_ERROR",
  "MIC_ERROR",
  "DNS",
  "TIMEOUT",
  "CONNECT",
  "IO",
  "SETUP",
  "CANCELLED",
  "NO_AUDIO",
  "OK",
  "NETWORK",
]);
export function entry(probe, code, ms, pinned) {
  const safe =
    typeof code === "string" &&
    (codes.has(code) || /^HTTP_[1-5][0-9]{2}$/.test(code))
      ? code
      : "NETWORK";
  return [
    probe ? "TEST" : "CLIP",
    pinned ? "custom TLS" : "system TLS",
    safe,
    Number.isFinite(ms) ? Math.max(0, Math.round(ms)) + "ms" : "-",
  ].join(" · ");
}

const choices = new Map([
  ["recognition", ["gateway", "device", "auto"]],
  ["model", ["Tiny", "Base", "Small"]],
  ["interface", ["en", "hu", "fr", "es"]],
  ["from", ["auto", "en", "hu", "fr", "es"]],
  ["to", ["en", "hu", "fr", "es"]],
  ["background", ["on", "off"]],
  ["learning", ["on", "off"]],
  ["theme", ["dark", "light"]],
  ["connection", ["saved", "cleared", "error"]],
]);
export function settingEntry(key, value) {
  return choices.get(key)?.includes(value)
    ? "SETTINGS · " + key + " · " + value
    : null;
}

// Keep settings visible during long conversations without retaining raw input.
export function appendEvent(previous, message, now = Date.now()) {
  if (!message) return previous;
  const remaining = { settings: 12, activity: 24 };
  return [new Date(now).toISOString() + " " + message, ...previous].filter(
    (line) => {
      const kind = line.slice(25).startsWith("SETTINGS · ")
        ? "settings"
        : "activity";
      return remaining[kind]-- > 0;
    },
  );
}
