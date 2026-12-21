import { useEffect, useRef, useState } from "react";
import { NativeModules, Pressable, Text } from "react-native";
import { KeyRound } from "lucide-react-native";
import { loginEvent, signerKey } from "./nostr";
import { gatewayUrl, testConnection } from "./clip";
import type { Palette } from "./appearance";

export function SignIn({
  ui,
  base,
  certificate,
  colors: c,
  onSuccess,
}: {
  ui: number;
  base: string;
  certificate: string;
  colors: Palette;
  onSuccess: (token: string) => void;
}) {
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  const current = useRef({ revision: 0 });
  useEffect(() => {
    const state = current.current;
    state.revision++;
    fail(false);
    wait(false);
    return () => {
      state.revision++;
    };
  }, [base, certificate]);
  if (!NativeModules.YakkieSigner || !base.trim()) return null;
  async function connect() {
    const rev = ++current.current.revision;
    fail(false);
    wait(true);
    try {
      const origin = base.trim().replace(/\/$/, "");
      if (!/^https:\/\/[a-zA-Z0-9.:-]+$/.test(origin)) throw Error();
      gatewayUrl(origin);
      const url = origin + "/session";
      const signer = NativeModules.YakkieSigner;
      const pubkey = signerKey(await signer.publicKey());
      if (current.current.revision !== rev) return;
      const signed = await signer.sign(
        JSON.stringify(loginEvent(pubkey, url)),
        pubkey,
      );
      if (current.current.revision !== rev) return;
      const reply = await NativeModules.YakkieGateway.upload(
        "sign-in",
        url,
        signed,
        certificate,
        "",
        "",
        "",
        "",
        "",
      );
      const { token, owner } = JSON.parse(reply);
      if (
        owner !== pubkey ||
        typeof token !== "string" ||
        !/^[a-zA-Z0-9_-]{43}$/.test(token) ||
        (await testConnection(origin, token, certificate)) !== "OK"
      )
        throw Error();
      if (current.current.revision === rev) onSuccess(token);
    } catch {
      if (rev === current.current.revision) fail(true);
    } finally {
      if (rev === current.current.revision) wait(false);
    }
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void connect()}
        style={{
          minHeight: 48,
          backgroundColor: c.raised,
          borderRadius: 12,
          flexDirection: "row",
          justifyContent: "center",
          gap: 8,
          alignItems: "center",
          padding: 8,
        }}
      >
        <KeyRound size={18} color={c.green} />
        <Text style={{ color: c.ink, fontWeight: "600", flexShrink: 1 }}>
          {busy
            ? "…"
            : [
                "Connect with Amber",
                "Kapcsolódás Amberrel",
                "Conectar con Amber",
                "Connexion avec Amber",
              ][ui]}
        </Text>
      </Pressable>
      {failed && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {
            [
              "Couldn’t sign in. Check Amber and ask the gateway owner to allow your public key.",
              "Sikertelen belépés. Ellenőrizd az Ambert és a nyilvános kulcs engedélyét.",
              "No se pudo iniciar sesión. Comprueba Amber y el permiso de tu clave pública.",
              "Connexion impossible. Vérifiez Amber et l’autorisation de votre clé publique.",
            ][ui]
          }
        </Text>
      )}
    </>
  );
}
