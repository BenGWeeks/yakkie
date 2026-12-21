import { Pressable, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { codes, languageNames, mic } from "./copy";
import type { Line } from "./clip";
import type { Palette } from "./appearance";
export function Original({
  line,
  from,
  ui,
  colors,
  play,
  live = false,
}: {
  line: Line;
  from: number;
  ui: number;
  colors: Palette;
  play: (text: string, lang: number) => void;
  live?: boolean;
}) {
  const lang = line.language ? codes.indexOf(line.language) : from;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text
        style={{
          flex: 1,
          color: live ? colors.muted : colors.ink,
          fontSize: live ? 15 : 17,
          fontWeight: live ? "400" : "600",
        }}
      >
        {line.text}
      </Text>
      {lang >= 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mic[ui][4] + " · " + languageNames[ui][lang]}
          onPress={() => play(line.text, lang)}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: live ? undefined : colors.raised,
          }}
        >
          <Volume2 size={20} color={colors.green} />
        </Pressable>
      )}
    </View>
  );
}
