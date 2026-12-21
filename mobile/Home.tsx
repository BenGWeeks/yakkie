import { dailyId, reviewIds } from "./homeWords";
import { useRef, useState, useEffect, useSyncExternalStore } from "react";
import {
  Alert,
  Share,
  AppState,
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
} from "react-native";
import {
  Share2,
  RotateCcw,
  Settings,
  BookOpen,
  Bookmark,
  Mic,
  Languages,
  ArrowRight,
  ChevronDown,
  Sparkles,
  Volume2,
  GalleryVerticalEnd,
  X,
} from "lucide-react-native";
import { MenuButton } from "./Navigation";
import { DailyArt } from "./DailyArt";
import { shareWord } from "./shareWord";
import { words } from "./vocabulary";
import { hungarianGuide } from "./practice";
import { languageNames, copy, mic } from "./copy";
import { heard, subscribeHeard } from "./heard";
import { dayNumber, recentList } from "./recentWords";
import { useBookmarks } from "./useBookmarks";
import type { Palette } from "./appearance";
import yak from "./assets/yak.png";
const translations = [
  [
    "Start conversation",
    "Phrases",
    "Saved words",
    "Word of the day",
    "Heard recently",
    "Words from your conversations",
    "See all",
    "Review",
    "Show meaning",
    "Next word",
    "Done",
    "Settings",
    "Words to try",
    "Tap the bookmark beside a word to save it.",
    "Saved for this session only.",
    "Back to conversation",
    "Bookmark",
    "Close",
  ],
  [
    "Beszélgetés indítása",
    "Kifejezések",
    "Mentett szavak",
    "A nap szava",
    "Nemrég hallott szavak",
    "A beszélgetéseidből",
    "Összes",
    "Ismétlés",
    "Jelentés",
    "Következő szó",
    "Kész",
    "Beállítások",
    "Gyakorolj",
    "Koppints a könyvjelzőre egy szó mentéséhez.",
    "Csak ideiglenesen mentve.",
    "Vissza a beszélgetéshez",
    "Könyvjelző",
    "Bezárás",
  ],
  [
    "Iniciar conversación",
    "Frases",
    "Palabras guardadas",
    "Palabra del día",
    "Escuchadas hace poco",
    "Palabras de tus conversaciones",
    "Ver todo",
    "Repasar",
    "Ver significado",
    "Siguiente palabra",
    "Listo",
    "Ajustes",
    "Palabras para practicar",
    "Toca el marcador junto a una palabra para guardarla.",
    "Solo se guardó para esta sesión.",
    "Volver a la conversación",
    "Guardar",
    "Cerrar",
  ],
  [
    "Démarrer une conversation",
    "Phrases",
    "Mots enregistrés",
    "Mot du jour",
    "Mots entendus récemment",
    "Mots de vos conversations",
    "Tout voir",
    "Réviser",
    "Voir le sens",
    "Mot suivant",
    "Terminé",
    "Réglages",
    "Mots à découvrir",
    "Touchez le signet à côté d’un mot pour le garder.",
    "Enregistré pour cette session uniquement.",
    "Revenir à la conversation",
    "Favori",
    "Fermer",
  ],
];
type Props = {
  ui: number;
  colors: Palette;
  lang: number;
  meaning: number;
  source?: number;
  active?: boolean;
  play: (word: string, lang: number, slow: boolean) => void;
  go: (tab: "live" | "learn" | "phrases" | "settings") => void;
  menu: () => void;
  start: () => void;
  languages: () => void;
};
export default function Home({
  ui,
  colors: c,
  lang,
  meaning,
  source = lang,
  active,
  play,
  go,
  menu,
  start,
  languages,
}: Props) {
  const t = translations[ui],
    names = languageNames[ui];
  const { saved, failed, toggle } = useBookmarks();
  const [showSaved, show] = useState(false);
  const [review, reviewing] = useState<number[]>([]);
  const [step, advance] = useState(0);
  const [revealed, reveal] = useState(false);
  const [today, setToday] = useState(() => dayNumber());
  useEffect(() => {
    const refresh = () => setToday(dayNumber());
    const sub = AppState.addEventListener("change", (status) => {
      if (status === "active") refresh();
    });
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  const history = useSyncExternalStore(subscribeHeard, heard);
  const recent = recentList(history.entries, lang).map((r) => r.id);
  const daily = dailyId(today);
  const cards: number[] = reviewIds(showSaved, saved, recent, daily);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const heroY = useRef(0);
  const item = review[step] ?? daily;
  const word = words[item][lang];
  const hint =
    lang === 1 && meaning === 0
      ? item === 0
        ? "O-ro-slahn"
        : hungarianGuide(word)
      : "";
  const bright = "#adfa52";
  const icon = (id: number, mark = false, hero = false) => {
    const selected = mark && saved.includes(id),
      Icon = mark ? Bookmark : Volume2;
    const ink = hero ? bright : c.green;
    const color = mark && !selected ? (hero ? "#d9e7f7" : c.muted) : ink;
    return (
      <Pressable
        accessibilityRole={mark ? "togglebutton" : "button"}
        accessibilityState={mark ? { checked: selected } : undefined}
        accessibilityLabel={(mark ? t[16] : mic[ui][4]) + " " + words[id][lang]}
        onPress={() => (mark ? toggle(id) : play(words[id][lang], lang, true))}
        style={[
          s.icon,
          hero && {
            backgroundColor: "#0f2133",
            borderColor: "#315067",
            borderWidth: 1,
          },
        ]}
      >
        <Icon size={21} color={color} fill={selected ? color : "transparent"} />
      </Pressable>
    );
  };
  function close() {
    reviewing([]);
    advance(0);
    reveal(false);
  }
  const reviewingWord = review.length > 0;
  const [width, measure] = useState(320);
  const wide = width > 690;
  const head = (text: string) => (
    <Text style={{ fontSize: 20, fontWeight: "700", flex: 1, color: c.ink }}>
      {text}
    </Text>
  );
  return (
    <ScrollView
      ref={scroll}
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
      contentContainerStyle={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        gap: 12,
        maxWidth: 980,
        width: "100%",
        alignSelf: "center",
      }}
    >
      <View style={[s.row, { marginLeft: -8 }]}>
        <MenuButton ui={ui} colors={c} open={menu} />
        <Image source={yak} style={{ width: 38, height: 38 }} />
        <Text
          style={{
            color: c.ink,
            fontSize: 27,
            fontWeight: "800",
            letterSpacing: -1,
            flex: 1,
          }}
        >
          Yakkie
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t[11]}
          onPress={() => go("settings")}
          style={[s.icon, { backgroundColor: c.raised }]}
        >
          <Settings color={c.ink} size={22} />
        </Pressable>
      </View>
      <View>
        <Pressable
          accessibilityRole="button"
          onPress={active ? () => go("live") : start}
          style={[
            s.row,
            s.button,
            { minHeight: 54, backgroundColor: c.accent },
          ]}
        >
          <Mic size={23} color={c.onAccent} />
          <Text
            style={{
              color: c.onAccent,
              fontWeight: "700",
              fontSize: 19,
              flexShrink: 1,
            }}
          >
            {t[active ? 15 : 0]}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={languages}
          style={[
            s.row,
            { justifyContent: "center", minHeight: 46, marginBottom: -7 },
          ]}
        >
          <Languages size={19} color={c.green} />
          <Text style={[s.name, { color: c.ink }]}>
            {names[source] ?? copy[ui][12]}
          </Text>
          <ArrowRight color={c.muted} size={17} />
          <Text style={[s.name, { color: c.ink }]}>{names[meaning]}</Text>
          <ChevronDown color={c.green} size={19} />
        </Pressable>
      </View>
      <View style={[s.row, { alignItems: "stretch" }]}>
        {[BookOpen, Bookmark].map((Icon, index) => (
          <Pressable
            key={index}
            accessibilityRole="button"
            accessibilityState={{ selected: !!index && showSaved }}
            onPress={() => {
              if (!index) return go("phrases");
              close();
              show(!showSaved);
            }}
            style={[
              s.row,
              s.button,
              {
                flex: 1,
                backgroundColor: c.surface,
                borderWidth: 1,
                borderColor: index && showSaved ? c.green : c.line,
              },
            ]}
          >
            <Icon size={20} color={c.green} />
            <Text style={[s.name, { color: c.ink }]}>{t[index + 1]}</Text>
          </Pressable>
        ))}
      </View>
      <View
        onLayout={(e) => {
          heroY.current = e.nativeEvent.layout.y;
        }}
        style={{
          flexDirection: wide ? "row" : "column",
          gap: 14,
          alignItems: wide ? "flex-start" : "stretch",
        }}
      >
        <View
          style={{
            flex: wide ? 1 : undefined,
            backgroundColor: "#032a39",
            borderWidth: 1.5,
            borderColor: "#0d9f9d",
            borderRadius: 19,
            overflow: "hidden",
            padding: 15,
            gap: 8,
            minHeight: 189,
          }}
        >
          {!reviewingWord && (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                right: -2,
                bottom: -2,
                width: "48%",
                height: "100%",
              }}
            >
              <DailyArt id={daily} />
            </View>
          )}
          <View style={[s.row, { width: reviewingWord ? "100%" : "77%" }]}>
            <Sparkles color={bright} size={19} />
            <Text
              style={{
                color: bright,
                fontSize: 16,
                fontWeight: "700",
                flex: 1,
              }}
            >
              {reviewingWord
                ? t[7] + " · " + (step + 1) + "/" + review.length
                : t[3]}
            </Text>
            {reviewingWord && (
              <Pressable
                accessibilityLabel={t[17]}
                accessibilityRole="button"
                onPress={close}
                style={s.icon}
              >
                <X size={19} color="white" />
              </Pressable>
            )}
          </View>
          <View
            style={{
              width: reviewingWord ? "100%" : "57%",
              gap: 1,
              flexGrow: 1,
              justifyContent: "center",
            }}
          >
            <Text
              adjustsFontSizeToFit
              minimumFontScale={0.56}
              numberOfLines={1}
              style={{
                color: "#fff",
                fontSize: 32,
                fontWeight: "800",
                letterSpacing: -1,
              }}
            >
              {word}
            </Text>
            {!!hint && (
              <Text style={{ color: "#b4d3e0", fontSize: 15 }}>{hint}</Text>
            )}
            {(!reviewingWord || revealed) && (
              <Text style={{ color: "#fff", fontSize: 18, fontWeight: "600" }}>
                {words[item][meaning]}
              </Text>
            )}
          </View>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {icon(item, false, true)}
            {icon(item, true, true)}
            {!reviewingWord && (
              <Pressable
                accessibilityLabel={
                  ["Share", "Megosztás", "Compartir", "Partager"][ui] +
                  " " +
                  word
                }
                accessibilityRole="button"
                onPress={async () => {
                  try {
                    await Share.share({ message: shareWord(daily, lang, ui) });
                  } catch {
                    Alert.alert(
                      [
                        "Couldn’t open sharing",
                        "Nem sikerült megnyitni a megosztást",
                        "No se pudo abrir el menú para compartir",
                        "Impossible d’ouvrir le menu de partage",
                      ][ui],
                    );
                  }
                }}
                style={[
                  s.icon,
                  {
                    backgroundColor: "#0f2133",
                    borderColor: "#315067",
                    borderWidth: 1,
                  },
                ]}
              >
                <Share2 size={20} color={bright} />
              </Pressable>
            )}
            {reviewingWord && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (!revealed) return reveal(true);
                  if (step === review.length - 1) return close();
                  advance(step + 1);
                  reveal(false);
                }}
                style={[
                  s.button,
                  { flex: 1, minWidth: 110, backgroundColor: bright },
                ]}
              >
                <Text style={{ color: "#0f172a", fontWeight: "700" }}>
                  {t[!revealed ? 8 : step === review.length - 1 ? 10 : 9]}
                </Text>
              </Pressable>
            )}
          </View>
          {reviewingWord && revealed && (
            <Pressable
              accessibilityRole="button"
              style={[
                s.button,
                s.row,
                { borderWidth: 1, borderColor: "#315067" },
              ]}
              onPress={() => {
                reviewing([
                  ...review.slice(0, step),
                  ...review.slice(step + 1),
                  item,
                ]);
                reveal(false);
              }}
            >
              <RotateCcw size={19} color={bright} />
              <Text style={[s.name, { color: bright }]}>
                {
                  [
                    "Review again",
                    "Ismétlés újra",
                    "Volver a repasar",
                    "Revoir ce mot",
                  ][ui]
                }
              </Text>
            </Pressable>
          )}
        </View>
        {!reviewingWord && (
          <View style={{ gap: 9, flex: wide ? 1 : undefined }}>
            <View style={s.row}>
              {head(t[showSaved ? 2 : recent.length ? 4 : 12])}
              <Pressable
                accessibilityRole="button"
                style={{
                  minHeight: 44,
                  justifyContent: "center",
                  marginVertical: -6,
                }}
                onPress={() => go("learn")}
              >
                <Text style={{ color: c.green, fontWeight: "700" }}>
                  {t[6]}
                </Text>
              </Pressable>
            </View>
            {!showSaved && !!recent.length && (
              <Text style={{ color: c.muted, marginTop: -7 }}>{t[5]}</Text>
            )}
            {failed && (
              <Text accessibilityRole="alert" style={{ color: c.danger }}>
                {t[14]}
              </Text>
            )}
            {!cards.length && <Text style={{ color: c.muted }}>{t[13]}</Text>}
            {!!cards.length && (
              <View
                style={{
                  backgroundColor: c.surface,
                  borderRadius: 18,
                  paddingHorizontal: 8,
                }}
              >
                {cards.map((id, i) => (
                  <View
                    key={id}
                    style={[
                      s.row,
                      {
                        minHeight: 57,
                        paddingVertical: 5,
                        borderTopWidth: i ? 1 : 0,
                        borderColor: c.line,
                      },
                    ]}
                  >
                    {icon(id)}
                    <View style={{ flex: 1 }}>
                      <Text style={[s.name, { color: c.ink }]}>
                        {words[id][lang]}
                      </Text>
                      <Text style={{ color: c.muted }}>
                        {words[id][meaning]}
                      </Text>
                    </View>
                    {icon(id, true)}
                  </View>
                ))}
              </View>
            )}
            {!!cards.length && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  reviewing(cards);
                  scroll.current?.scrollTo({
                    y: Math.max(0, heroY.current - 12),
                    animated: true,
                  });
                }}
                style={[
                  s.row,
                  s.button,
                  { borderColor: c.green, borderWidth: 1.5, marginTop: 4 },
                ]}
              >
                <GalleryVerticalEnd color={c.green} size={20} />
                <Text style={[s.name, { color: c.green }]}>
                  {
                    [
                      "Review " +
                        cards.length +
                        (cards.length === 1 ? " word" : " words"),
                      cards.length + " szó ismétlése",
                      "Repasar " +
                        cards.length +
                        (cards.length === 1 ? " palabra" : " palabras"),
                      "Réviser " +
                        cards.length +
                        (cards.length === 1 ? " mot" : " mots"),
                    ][ui]
                  }
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  name: { fontWeight: "700", fontSize: 16, flexShrink: 1 },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
  },
  button: {
    borderRadius: 15,
    minHeight: 48,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
