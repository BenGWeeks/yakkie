import { entry, appendEvent, settingEntry } from "./diagnosticEntry";
import { NativeModules, Platform } from "react-native";
let requestNumber = 0;

export type Line = {
  text: string;
  start: number;
  captureSession?: string;
  captureOrigin?: number;
  id: number;
  clip?: number | string;
  rowKey?: string;
  voiceScope?: string;
  solo?: boolean;
  tip?: { id: number; lang: number; key: string };
  translation?: string;
  reply?: string;
  language?: string;
  options?: { text: string; meaning: string }[];
};
export function url(s: string, path: string) {
  const u = new URL(s.trim());
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    !u.pathname.endsWith(path)
  )
    throw Error("Invalid URL");
  return u.href;
}
export function gatewayUrl(base: string) {
  const trimmed = base.trim().replace(/\/+$/, "");
  return url(trimmed.endsWith("/clip") ? trimmed : trimmed + "/clip", "/clip");
}
async function upload(
  uri: string,
  endpoint: string,
  token: string,
  from: string,
  to: string,
  signal: AbortSignal,
  certificate = "",
  reply = "",
  allowEmpty = false,
  style = "",
): Promise<Line[]> {
  if (
    certificate ||
    (Platform.OS === "android" && NativeModules.YakkieGateway)
  ) {
    if (signal.aborted) throw Error("Cancelled");
    const gateway = NativeModules.YakkieGateway;
    if (!gateway) throw Error("Private certificate needs Android");
    const id = String(++requestNumber);
    const cancel = () => gateway.cancel(id);
    signal.addEventListener("abort", cancel);
    try {
      const result = await gateway.upload(
        id,
        gatewayUrl(endpoint),
        token.trim(),
        certificate,
        uri,
        from || "auto",
        to,
        reply,
        style,
      );
      return checkedLines(JSON.parse(result).lines, allowEmpty);
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  }
  const wav = uri.toLowerCase().endsWith(".wav");
  const body = new FormData();
  body.append("file", {
    uri,
    type: wav ? "audio/wav" : "audio/mp4",
    name: wav ? "clip.wav" : "clip.m4a",
  } as unknown as Blob);
  body.append("from", from || "auto");
  body.append("to", to);
  const response = await fetch(gatewayUrl(endpoint), {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token.trim(),
      ...(reply ? { "X-Yakkie-Reply": reply } : {}),
    },
    body,
    signal,
    credentials: "omit",
    redirect: "error",
  });
  if (!response.ok) throw { code: "HTTP_" + response.status };
  return checkedLines((await response.json()).lines, allowEmpty);
}
function checkedLines(lines: unknown, allowEmpty = false): Line[] {
  if (
    !Array.isArray(lines) ||
    (!allowEmpty && !lines.length) ||
    !lines.every(
      (l) =>
        (l.options === undefined ||
          (Array.isArray(l.options) &&
            l.options.length === 2 &&
            l.options.every(
              (item: { text: string; meaning: string }) =>
                typeof item.text === "string" &&
                typeof item.meaning === "string",
            ))) &&
        typeof l.text === "string" &&
        Number.isFinite(l.start) &&
        Number.isSafeInteger(l.id) &&
        typeof l.translation === "string",
    )
  )
    throw Error("Invalid response");
  return lines;
}

let events: string[] = [];
const listeners = new Set<() => void>();
export function subscribe(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
export function history() {
  return events;
}
export function clearHistory() {
  events = [];
  listeners.forEach((f) => f());
}
function append(message: string | null) {
  if (!message) return;
  events = appendEvent(events, message);
  listeners.forEach((f) => f());
}
export function logSetting(key: string, value: string) {
  append(settingEntry(key, value));
}
function record(probe: boolean, code: unknown, start: number, cert: string) {
  append(entry(probe, code, Date.now() - start, !!cert));
}
export function logLive(
  code:
    | "START"
    | "STOP"
    | "FALLBACK"
    | "BACKGROUND"
    | "CAPTURE_ENDED"
    | "MIC_ERROR"
    | "MIC_STALLED"
    | "SLOW_CLIP"
    | "NO_SPEECH"
    | "NO_TRANSCRIPT"
    | "CONNECTION"
    | "BACKLOG"
    | "UPLOAD_SKIPPED",
) {
  append("LIVE · " + code);
}
function failure(e: unknown) {
  return (e as { code?: unknown })?.code;
}
export async function testConnection(
  base: string,
  token: string,
  cert: string,
) {
  const start = Date.now();
  try {
    if (!base.trim() || !token.trim()) throw { code: "SETUP" };
    let address;
    try {
      address = gatewayUrl(base);
    } catch {
      throw { code: "SETUP" };
    }
    if (Platform.OS === "android" && NativeModules.YakkieGateway) {
      await NativeModules.YakkieGateway.upload(
        String(++requestNumber),
        address,
        token.trim(),
        cert,
        "",
        "",
        "",
        "",
        "",
      );
    } else {
      if (cert) throw { code: "SETUP" };
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), 12000);
      try {
        const r = await fetch(address, {
          method: "POST",
          headers: { Authorization: "Bearer " + token.trim() },
          body: "",
          signal: c.signal,
          credentials: "omit",
          redirect: "error",
        });
        if (r.status !== 413) throw { code: "HTTP_" + r.status };
      } finally {
        clearTimeout(timer);
      }
    }
    record(true, "OK", start, cert);
    return "OK";
  } catch (e) {
    const code = failure(e);
    record(true, code, start, cert);
    return typeof code === "string" ? code : "NETWORK";
  }
}
export async function sendClip(...args: Parameters<typeof upload>) {
  const start = Date.now(),
    cert = args[6] || "";
  try {
    const lines = await upload(...args);
    record(false, lines.length ? "OK" : "NO_AUDIO", start, cert);
    return lines;
  } catch (e) {
    record(false, args[5].aborted ? "CANCELLED" : failure(e), start, cert);
    throw e;
  }
}

async function gatewayText(
  base: string,
  token: string,
  certificate: string,
  text: string,
  from: string,
  to: string,
  signal: AbortSignal,
) {
  if (!base.trim() || !token.trim()) throw { code: "SETUP" };
  const endpoint = gatewayUrl(base).replace(/\/clip$/, "/text");
  const json = JSON.stringify({ text, from, to });
  const gateway = NativeModules.YakkieGateway;
  if (signal.aborted) throw { code: "CANCELLED" };
  let data;
  if (certificate || (Platform.OS === "android" && gateway)) {
    if (!gateway) throw Error("Private certificate needs Android");
    const id = String(++requestNumber);
    const cancel = () => gateway.cancel(id);
    signal.addEventListener("abort", cancel);
    try {
      data = JSON.parse(
        await gateway.upload(
          id,
          endpoint,
          token.trim(),
          certificate,
          json,
          from,
          to,
          "",
          "",
        ),
      );
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  } else {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token.trim(),
        "Content-Type": "application/json",
      },
      body: json,
      signal,
      credentials: "omit",
      redirect: "error",
    });
    if (!response.ok) throw { code: "HTTP_" + response.status };
    data = await response.json();
  }
  const lines = checkedLines(data.lines);
  if (
    lines.length !== 1 ||
    lines[0].reply !== to ||
    !lines[0].translation?.trim()
  )
    throw Error("Invalid translation");
  return lines[0].translation.trim();
}

export function logDevice(result: "OK" | "NO_AUDIO" | "ERROR", ms: number) {
  append("DEVICE · " + result + " · " + Math.max(0, ms) + "ms");
}

export async function translateText(...args: Parameters<typeof gatewayText>) {
  const start = Date.now();
  const log = (code: unknown) =>
    append(
      entry(false, code, Date.now() - start, !!args[2]).replace(
        /^CLIP/,
        "TEXT",
      ),
    );
  try {
    const text = await gatewayText(...args);
    log("OK");
    return text;
  } catch (error) {
    const code = args[6].aborted ? "CANCELLED" : failure(error);
    log(code);
    throw error;
  }
}

export function logVoice(code: string, ms: number, pinned: boolean) {
  append(entry(false, code, ms, pinned).replace(/^CLIP/, "VOICE"));
}
