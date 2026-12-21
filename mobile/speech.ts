import * as ExpoSpeech from "expo-speech";
import { NativeModules, Platform, ToastAndroid } from "react-native";
import { languageNames } from "./copy";

const android = Platform.OS === "android";
const local = NativeModules.YakkieHeadphones;
const locales = ["en-GB", "hu-HU", "es-ES", "fr-FR"];

export async function stop() {
  if (android) {
    local?.stopAll();
    return;
  }
  await ExpoSpeech.stop();
}

// Android's Expo implementation uses Locale.Builder.setLanguage, which
// rejects region tags. Use the installed voice selected by our native player.
export function speak(
  text: string,
  language: number,
  slow: boolean,
  ui: number,
  finish?: () => void,
  fail?: () => void,
) {
  if (!android) {
    ExpoSpeech.speak(text, {
      language: locales[language],
      rate: slow ? 0.63 : 0.86,
      onDone: finish,
      onStopped: finish,
      onError: () => {
        finish?.();
        fail?.();
      },
    });
    return;
  }
  void local.playLocal(text.normalize("NFC"), language, slow).then(
    () => finish?.(),
    (error: { code?: string }) => {
      finish?.();
      if (error.code === "NO_VOICE") {
        const name = languageNames[ui][language];
        ToastAndroid.show(
          [
            "Install an offline " +
              name +
              " voice in Android text-to-speech settings.",
            "Telepíts offline hangot az Android beszédszintézis beállításaiban (" +
              name +
              ").",
            "Instala una voz sin conexión en Android (" + name + ").",
            "Installez une voix hors ligne dans Android (" + name + ").",
          ][ui],
          ToastAndroid.LONG,
        );
      } else fail?.();
    },
  );
}
