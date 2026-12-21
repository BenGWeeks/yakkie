import { View, Pressable, Text } from "react-native";
import { GraduationCap, Volume2 } from "lucide-react-native";
import type { Palette } from "./appearance";
import type { Line } from "./clip";

import { words } from "./vocabulary";
import { hungarianGuide } from "./practice";
export function Keyword({
  learn,
  line,
  ui,
  colors,
  play,
}: {
  learn: (word: string, lang: number) => void;
  line: Line;
  ui: number;
  colors: Palette;
  play: (text: string, lang: number, slow: boolean) => void;
}) {
  if (!line.tip || line.tip.lang === ui) return null;
  const { id, lang } = line.tip;
  const match = { word: words[id][lang], meaning: words[id][ui] };
  const hint = lang === 1 && ui === 0 ? hungarianGuide(match.word) : "";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={
          [
            "Hear slowly",
            "Lassú lejátszás",
            "Escuchar despacio",
            "Écouter lentement",
          ][ui]
        }
        onPress={() => play(match.word, lang, true)}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          flexShrink: 1,
          paddingHorizontal: 10,
          borderRadius: 12,
          backgroundColor: colors.raised,
        }}
      >
        <Volume2 size={16} color={colors.green} />
        <Text style={{ flexShrink: 1, color: colors.ink }}>
          <Text style={{ color: colors.green, fontWeight: "700" }}>
            {match.word}
          </Text>{" "}
          · {match.meaning}
          {hint ? "  ·  " + hint : ""}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          ["Learn", "Tanulás", "Aprender", "Apprendre"][ui] + " " + match.word
        }
        onPress={() => learn(match.word, lang)}
        style={{
          height: 44,
          width: 44,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.raised,
          borderRadius: 12,
        }}
      >
        <GraduationCap color={colors.green} size={20} />
      </Pressable>
    </View>
  );
}
