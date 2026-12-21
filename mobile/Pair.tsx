import { useEffect, useRef, useState } from "react";
import {
  Text,
  TextInput,
  Pressable,
  NativeModules,
  Platform,
  ActivityIndicator,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { ScanLine, Link2 } from "lucide-react-native";
import { pairLink } from "./setupLink";
import type { Palette } from "./appearance";
import { testConnection } from "./clip";

type Invite = NonNullable<ReturnType<typeof pairLink>>;
const copy = [
  [
    "Scan QR code",
    "Paste link",
    "Scan the QR code in your gateway portal.",
    "Connect",
    "Cancel",
    "Check the link, camera permission or VPN. For an expired code, generate a new one.",
    "Trust this gateway with your audio?",
    "Private certificate supplied",
  ],
  [
    "QR-kód beolvasása",
    "Link beillesztése",
    "Olvasd be a QR-kódot az átjáró felületén.",
    "Kapcsolódás",
    "Mégse",
    "Ellenőrizd a linket, a kameraengedélyt és a VPN-t. Lejárt kód esetén kérj újat.",
    "Megbízhatónak tartod ezt az átjárót a hang továbbításához?",
    "Saját tanúsítvány",
  ],
  [
    "Escanear QR",
    "Pegar enlace",
    "Escanea el código QR del portal de tu servidor.",
    "Conectar",
    "Cancelar",
    "Comprueba el enlace, el permiso de cámara y la VPN. Si el código ha caducado, genera otro.",
    "¿Confías en este servidor para procesar tu audio?",
    "Certificado privado incluido",
  ],
  [
    "Scanner le QR code",
    "Coller le lien",
    "Scannez le code QR du portail de votre passerelle.",
    "Connecter",
    "Annuler",
    "Vérifiez le lien, la caméra et le VPN. Si le code a expiré, générez-en un autre.",
    "Confier votre audio à cette passerelle ?",
    "Certificat privé fourni",
  ],
];

let pairSequence = 0;
async function redeem({ gateway, code, cert }: Invite, signal: AbortSignal) {
  const url = gateway + "/pair";
  let token;
  if (Platform.OS === "android" && NativeModules.YakkieGateway) {
    const id = "pair-" + ++pairSequence;
    const cancel = () => NativeModules.YakkieGateway.cancel(id);
    if (signal.aborted) throw Error();
    signal.addEventListener("abort", cancel);
    try {
      const reply = await NativeModules.YakkieGateway.upload(
        id,
        url,
        code,
        cert,
        "",
        "",
        "",
        "",
        "",
      );
      token = JSON.parse(reply).token;
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  } else {
    if (cert) throw Error();
    const result = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + code },
      redirect: "error",
      credentials: "omit",
      signal,
    });
    if (!result.ok) throw Error();
    token = (await result.json()).token;
  }
  if (
    typeof token !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(token) ||
    signal.aborted ||
    (await testConnection(gateway, token, cert)) !== "OK"
  )
    throw Error();
  return { base: gateway, certificate: cert, token };
}

export function Pair({
  ui,
  colors: c,
  invite,
  choose,
  save,
}: {
  ui: number;
  colors: Palette;
  invite: Invite | null;
  choose: (x: Invite | null) => void;
  save: (x: { base: string; certificate: string; token: string }) => void;
}) {
  const t = copy[ui];
  const [permission, request] = useCameraPermissions();
  const [mode, setMode] = useState("");
  const [failed, fail] = useState(false);
  const [busy, wait] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), [invite]);
  function read(data: string) {
    const link = pairLink(data.trim());
    setMode("");
    fail(!link);
    choose(link);
  }
  async function connect(link: Invite) {
    const task = new AbortController();
    controller.current = task;
    wait(true);
    fail(false);
    const timer = setTimeout(() => task.abort(), 25000);
    try {
      const config = await redeem(link, task.signal);
      if (!task.signal.aborted) {
        save(config);
        choose(null);
      } else fail(true);
    } catch {
      fail(true);
    } finally {
      clearTimeout(timer);
      wait(false);
      controller.current = null;
    }
  }
  function action(
    title: string,
    press: () => void,
    Icon?: typeof Link2,
    primary = false,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={press}
        style={{
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "center",
          gap: 7,
          minHeight: 48,
          borderRadius: 14,
          padding: 10,
          backgroundColor: primary ? c.accent : c.raised,
        }}
      >
        {Icon && <Icon size={19} color={primary ? c.onAccent : c.ink} />}
        <Text
          style={{
            fontWeight: "600",
            color: primary ? c.onAccent : c.ink,
            flexShrink: 1,
          }}
        >
          {title}
        </Text>
      </Pressable>
    );
  }
  return (
    <>
      {invite ? (
        <>
          <Text style={{ color: c.ink, fontWeight: "600" }}>{t[6]}</Text>
          <Text selectable style={{ color: c.green }}>
            {invite.gateway}
          </Text>
          {!!invite.cert && <Text style={{ color: c.muted }}>{t[7]}</Text>}
          {busy ? (
            <ActivityIndicator color={c.green} />
          ) : (
            action(t[3], () => void connect(invite), Link2, true)
          )}
        </>
      ) : mode === "scan" ? (
        <>
          <Text style={{ color: c.muted }}>{t[2]}</Text>
          <CameraView
            style={{ height: 235 }}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={({ data }) => read(data)}
            onMountError={() => {
              fail(true);
              setMode("");
            }}
          />
        </>
      ) : mode === "paste" ? (
        <TextInput
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          placeholderTextColor={c.muted}
          placeholder="yakkie://setup?…"
          accessibilityLabel={t[1]}
          style={{
            color: c.ink,
            backgroundColor: c.bg,
            borderRadius: 12,
            padding: 14,
          }}
          onChangeText={(v) => {
            if (v.length > 20) read(v);
          }}
        />
      ) : (
        <>
          {action(
            t[0],
            async () => {
              try {
                if (permission?.granted || (await request()).granted) {
                  fail(false);
                  setMode("scan");
                } else fail(true);
              } catch {
                fail(true);
              }
            },
            ScanLine,
            true,
          )}
          {action(
            t[1],
            () => {
              fail(false);
              setMode("paste");
            },
            Link2,
          )}
        </>
      )}
      {failed && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {t[5]}
        </Text>
      )}
      {!!(invite || mode) &&
        !busy &&
        action(t[4], () => {
          choose(null);
          fail(false);
          setMode("");
        })}
    </>
  );
}
