import { knownEnglish, spokenText } from "./recognition";
import { codes } from "./copy";
import { NativeModules } from "react-native";
import { File, Paths } from "expo-file-system";
import type { WhisperContext } from "whisper.rn/index";
import type { Line } from "./clip";

export type Mode = "gateway" | "auto" | "device";
const setting = () => new File(Paths.document, "live-stt.txt");
export function readMode(): Mode {
  try {
    const mode = setting().textSync();
    if (mode === "device" || mode === "auto") return mode;
  } catch {
    /* First run. */
  }
  return "gateway";
}
export function saveMode(mode: Mode) {
  setting().write(mode);
}
export const engine = NativeModules.YakkieGateway;
export const modelError = [
  "Check the offline speech model in Settings.",
  "Ellenőrizd az offline beszédmodellt a Beállításokban.",
  "Comprueba el modelo de voz sin conexión en Ajustes.",
  "Vérifiez le modèle vocal hors ligne dans les réglages.",
];
export const onDevice = [
  "On device",
  "Eszközön",
  "En el dispositivo",
  "Sur l’appareil",
];
export const localConsent = [
  "Ask everyone first. Live speech stays on this phone, including during background listening if enabled.",
  "Előbb kérj engedélyt mindenkitől. Az élő beszéd a telefonon marad, a háttérben is.",
  "Pide permiso a todos. El audio en directo se queda en el teléfono, también en segundo plano.",
  "Demandez l’accord de tous. L’audio en direct reste sur ce téléphone, même en arrière-plan.",
];
export const models = ["Tiny", "Base", "Small"] as const;
export type Model = (typeof models)[number];
const choice = () => new File(Paths.document, "speech-model.txt");
export function readModel(): Model {
  try {
    const key = choice().textSync();
    if (key === "Tiny" || key === "Small") return key;
  } catch {
    /* First run */
  }
  return "Base";
}
export function saveModel(model: Model) {
  choice().write(model);
}
export function localSession() {
  const modelName = readModel();
  let context: WhisperContext | undefined;
  let closed = false;
  let busy = false;
  async function prepare() {
    if (context) return context;
    const path = await engine.modelPath(modelName);
    if (!path || closed) throw Error("Model");
    const { initWhisper } = await import("whisper.rn/index");
    const next = await initWhisper({ filePath: path, useGpu: false });
    if (closed) {
      await next.release();
      throw Error("Stopped");
    }
    context = next;
    return next;
  }
  function close() {
    closed = true;
    if (context && !busy) {
      void context.release().catch(() => {});
      context = undefined;
    }
  }
  async function run(
    uri: string | ArrayBuffer,
    from: string,
    to: string,
    signal: AbortSignal,
  ): Promise<Line[]> {
    busy = true;
    try {
      const model = await prepare();
      async function decode(language: string, translate: boolean) {
        if (closed || signal.aborted) throw Error("Cancelled");
        const options = {
          language,
          translate,
          maxThreads: 3,
          temperature: 0,
          temperatureInc: 0,
        };
        const job =
          typeof uri === "string"
            ? model.transcribe(uri, options)
            : model.transcribeData(uri, options);
        const cancel = () => void job.stop().catch(() => {});
        signal.addEventListener("abort", cancel);
        try {
          const output = await job.promise;
          if (output.isAborted || signal.aborted || closed)
            throw Error("Cancelled");
          return output;
        } finally {
          signal.removeEventListener("abort", cancel);
        }
      }
      const result = await decode(from || "auto", false);
      const text = spokenText(result.result);
      if (!text) return [];
      const language = from || result.language;
      const translation =
        to === "en" && language !== "en"
          ? (knownEnglish(text, codes.indexOf(language)) ??
            spokenText((await decode(language || "auto", true)).result))
          : text;
      return [
        { text, translation: translation || text, language, start: 0, id: -1 },
      ];
    } finally {
      busy = false;
      if (closed) close();
    }
  }
  return { prepare, run, close, modelName };
}
