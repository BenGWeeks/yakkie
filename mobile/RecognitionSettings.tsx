import { useState, useEffect } from "react";
import { Text, View, Pressable, ActivityIndicator } from "react-native";
import {
  Download,
  Smartphone,
  Server,
  ArrowRightLeft,
} from "lucide-react-native";
import type { Palette } from "./appearance";
import { engine, onDevice, saveMode, type Mode } from "./deviceSpeech";

export function RecognitionSettings({
  ui,
  colors: c,
  mode,
  change,
}: {
  ui: number;
  colors: Palette;
  mode: Mode;
  change: (m: Mode) => void;
}) {
  const [installed, ready] = useState(false);
  const [busy, loading] = useState(false);
  const [error, fail] = useState(false);
  useEffect(() => {
    void engine
      .modelPath()
      .then((path: string | null) => ready(!!path))
      .catch(() => fail(true));
  }, []);
  async function download() {
    loading(true);
    fail(false);
    try {
      await engine.downloadModel();
      ready(true);
    } catch {
      fail(true);
    } finally {
      loading(false);
    }
  }
  const buttons = [
    ["gateway", Server, ["Gateway", "Átjáró", "Pasarela", "Passerelle"][ui]],
    ["device", Smartphone, onDevice[ui]],
    ["auto", ArrowRightLeft, ["Auto", "Automatikus", "Auto", "Auto"][ui]],
  ] as const;
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontSize: 18, fontWeight: "700", color: c.ink }}>
        {
          [
            "Live speech recognition",
            "Élő beszédfelismerés",
            "Reconocimiento en directo",
            "Reconnaissance en direct",
          ][ui]
        }
      </Text>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {buttons.map(([value, Icon, title]) => {
          const selected = mode === value;
          const disabled = value !== "gateway" && !installed;
          const color = selected ? c.onAccent : c.ink;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => {
                try {
                  saveMode(value);
                  change(value);
                  fail(false);
                } catch {
                  fail(true);
                }
              }}
              style={{
                flex: 1,
                gap: 4,
                paddingVertical: 10,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                opacity: disabled && !selected ? 0.55 : 1,
                backgroundColor: selected ? c.accent : c.raised,
              }}
            >
              <Icon color={color} size={18} />
              <Text style={{ textAlign: "center", color, fontWeight: "600" }}>
                {title}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }}>
        {
          [
            "Gateway sends live audio to your server. Auto tries it first, then stays on device if unavailable. On device keeps live audio here. Experimental offline translation is into English only, without speaker matching. Custom replies and practice checks still use your server.",
            "Az Átjáró a szerveredre küldi a hangot. Automatikus módban hiba esetén helyi felismerésre vált. Eszközön módban az élő hang helyben marad. A kísérleti offline mód csak angolra fordít, beszélőazonosítás nélkül. Az egyéni válaszok és a gyakorlás szervert használnak.",
            "Pasarela envía audio al servidor. Auto cambia al teléfono si falla. En el dispositivo mantiene el audio aquí. El modo experimental sin conexión solo traduce al inglés, sin distinguir voces. Tus respuestas y la práctica usan el servidor.",
            "Passerelle envoie le son au serveur. Auto passe au téléphone en cas de panne. Sur l’appareil garde le son ici. Traduction expérimentale hors ligne vers l’anglais uniquement, sans identification des voix. Réponses personnelles et exercices utilisent le serveur.",
          ][ui]
        }
      </Text>
      {installed ? (
        <Text style={{ color: c.green }}>
          Whisper Base ·{" "}
          {["Installed", "Telepítve", "Instalado", "Installé"][ui]}
        </Text>
      ) : (
        <Pressable
          disabled={busy}
          accessibilityRole="button"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            minHeight: 46,
          }}
          onPress={() => void download()}
        >
          {busy ? (
            <ActivityIndicator color={c.green} />
          ) : (
            <Download size={18} color={c.green} />
          )}
          <Text style={{ color: c.green, flex: 1 }}>
            {busy
              ? [
                  "Downloading…",
                  "Letöltés…",
                  "Descargando…",
                  "Téléchargement…",
                ][ui]
              : ["Download", "Letöltés", "Descargar", "Télécharger"][ui]}{" "}
            Whisper Base · 60 MB · Hugging Face
          </Text>
        </Pressable>
      )}
      {error && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {
            [
              "Could not save. Check storage and network, then retry.",
              "Sikertelen mentés. Ellenőrizd a tárhelyet és a hálózatot.",
              "Error al guardar. Comprueba el espacio y la red.",
              "Échec de l’enregistrement. Vérifiez le stockage et le réseau.",
            ][ui]
          }
        </Text>
      )}
    </View>
  );
}
