import { useEffect, useRef, useState } from "react";
import { AppState, View, Pressable, Text } from "react-native";
import {
  CloudOff,
  X,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react-native";
import type { Palette } from "./appearance";
import { serviceWarning } from "./serviceStatus";
import { testConnection } from "./clip";

export default function Warning({
  ui,
  colors: c,
  dark,
  message,
  settings,
  retry,
  close,
  base,
  token,
  certificate,
}: {
  ui: number;
  colors: Palette;
  dark: boolean;
  message: string;
  settings: () => void;
  retry: () => void;
  close: () => void;
  base: string;
  token: string;
  certificate: string;
}) {
  const transient = ["TIMEOUT", "CONNECT"].some(
    (code) => serviceWarning(code, ui) === message,
  );
  const auth = ["SETUP", "TLS", "HTTP_401"].some(
    (code) => serviceWarning(code, ui) === message,
  );
  const [checking, check] = useState(false);
  const [online, setOnline] = useState(false);
  const done = useRef(close);
  useEffect(() => {
    done.current = close;
  }, [close]);
  useEffect(() => {
    if (!transient || !base || !token) return;
    let alive = true,
      attempt = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function probe() {
      if (!alive || AppState.currentState !== "active") return;
      check(true);
      const result = await testConnection(base, token, certificate);
      if (!alive) return;
      check(false);
      if (result === "OK") {
        setOnline(true);
        timer = setTimeout(() => done.current(), 2000);
      } else if (
        ++attempt < 3 &&
        ["TIMEOUT", "CONNECT", "IO", "DNS", "NETWORK"].includes(result)
      )
        timer = setTimeout(probe, 5000 * attempt);
    }
    timer = setTimeout(probe, 4000);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [transient, base, token, certificate]);
  const ink = online ? c.green : auth ? c.danger : dark ? "#ffc268" : "#874100";
  const Icon = online ? CheckCircle2 : auth ? ShieldAlert : CloudOff;
  const title = online
    ? [
        "Gateway connected",
        "Átjáró csatlakoztatva",
        "Conexión restablecida",
        "Passerelle connectée",
      ]
    : checking
      ? [
          "Checking connection…",
          "Kapcsolat ellenőrzése…",
          "Comprobando conexión…",
          "Vérification…",
        ]
      : transient
        ? [
            "Gateway unreachable",
            "Az átjáró nem érhető el",
            "Servidor inaccesible",
            "Passerelle inaccessible",
          ]
        : auth
          ? [
              "Check your connection",
              "Ellenőrizd a kapcsolatot",
              "Revisa la conexión",
              "Vérifiez la connexion",
            ]
          : [
              "Listening paused",
              "Figyelés szünetel",
              "Escucha en pausa",
              "Écoute en pause",
            ];
  return (
    <View
      style={{
        backgroundColor:
          online || auth ? c.surface : dark ? "#211e1d" : "#fff5e3",
        borderColor: ink,
        borderWidth: 1,
        borderRadius: 18,
        marginHorizontal: 14,
        marginTop: 8,
        paddingLeft: 13,
        paddingRight: 4,
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 9,
      }}
    >
      <Icon color={ink} size={21} style={{ marginTop: 6 }} />
      <View style={{ flex: 1, gap: 4, paddingTop: 4 }}>
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: c.ink, fontSize: 17, fontWeight: "700" }}
        >
          {title[ui]}
        </Text>
        {!online && (
          <Text style={{ color: c.muted }}>
            {transient
              ? [
                  "Check your VPN or gateway.",
                  "Ellenőrizd a VPN-t vagy az átjárót.",
                  "Comprueba la VPN o el servidor.",
                  "Vérifiez le VPN ou la passerelle.",
                ][ui]
              : message}
          </Text>
        )}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          {!auth && (
            <Pressable
              accessibilityRole="button"
              onPress={retry}
              style={{
                backgroundColor: online ? c.accent : "#ffbf5e",
                borderRadius: 12,
                minHeight: 44,
                paddingHorizontal: 14,
                gap: 6,
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <RefreshCw size={16} color={c.onAccent} />
              <Text style={{ color: c.onAccent, fontWeight: "700" }}>
                {["Retry", "Újra", "Reintentar", "Réessayer"][ui]}
              </Text>
            </Pressable>
          )}
          {!online && (
            <Pressable
              accessibilityRole="button"
              onPress={settings}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text style={{ color: c.ink, fontWeight: "700" }}>
                {["Settings", "Beállítások", "Ajustes", "Réglages"][ui]}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          [
            "Dismiss warning",
            "Bezárás",
            "Cerrar aviso",
            "Fermer l’avertissement",
          ][ui]
        }
        onPress={close}
        style={{
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <X color={c.muted} size={19} />
      </Pressable>
    </View>
  );
}
