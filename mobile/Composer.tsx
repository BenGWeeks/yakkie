import { localReply } from "./recognition";
import { serviceWarning } from "./serviceStatus";
import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { X, Send } from "lucide-react-native";
import { translateText } from "./clip";
import { codes } from "./copy";
import type { Palette } from "./appearance";
export const typeLabel = [
  "Type a reply",
  "Válasz írása",
  "Escribe una respuesta",
  "Écrire une réponse",
];
export function Composer({
  ui,
  destination,
  colors: c,
  base,
  certificate,
  token,
  done,
  close,
}: {
  ui: number;
  destination: number;
  colors: Palette;
  base: string;
  certificate: string;
  token: string;
  done: (text: string, meaning: string) => void;
  close: () => void;
}) {
  const [draft, edit] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, fail] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => pending.current?.abort(),
    [base, certificate, token, ui, destination],
  );
  async function submit() {
    if (pending.current || !draft.trim()) return;
    const match = localReply(draft, ui, destination);
    if (match) {
      done(match, draft.trim());
      return;
    }
    const request = new AbortController();
    pending.current = request;
    setBusy(true);
    fail("");
    const timer = setTimeout(() => request.abort(), 30000);
    try {
      const result = await translateText(
        base,
        token,
        certificate,
        draft.trim(),
        codes[ui],
        codes[destination],
        request.signal,
      );
      if (!request.signal.aborted) done(result, draft.trim());
      else fail("TIMEOUT");
    } catch (error) {
      const code = (error as { code?: string })?.code;
      fail(request.signal.aborted ? "TIMEOUT" : code || "NETWORK");
    } finally {
      clearTimeout(timer);
      pending.current = null;
      setBusy(false);
    }
  }
  const send = ["Translate", "Fordítás", "Traducir", "Traduire"][ui];
  return (
    <View
      style={{
        gap: 6,
        padding: 12,
        borderTopColor: c.green,
        borderTopWidth: 2,
        backgroundColor: c.surface,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ color: c.green, fontWeight: "700" }}>
          {codes[ui].toUpperCase()} / {codes[destination].toUpperCase()}
        </Text>
        <TextInput
          autoFocus
          multiline
          maxLength={500}
          autoCorrect={false}
          autoComplete="off"
          editable={!busy}
          placeholder={typeLabel[ui]}
          accessibilityLabel={typeLabel[ui]}
          placeholderTextColor={c.muted}
          value={draft}
          onChangeText={(v) => {
            edit(v);
            fail("");
          }}
          style={{
            flex: 1,
            minHeight: 46,
            maxHeight: 90,
            backgroundColor: c.bg,
            borderRadius: 12,
            padding: 10,
            fontSize: 16,
            color: c.ink,
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={send}
          disabled={busy || !draft.trim()}
          onPress={submit}
          style={{
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 14,
            backgroundColor: c.accent,
            opacity: draft.trim() ? 1 : 0.45,
          }}
        >
          {busy ? (
            <ActivityIndicator color={c.onAccent} />
          ) : (
            <Send size={20} color={c.onAccent} />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={["Cancel", "Mégse", "Cancelar", "Annuler"][ui]}
          onPress={() => {
            pending.current?.abort();
            close();
          }}
          style={{ padding: 11 }}
        >
          <X size={22} color={c.ink} />
        </Pressable>
      </View>
      {failed && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {failed === "HTTP_404" || failed === "HTTP_405"
            ? [
                "Couldn’t translate. Check that your gateway supports typed replies.",
                "A fordítás sikertelen. Ellenőrizd, hogy az átjáró támogatja-e az írott válaszokat.",
                "Error al traducir. Comprueba que tu servidor admita texto.",
                "Échec de la traduction. Vérifiez que la passerelle accepte le texte.",
              ][ui]
            : serviceWarning(failed, ui)}
        </Text>
      )}
    </View>
  );
}
