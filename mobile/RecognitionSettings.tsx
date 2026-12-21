import { logSetting } from "./clip";
import { useState, useEffect } from "react";
import { Text, View, Pressable, ActivityIndicator } from "react-native";
import {
  Download,
  Smartphone,
  Server,
  ArrowRightLeft,
} from "lucide-react-native";
import type { Palette } from "./appearance";
import {
  engine,
  models,
  readModel,
  saveModel,
  type Model,
  onDevice,
  saveMode,
  type Mode,
} from "./deviceSpeech";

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
  const [selectedModel, selectModel] = useState(readModel);
  const [available, setAvailable] = useState<Model[]>([]);
  const installed = available.includes(selectedModel);
  const [pending, setPending] = useState<Model | null>(null);
  const [error, fail] = useState(false);
  useEffect(() => {
    for (const key of models)
      void engine
        .modelPath(key)
        .then((path: string | null) => {
          if (path)
            setAvailable((list) =>
              list.includes(key) ? list : [...list, key],
            );
        })
        .catch(() => fail(true));
  }, []);
  async function choose(key: Model) {
    if (pending) return;
    fail(false);
    try {
      if (!available.includes(key)) {
        setPending(key);
        await engine.downloadModel(key);
        setAvailable((list) => [...list, key]);
      }
      saveModel(key);
      if (!available.includes(key) || key !== selectedModel)
        logSetting("model", key);
      selectModel(key);
    } catch {
      fail(true);
    } finally {
      setPending(null);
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
      <Text style={{ color: c.muted }}>
        {
          [
            "Choose a model for your next session. Downloads from Hugging Face.",
            "Válassz modellt a következő alkalomra. Letöltés a Hugging Face oldaláról.",
            "Elige un modelo para la próxima sesión. Descargas de Hugging Face.",
            "Choisissez un modèle pour la prochaine session. Téléchargements depuis Hugging Face.",
          ][ui]
        }
      </Text>
      {models.map((key) => {
        const local = available.includes(key);
        const active = local && selectedModel === key;
        const label = active
          ? ["Selected", "Kiválasztva", "Seleccionado", "Sélectionné"]
          : local
            ? ["Select", "Kiválasztás", "Elegir", "Choisir"]
            : ["Download", "Letöltés", "Descargar", "Télécharger"];
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled: !!pending }}
            disabled={!!pending}
            onPress={() => void choose(key)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              minHeight: 46,
            }}
          >
            <Text style={{ color: c.ink, flex: 1 }}>
              Whisper {key} · {{ Tiny: 32, Base: 60, Small: 190 }[key]} MB
            </Text>
            {pending === key ? (
              <ActivityIndicator color={c.green} />
            ) : (
              <>
                {!local && <Download size={18} color={c.green} />}
                <Text style={{ color: c.green }}>{label[ui]}</Text>
              </>
            )}
          </Pressable>
        );
      })}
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
