import {
  useCallback,
  useMemo,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Image,
  Animated,
  Easing,
  PanResponder,
  useWindowDimensions,
  Share,
  Alert,
  Switch,
  Modal,
  StyleSheet,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  House,
  AudioLines,
  Menu,
  X,
  ChevronRight,
  Square,
  BookOpen,
  GraduationCap,
  Settings,
  Bookmark,
  Share2,
  Volume2,
} from "lucide-react-native";
import { SafeAreaView, SafeAreaProvider } from "react-native-safe-area-context";
import yak from "./assets/yak.png";
import { useBookmarks } from "./useBookmarks";
import type { Palette } from "./appearance";
import { shareWord } from "./shareWord";
import { words } from "./vocabulary";
import { hungarianGuide } from "./practice";
import { languageNames, mic } from "./copy";
import { LanguagePair } from "./LanguagePair";
import { heard, subscribeHeard, resetHeard } from "./heard";
import { recentList, dayNumber } from "./recentWords";

const labels = [
  ["Home", "Conversation", "Phrases", "Learn", "Settings"],
  ["Kezdőlap", "Beszélgetés", "Kifejezések", "Tanulás", "Beállítások"],
  ["Inicio", "Conversación", "Frases", "Aprender", "Ajustes"],
  ["Accueil", "Conversation", "Phrases", "Apprendre", "Réglages"],
];
export type Tab = "home" | "live" | "phrases" | "learn" | "settings";
const tabs: Tab[] = ["home", "live", "phrases", "learn", "settings"];
type Shared = { ui: number; colors: Palette };
export function MenuButton({
  ui,
  colors,
  open,
}: Shared & { open: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        ["Open menu", "Menü megnyitása", "Abrir menú", "Ouvrir le menu"][ui]
      }
      onPress={open}
      style={{
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Menu size={24} color={colors.ink} />
    </Pressable>
  );
}
export function Drawer({
  tab,
  select,
  ui,
  colors: c,
  close,
  status,
  stop,
  stopLabel,
}: Shared & {
  tab: Tab;
  select: (tab: Tab) => void;
  close: () => void;
  status: string;
  stop: () => void;
  stopLabel: string;
}) {
  const width = Math.min(useWindowDimensions().width * 0.83, 350);
  const progress = useRef(new Animated.Value(0)).current;
  const animate = useCallback(
    (toValue: number, after?: () => void) => {
      Animated.timing(progress, {
        toValue,
        duration: 230,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) after?.();
      });
    },
    [progress],
  );
  useEffect(() => {
    animate(1);
  }, [animate]);
  const dismiss = useCallback(() => animate(0, close), [animate, close]);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          g.dx < -10 && -g.dx > Math.abs(g.dy) * 1.6,
        onPanResponderMove: (_, g) =>
          progress.setValue(Math.max(0, Math.min(1, 1 + g.dx / width))),
        onPanResponderRelease: (_, g) =>
          g.dx < -width * 0.25 || g.vx < -0.55 ? dismiss() : animate(1),
        onPanResponderTerminate: () => animate(1),
      }),
    [progress, width, dismiss, animate],
  );
  const closeLabel = [
    "Close menu",
    "Menü bezárása",
    "Cerrar menú",
    "Fermer le menu",
  ][ui];
  return (
    <Modal
      transparent
      onRequestClose={dismiss}
      animationType="none"
      supportedOrientations={["portrait", "landscape"]}
    >
      <SafeAreaProvider>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={dismiss}
            style={[StyleSheet.absoluteFill, { backgroundColor: "#010617AA" }]}
          />
        </Animated.View>
        <Animated.View
          {...pan.panHandlers}
          style={{
            flex: 1,
            width,
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-width, 0],
                }),
              },
            ],
          }}
        >
          <SafeAreaView
            style={{
              flex: 1,
              width,
              maxWidth: 350,
              backgroundColor: c.surface,
              borderTopRightRadius: 24,
              borderBottomRightRadius: 24,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingHorizontal: 16,
                paddingVertical: 8,
              }}
            >
              <Image
                source={yak}
                resizeMode="contain"
                style={{ width: 36, height: 36 }}
              />
              <Text
                style={{
                  flex: 1,
                  color: c.ink,
                  fontSize: 24,
                  fontWeight: "800",
                }}
              >
                Yakkie
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                onPress={dismiss}
                style={{
                  height: 44,
                  width: 44,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <X size={22} color={c.ink} />
              </Pressable>
            </View>
            {!!status && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 18,
                  gap: 8,
                }}
              >
                <AudioLines size={18} color={c.green} />
                <Text style={{ flex: 1, color: c.green, fontWeight: "700" }}>
                  {status}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  style={{
                    flexDirection: "row",
                    gap: 6,
                    alignItems: "center",
                    minHeight: 48,
                  }}
                  onPress={() => {
                    dismiss();
                    stop();
                  }}
                >
                  <Square color={c.ink} size={16} />
                  <Text style={{ color: c.ink }}>{stopLabel}</Text>
                </Pressable>
              </View>
            )}
            <ScrollView contentContainerStyle={{ padding: 12, gap: 5 }}>
              {[House, AudioLines, BookOpen, GraduationCap, Settings].map(
                (Icon, i) => {
                  const active = tab === tabs[i],
                    color = active ? c.green : c.ink;
                  return (
                    <Pressable
                      key={tabs[i]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        animate(0, () => {
                          close();
                          select(tabs[i]);
                        });
                      }}
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        gap: 14,
                        minHeight: 58,
                        borderRadius: 14,
                        paddingHorizontal: 14,
                        alignItems: "center",
                        backgroundColor:
                          active || pressed ? c.raised : "transparent",
                      })}
                    >
                      <Icon size={21} color={c.green} />
                      <Text
                        style={{
                          flex: 1,
                          fontWeight: "700",
                          color,
                          fontSize: 17,
                        }}
                      >
                        {labels[ui][i]}
                      </Text>
                      {!active && <ChevronRight size={18} color={c.muted} />}
                    </Pressable>
                  );
                },
              )}
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </SafeAreaProvider>
    </Modal>
  );
}
export function Learn({
  focus,
  ui,
  colors: c,
  pair,
  play,
}: Shared & {
  focus?: string;
  pair: { lang: number; meaning: number };
  play: (text: string, language: number, slow: boolean) => void;
}) {
  const { saved, failed, toggle } = useBookmarks();
  const [{ lang, meaning }] = useState(pair);
  const [limit, setLimit] = useState(12);
  const history = useSyncExternalStore(subscribeHeard, heard);
  const recent = recentList(history.entries, lang);
  const stats = new Map(recent.map((entry) => [entry.id, entry]));
  const today = dayNumber();
  const historyLabel = [
    "Remember recent words",
    "Legutóbbi szavak megjegyzése",
    "Recordar palabras recientes",
    "Mémoriser les mots récents",
  ][ui];
  const [confirm, setConfirm] = useState<"clear" | "disable" | null>(null);
  const seen = new Set<string>();
  const ids = [...recent.map((r) => r.id), ...words.map((_, i) => i)].filter(
    (i) => {
      const word = words[i][lang];
      if (seen.has(word)) return false;
      seen.add(word);
      return true;
    },
  );
  const selected = ids.filter((i) => words[i][lang] === focus);
  const others = ids.filter((i) => words[i][lang] !== focus);
  const more = others.filter((id) => !stats.has(id) && !saved.includes(id));
  const groups = [
    selected,
    others.filter((id) => stats.has(id)),
    others.filter((id) => !stats.has(id) && saved.includes(id)),
    more.slice(0, limit),
  ];
  const titles = [
    ["Heard recently", "Saved words", "Vocabulary"],
    ["Nemrég hallott szavak", "Mentett szavak", "Szókincs"],
    ["Palabras recientes", "Palabras guardadas", "Vocabulario"],
    ["Mots entendus récemment", "Mots enregistrés", "Vocabulaire"],
  ][ui];
  const sections = [
    ["Selected word", "Kiválasztott szó", "Palabra elegida", "Mot sélectionné"][
      ui
    ],
    ...titles,
  ];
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
      <View style={{ paddingVertical: 10, gap: 4 }}>
        <Text style={{ color: c.ink, fontSize: 23, fontWeight: "800" }}>
          {labels[ui][2]}
        </Text>
        <LanguagePair
          color={c.muted}
          from={languageNames[ui][lang]}
          to={languageNames[ui][meaning]}
        />
        {failed && (
          <Text style={{ color: c.danger }}>
            {
              [
                "Saved for this visit only",
                "Csak most érhető el",
                "Guardado solo durante esta visita",
                "Enregistré pour cette visite uniquement",
              ][ui]
            }
          </Text>
        )}
      </View>
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 22 }}>
        <View
          style={{
            backgroundColor: c.surface,
            borderRadius: 14,
            padding: 12,
            gap: 4,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ flex: 1, color: c.ink, fontWeight: "700" }}>
              {historyLabel}
            </Text>
            <Switch
              accessibilityLabel={historyLabel}
              value={history.enabled}
              trackColor={{ true: c.green }}
              onValueChange={(enabled) => {
                if (!enabled && history.entries.length) setConfirm("disable");
                else {
                  setConfirm(null);
                  resetHeard(enabled);
                }
              }}
            />
          </View>
          <Text style={{ fontSize: 13, color: c.muted }}>
            {
              [
                "Only dictionary matches and days are kept on this phone for 7 days.",
                "A telefon 7 napig csak a szótári találatokat és a napokat tárolja.",
                "Este teléfono guarda solo coincidencias del diccionario y fechas durante 7 días.",
                "Ce téléphone conserve uniquement les mots du dictionnaire et les dates pendant 7 jours.",
              ][ui]
            }
          </Text>
          {history.failed && (
            <Text style={{ color: c.danger }}>
              {
                [
                  "Could not update history on this phone.",
                  "Az előzmények mentése sikertelen.",
                  "No se pudo actualizar el historial.",
                  "Échec de la mise à jour de l’historique.",
                ][ui]
              }
            </Text>
          )}
          {confirm ? (
            <View>
              <Text style={{ color: c.ink }}>
                {
                  [
                    "Clear recent words in all languages? Bookmarks stay saved.",
                    "Törlöd az összes nyelv előzményeit? A könyvjelzők megmaradnak.",
                    "¿Borrar el historial de todos los idiomas? Se conservan los favoritos.",
                    "Effacer l’historique de toutes les langues ? Les favoris seront conservés.",
                  ][ui]
                }
              </Text>
              <View style={{ flexDirection: "row", gap: 20 }}>
                <Pressable
                  accessibilityRole="button"
                  style={{ minHeight: 44, justifyContent: "center" }}
                  onPress={() => setConfirm(null)}
                >
                  <Text style={{ color: c.ink }}>
                    {["Cancel", "Mégse", "Cancelar", "Annuler"][ui]}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  style={{ minHeight: 44, justifyContent: "center" }}
                  onPress={() => {
                    resetHeard(confirm !== "disable");
                    setConfirm(null);
                  }}
                >
                  <Text style={{ color: c.danger }}>
                    {["Clear", "Törlés", "Borrar", "Effacer"][ui]}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            (history.entries.length > 0 || history.failed) && (
              <Pressable
                accessibilityRole="button"
                style={{ minHeight: 44, justifyContent: "center" }}
                onPress={() => setConfirm("clear")}
              >
                <Text style={{ color: c.green }}>
                  {
                    [
                      "Clear recent words",
                      "Legutóbbi szavak törlése",
                      "Borrar palabras recientes",
                      "Effacer les mots récents",
                    ][ui]
                  }
                </Text>
              </Pressable>
            )
          )}
        </View>
        {history.enabled && !recent.length && (
          <Text style={{ color: c.muted }}>
            {
              [
                "Words you hear in live conversations will appear here.",
                "Itt jelennek meg a beszélgetésben hallott szavak.",
                "Aquí aparecerán las palabras que escuches en directo.",
                "Les mots entendus en conversation apparaîtront ici.",
              ][ui]
            }
          </Text>
        )}
        {groups.map(
          (group, n) =>
            group.length > 0 && (
              <View key={n} style={{ gap: 8 }}>
                <Text
                  style={{
                    color: c.muted,
                    fontWeight: "700",
                    paddingVertical: 4,
                  }}
                >
                  {sections[n]}
                </Text>
                {group.map((id) => {
                  const info = stats.get(id);
                  const days = info ? today - info.day : 0;
                  const date =
                    days === 0
                      ? ["Today", "Ma", "Hoy", "Aujourd’hui"][ui]
                      : days === 1
                        ? ["Yesterday", "Tegnap", "Ayer", "Hier"][ui]
                        : [
                            days + " days ago",
                            days + " napja",
                            "Hace " + days + " días",
                            "Il y a " + days + " jours",
                          ][ui];
                  const word = words[id][lang],
                    marked = saved.includes(id);
                  return (
                    <View
                      key={id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        backgroundColor: c.surface,
                        borderRadius: 14,
                        padding: 10,
                      }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={mic[ui][4] + " " + word}
                        onPress={() => play(word, lang, true)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          flex: 1,
                          minHeight: 48,
                          gap: 12,
                          paddingHorizontal: 5,
                        }}
                      >
                        <Volume2 size={20} color={c.green} />
                        <View style={{ flex: 1, gap: 3 }}>
                          <Text
                            style={{
                              color: c.ink,
                              fontWeight: "700",
                              fontSize: 18,
                            }}
                          >
                            {word}
                          </Text>
                          {info && (
                            <Text style={{ fontSize: 13, color: c.muted }}>
                              {date} · {info.count}×
                            </Text>
                          )}
                          {lang === 1 && meaning === 0 && (
                            <Text style={{ color: c.green }}>
                              {hungarianGuide(word)}
                            </Text>
                          )}
                          {meaning !== lang && (
                            <Text style={{ color: c.muted }}>
                              {words[id][meaning]}
                            </Text>
                          )}
                        </View>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          ["Share", "Megosztás", "Compartir", "Partager"][ui] +
                          " " +
                          word
                        }
                        onPress={async () => {
                          try {
                            await Share.share({
                              message: shareWord(id, lang, ui),
                            });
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
                        style={{
                          width: 46,
                          minHeight: 48,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Share2 size={20} color={c.muted} />
                      </Pressable>
                      <Pressable
                        accessibilityRole="togglebutton"
                        accessibilityState={{ checked: marked }}
                        accessibilityLabel={
                          ["Bookmark", "Könyvjelző", "Marcador", "Favori"][ui] +
                          " " +
                          word
                        }
                        onPress={() => toggle(id)}
                        style={{
                          width: 46,
                          minHeight: 48,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Bookmark
                          size={21}
                          color={marked ? c.green : c.muted}
                          fill={marked ? c.green : "transparent"}
                        />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ),
        )}
        {more.length > limit && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setLimit((n) => n + 24)}
            style={{
              minHeight: 48,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text style={{ color: c.green, fontWeight: "700" }}>
              {
                [
                  "More words",
                  "További szavak",
                  "Más palabras",
                  "Plus de mots",
                ][ui]
              }
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}
