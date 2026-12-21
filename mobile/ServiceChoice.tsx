import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import {
  Cloud,
  Server,
  Zap,
  ChevronDown,
  Languages,
} from "lucide-react-native";
import type { Palette } from "./appearance";

const labels = [
  [
    "Self-hosted",
    "Coming soon",
    "Preview",
    "Lightning payments",
    "Cloud translation will use Yakkie’s servers. Your private connection stays selected. Audio is never sent to Cloud automatically.",
  ],
  [
    "Saját szerver",
    "Hamarosan",
    "Előnézet",
    "Lightning-fizetés",
    "A felhőalapú fordítás a Yakkie szervereit használja majd. A saját kapcsolatod marad kiválasztva. A hang sosem kerül automatikusan a felhőbe.",
  ],
  [
    "Servidor propio",
    "Próximamente",
    "Vista previa",
    "Pagos con Lightning",
    "La traducción en la nube usará los servidores de Yakkie. Tu conexión privada sigue seleccionada. El audio nunca se enviará automáticamente a la nube.",
  ],
  [
    "Auto-hébergement",
    "Bientôt",
    "Aperçu",
    "Paiements Lightning",
    "La traduction en ligne utilisera les serveurs de Yakkie. Votre connexion privée reste sélectionnée. Aucun son ne sera envoyé automatiquement dans le cloud.",
  ],
];

type Props = { ui: number; colors: Palette; children: ReactNode };
export function ServiceChoice({ ui, colors: c, children }: Props) {
  const [preview, show] = useState(false);
  const [own, soon, details, payment, info] = labels[ui];
  return (
    <>
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          padding: 4,
          gap: 4,
          borderRadius: 16,
          backgroundColor: c.bg,
        }}
      >
        {[own, "Cloud"].map((title, i) => {
          const active = preview === (i === 1);
          const Icon = i ? Cloud : Server;
          const color = active ? c.onAccent : c.ink;
          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              key={title}
              onPress={() => show(i === 1)}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                minHeight: 54,
                padding: 5,
                borderRadius: 13,
                backgroundColor: active ? c.accent : c.bg,
              }}
            >
              <View
                style={{ flexDirection: "row", gap: 6, alignItems: "center" }}
              >
                <Icon size={18} color={color} />
                <Text style={{ color, fontWeight: "700", flexShrink: 1 }}>
                  {title}
                </Text>
              </View>
              {!!i && <Text style={{ color, fontSize: 12 }}>{soon}</Text>}
            </Pressable>
          );
        })}
      </View>
      {preview ? (
        <View style={{ gap: 10, paddingVertical: 8 }}>
          <Text style={{ color: c.ink, fontWeight: "700", fontSize: 18 }}>
            Yakkie Cloud · {details}
          </Text>
          <Text style={{ color: c.muted, lineHeight: 21 }}>{info}</Text>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Zap size={18} color={c.green} />
            <Text style={{ flex: 1, color: c.green }}>
              {payment} ·{" "}
              {
                [
                  "No account required",
                  "Fiók nélkül",
                  "Sin cuenta",
                  "Sans compte",
                ][ui]
              }
            </Text>
          </View>
        </View>
      ) : (
        children
      )}
    </>
  );
}
export function AppLanguage({
  colors: c,
  children,
  title,
  value,
}: Omit<Props, "ui"> & { title: string; value: string }) {
  const [open, show] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => show(!open)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: 48,
          gap: 8,
        }}
      >
        <Languages color={c.green} size={20} />
        <Text style={{ flex: 1, color: c.ink, fontWeight: "600" }}>
          {title}
        </Text>
        <Text style={{ color: c.muted, flexShrink: 1 }}>{value}</Text>
        <ChevronDown
          color={c.muted}
          size={18}
          style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}
        />
      </Pressable>
      {open && children}
    </>
  );
}
