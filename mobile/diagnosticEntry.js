// Only fixed result codes and numeric timing are ever included in reports.
const codes = new Set([
  "TLS",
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
