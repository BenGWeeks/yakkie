import { serviceWarning } from "./serviceStatus.js";

export function voiceError(error, aborted = false) {
  if (aborted) return "TIMEOUT";
  const code = error?.code;
  if (
    typeof code === "string" &&
    (/^HTTP_[1-5][0-9]{2}$/.test(code) ||
      [
        "SETUP",
        "TIMEOUT",
        "CONNECT",
        "NETWORK",
        "TLS",
        "DNS",
        "IO",
        "NO_AUDIO",
        "MIC_ERROR",
        "CERT_EXPIRED",
      ].includes(code))
  )
    return code;
  return "VOICE_ERROR";
}
export function voiceTranslation(lines) {
  const text = lines
    .map((l) => l.translation?.trim())
    .filter(Boolean)
    .join(" ");
  if (!text)
    throw Object.assign(new Error("No translated speech"), {
      code: "NO_AUDIO",
    });
  return text;
}
export function voiceMessage(code, ui) {
  if (code === "NO_AUDIO")
    return [
      "No clear speech detected. Try speaking closer to the microphone.",
      "Nem hallatszott tisztán a beszéd. Beszélj közelebb a mikrofonhoz.",
      "No se oyó bien. Habla más cerca del micrófono.",
      "Parole indistincte. Rapprochez-vous du micro.",
    ][ui];
  if (code === "MIC_ERROR")
    return [
      "Couldn’t record your voice. Check microphone access.",
      "Nem sikerült a felvétel. Ellenőrizd a mikrofonengedélyt.",
      "No se pudo grabar. Revisa el acceso al micrófono.",
      "Échec de l’enregistrement. Vérifiez l’accès au micro.",
    ][ui];
  if (code === "VOICE_ERROR")
    return [
      "Couldn’t translate your voice reply.",
      "Nem sikerült lefordítani a hangüzenetet.",
      "No se pudo traducir tu mensaje de voz.",
      "Impossible de traduire votre message vocal.",
    ][ui];
  return serviceWarning(code, ui);
}
