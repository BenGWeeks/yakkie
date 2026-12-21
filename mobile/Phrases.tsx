import { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import type { Palette } from "./appearance";
import { Pin, BookOpen, Volume2 } from "lucide-react-native";

import { LanguagePair } from "./LanguagePair";
import { languageNames, mic } from "./copy";
import { sections } from "./phraseData";
export function Phrases({
  pair,
  ui,
  play,
  colors,
  pin,
}: {
  pair: { lang: number; meaning: number };
  ui: number;
  colors: Palette;
  pin: (
    text: string,
    language: number,
    hint?: string,
    meaning?: string,
  ) => void;
  play: (text: string, language: number) => void;
}) {
  const [topic, change] = useState(0);
  const [{ lang, meaning }] = useState(pair);
  const title = [
    "Common phrases",
    "Gyakori kifejezések",
    "Frases útiles",
    "Expressions utiles",
  ][ui];
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        maxWidth: 740,
        alignSelf: "center",
        paddingHorizontal: 16,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingVertical: 8,
        }}
      >
        <BookOpen color={colors.green} size={22} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: colors.ink, fontSize: 18, fontWeight: "700" }}>
            {title}
          </Text>
          <LanguagePair
            from={languageNames[ui][lang]}
            to={languageNames[ui][meaning]}
            color={colors.muted}
          />
        </View>
      </View>
      <ScrollView
        key={topic}
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: 6,
          paddingBottom: 28,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {sections.map(({ label }, i) => (
            <Pressable
              key={label[0]}
              accessibilityRole="button"
              accessibilityState={{ selected: i === topic }}
              onPress={() => change(i)}
              style={{
                justifyContent: "center",
                minHeight: 44,
                paddingHorizontal: 10,
                borderRadius: 12,
                backgroundColor: i === topic ? colors.accent : colors.surface,
              }}
            >
              <Text
                style={{
                  color: i === topic ? colors.onAccent : colors.ink,
                }}
              >
                {label[ui]}
              </Text>
            </Pressable>
          ))}
        </View>
        {sections[topic].rows.map((row) => (
          <View
            key={row[0]}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              padding: 12,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mic[ui][4] + " " + row[lang]}
              onPress={() => play(row[lang], lang)}
              style={{
                minHeight: 44,
                borderRadius: 16,
                backgroundColor: colors.surface,
                flexDirection: "row",
                alignItems: "center",
                gap: 9,
              }}
            >
              <View style={{ flex: 1, gap: 5 }}>
                <Text
                  style={{
                    color: colors.ink,
                    fontWeight: "600",
                    fontSize: 18,
                  }}
                >
                  {row[lang]}
                </Text>
                {lang === 1 && meaning === 0 && (
                  <Text style={{ color: colors.green }}>{row[4]}</Text>
                )}
                {lang !== meaning && (
                  <Text style={{ color: colors.muted }}>{row[meaning]}</Text>
                )}
              </View>
              <Volume2 color={colors.green} size={20} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={{
                flexDirection: "row",
                alignItems: "center",
                minHeight: 44,
                gap: 7,
              }}
              onPress={() => {
                pin(
                  row[lang],
                  lang,
                  lang === 1 && meaning === 0 ? row[4] : undefined,
                  lang !== meaning ? row[meaning] : undefined,
                );
              }}
            >
              <Pin color={colors.green} size={18} />
              <Text style={{ fontWeight: "600", color: colors.green }}>
                {["Pin phrase", "Rögzítés", "Fijar frase", "Épingler"][ui]}
              </Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
