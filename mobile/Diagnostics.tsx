import { stats, summary } from "./speechStats";
import { Fold } from "./ServiceChoice";
import { serviceWarning } from "./serviceStatus";
import { useState, useSyncExternalStore } from "react";
import { Text, Pressable, Share, View, Platform } from "react-native";
import { Activity, Share2, Trash2 } from "lucide-react-native";
import type { Palette } from "./appearance";
import { testConnection, history, subscribe, clearHistory } from "./clip";
const labels = [
  [
    "Test connection",
    "Share diagnostics",
    "Clear logs",
    "Testing…",
    "Gateway and token verified",
    "Check setup or VPN",
    "No audio is sent during this test.",
  ],
  [
    "Kapcsolat tesztelése",
    "Diagnosztika megosztása",
    "Napló törlése",
    "Tesztelés…",
    "Átjáró és token ellenőrizve",
    "Ellenőrizd a beállításokat vagy a VPN-t",
    "A teszt nem küld hangot.",
  ],
  [
    "Probar conexión",
    "Compartir diagnóstico",
    "Borrar registros",
    "Probando…",
    "Pasarela y token verificados",
    "Comprueba los ajustes o la VPN",
    "Esta prueba no envía audio.",
  ],
  [
    "Tester la connexion",
    "Partager le diagnostic",
    "Effacer le journal",
    "Test…",
    "Passerelle et jeton vérifiés",
    "Vérifiez les réglages ou le VPN",
    "Aucun son envoyé pendant ce test.",
  ],
];
export function Diagnostics({
  ui,
  onCheck,
  colors: c,
  base,
  token,
  certificate,
}: {
  ui: number;
  onCheck?: (code: string) => void;
  colors: Palette;
  base: string;
  token: string;
  certificate: string;
}) {
  const l = labels[ui];
  const logs = useSyncExternalStore(subscribe, history);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const metrics = useSyncExternalStore(stats.subscribe, stats.snapshot);
  const [all, expand] = useState(false);
  const header = [
    "Yakkie 0.2.40",
    Platform.OS + " " + Platform.Version,
    ...Object.entries(metrics).map(([key, row]) => summary(key, row, ui)),
  ];
  const report = [...header, ...logs].join("\n");
  async function run() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await testConnection(base, token, certificate);
      setStatus(result);
      onCheck?.(result);
    } finally {
      setBusy(false);
    }
  }
  function action(Icon: typeof Activity, label: string, press: () => void) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={press}
        style={{
          minHeight: 44,
          flexDirection: "row",
          gap: 8,
          alignItems: "center",
        }}
      >
        <Icon size={18} color={c.green} />
        <Text style={{ color: c.green, fontWeight: "600", flexShrink: 1 }}>
          {label}
        </Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 4 }}>
      {action(Activity, l[busy ? 3 : 0], run)}
      <Text style={{ color: c.muted }}>{l[6]}</Text>
      {!!status && !busy && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: status === "OK" ? c.green : c.danger }}
        >
          {status === "OK" ? l[4] : serviceWarning(status, ui)}
        </Text>
      )}
      {(!!logs.length || Object.keys(metrics).length > 0) && (
        <Fold section="logs" colors={c} ui={ui}>
          <Text selectable style={{ color: c.ink, fontSize: 13 }}>
            {all ? report : [...header, ...logs.slice(0, 8)].join("\n")}
          </Text>
          {logs.length > 8 &&
            action(
              Activity,
              all
                ? ["Show less", "Kevesebb", "Mostrar menos", "Voir moins"][ui]
                : [
                    "Show all events",
                    "Összes esemény",
                    "Ver todos los eventos",
                    "Voir tous les événements",
                  ][ui] +
                    " (" +
                    logs.length +
                    ")",
              () => expand(!all),
            )}
          {action(Share2, l[1], () => {
            void Share.share({ message: report }).catch(() => {});
          })}
          {action(Trash2, l[2], () => {
            expand(false);
            stats.clear();
            clearHistory();
            setStatus("");
          })}
        </Fold>
      )}
    </View>
  );
}
