import { hear, stopHear } from "./Headphones";
import { remember } from "./learning";
import type { Ask } from "./Dialog";
import { microphonePermission } from "./microphone";
import { useEffect, useRef, useState, useEffectEvent } from "react";
import {
  PanResponder,
  AppState,
  Pressable,
  Text,
  View,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import {
  Mic,
  ChevronDown,
  ChevronUp,
  AudioLines,
  Square,
  Volume2,
  Headphones,
  SkipForward,
  X,
  ListX,
} from "lucide-react-native";
import { setAudioModeAsync, type AudioRecorder } from "expo-audio";
import { File } from "expo-file-system";
import * as Speech from "expo-speech";
import { codes, languageNames, mic, copy } from "./copy";
import { afterAttempt, pauseDetector, browseReply } from "./practice";
import { gatewayUrl, sendClip } from "./clip";
import type { Palette } from "./appearance";

export type Reply = {
  own?: boolean;
  text: string;
  language: number;
  hint?: string;
  meaning?: string;
  question?: string;
  options?: Reply[];
  pinned?: boolean;
  age?: number;
  reaction?: boolean;
};
export const prompts = [
  [
    "Try saying it",
    "Dismiss reply",
    "Next reply",
    "Clear replies",
    "Clear conversation",
    "Replace the last queued reply?",
    "Replace",
    "I heard",
    "Try again",
    "Check",
    "Forget connection",
    "One reply will stay pinned until you say it or dismiss it.",
  ],
  [
    "Mondd ki",
    "Válasz bezárása",
    "Következő válasz",
    "Válaszok törlése",
    "Beszélgetés törlése",
    "Lecseréled az utolsó várakozó választ?",
    "Csere",
    "Ezt hallottam",
    "Újra",
    "Ellenőrzés",
    "Kapcsolat elfelejtése",
    "A válasz a képernyőn marad, amíg ki nem mondod vagy be nem zárod.",
  ],
  [
    "Inténtalo",
    "Descartar respuesta",
    "Siguiente respuesta",
    "Borrar respuestas",
    "Borrar conversación",
    "¿Sustituir la última respuesta en espera?",
    "Sustituir",
    "He oído",
    "Reintentar",
    "Comprobar",
    "Olvidar conexión",
    "La respuesta queda fijada hasta que la digas o la descartes.",
  ],
  [
    "À vous",
    "Fermer la réponse",
    "Réponse suivante",
    "Effacer les réponses",
    "Effacer la conversation",
    "Remplacer la dernière réponse en attente ?",
    "Remplacer",
    "J’ai entendu",
    "Réessayer",
    "Vérifier",
    "Oublier la connexion",
    "La réponse reste affichée jusqu’à ce que vous la disiez ou la fermiez.",
  ],
];
type Props = {
  onRetry: () => void;
  collapsed: boolean;
  onToggle: () => void;
  ask: Ask;
  live: boolean;
  hiddenControls: boolean;
  queue: Reply[];
  change: (q: Reply[]) => void;
  dismissReplies: (all: boolean) => void;
  ui: number;
  colors: Palette;
  hearReply?: (text: string, language: number) => Promise<void>;
  play: (text: string, language: number, slow?: boolean) => void;
  recorder: AudioRecorder;
  base: string;
  token: string;
  certificate: string;
  configure: () => void;
  block: (value: boolean) => void;
};
export function PracticeBar({
  onRetry,
  collapsed,
  onToggle,
  ask,
  live,
  hiddenControls,
  queue,
  change,
  dismissReplies,
  ui,
  colors: c,
  hearReply,
  play,
  recorder,
  base,
  token,
  certificate,
  configure,
  block,
}: Props) {
  const [phase, set] = useState<"idle" | "starting" | "listening" | "checking">(
    "idle",
  );
  useEffect(() => () => stopHear(), []);
  const [message, note] = useState("");
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width > height && width >= 515;
  const p = prompts[ui],
    m = mic[ui],
    reply = queue[0],
    idle = phase === "idle";
  const current = useRef<AbortController | null>(null);
  const ticking = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const stopping = useRef(false);
  function end() {
    clearInterval(ticking.current);
    current.current = null;
    stopping.current = false;
    set("idle");
    block(false);
  }
  async function finish(send: boolean) {
    const job = current.current;
    if (!job || stopping.current) return;
    stopping.current = true;
    clearInterval(ticking.current);
    set("checking");
    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
      await setAudioModeAsync({ allowsRecording: false });
      if (!send || job.signal.aborted) return;
      if (!uri) throw Error();
      const language = codes[reply.language];
      const timeout = setTimeout(() => job.abort(), 60000);
      try {
        const lines = await sendClip(
          uri,
          base,
          token,
          language,
          language,
          job.signal,
          certificate,
        );
        if (job.signal.aborted) return;
        const heard = lines.map((l) => l.text).join(" ");
        const next = afterAttempt(queue, heard);
        if (next === queue) note(p[7] + " · " + heard);
        else change(next);
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      note(job.signal.aborted ? p[8] : m[6]);
    } finally {
      if (uri)
        try {
          const f = new File(uri);
          if (f.exists) f.delete();
        } catch {
          note(m[6]);
        }
      end();
    }
  }
  async function begin() {
    if (current.current) return;
    if (!base.trim() || !token.trim()) {
      configure();
      return;
    }
    const job = new AbortController();
    current.current = job;
    block(true);
    set("starting");
    note("");
    try {
      gatewayUrl(base);
      await Speech.stop();
      if (!(await microphonePermission())) {
        note(m[9]);
        end();
        return;
      }
      if (job.signal.aborted || AppState.currentState !== "active") {
        end();
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (job.signal.aborted || AppState.currentState !== "active") {
        await finish(false);
        return;
      }
      recorder.record();
      set("listening");
      const pause = pauseDetector(),
        started = Date.now();
      ticking.current = setInterval(() => {
        const elapsed = Date.now() - started;
        if (elapsed >= 30000 || pause(recorder.getStatus().metering, elapsed))
          void finish(true);
      }, 200);
    } catch {
      note(m[6]);
      end();
    }
  }
  const cancel = useEffectEvent(() => {
    if (phase === "starting") return;
    current.current?.abort();
    if (phase === "listening") void finish(false);
  });
  useEffect(() => {
    const listener = AppState.addEventListener("change", (s) => {
      if (s === "background") cancel();
    });
    return () => {
      listener.remove();
      clearInterval(ticking.current);
      current.current?.abort();
    };
  }, []);
  const compact = collapsed && idle && !hiddenControls;
  const tool = (Icon: typeof X, label: string, action: () => void) => {
    const audio = Icon === Headphones || Icon === Volume2;
    const primary = Icon === Volume2 && !compact;
    const caption =
      !compact &&
      (audio || Icon === Mic) &&
      (!wide || queue.length === 1) &&
      (queue.length === 1 || !reply.own || width >= 425);
    const color = primary ? c.onAccent : c.ink;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={action}
        style={{
          alignItems: "center",
          justifyContent: "center",
          flexDirection: wide ? "column" : "row",
          gap: 4,
          flex: caption ? 1 : undefined,
          width: caption ? undefined : 44,
          minWidth: 44,
          minHeight: 44,
          borderRadius: 12,
          backgroundColor: primary ? c.accent : caption ? c.raised : undefined,
          padding: 4,
        }}
      >
        <Icon size={18} color={color} />
        {caption && (
          <Text
            style={{
              fontSize: 13,
              fontWeight: "600",
              flexShrink: 1,
              textAlign: "center",
              color,
            }}
          >
            {Icon === Headphones
              ? ["Hear", "Lassan", "Oír", "Écouter"][ui]
              : label}
          </Text>
        )}
      </Pressable>
    );
  };
  function dismiss() {
    stopHear();
    void Speech.stop();
    dismissReplies(false);
  }
  const options = reply.options || [];
  const selected = Math.max(
    0,
    options.findIndex((o) => o.text === reply.text),
  );
  const page = Math.floor(selected / 2) * 2;
  const choices = options.slice(page, page + 2);
  const showChoices = idle && !hiddenControls && choices.length > 0;
  const stacked =
    wide ||
    choices.some(
      (o) => (o.meaning?.length ?? 0) * fontScale > (width - 82) / 9,
    );
  const showingMeaning =
    showChoices &&
    choices.some(
      (o) =>
        o.text === reply.text && !!o.meaning && o.meaning === reply.meaning,
    );
  function choose(option: Reply, learn: boolean) {
    stopHear();
    void Speech.stop();
    if (learn) remember(option.meaning);
    change([{ ...reply, ...option, pinned: true }, ...queue.slice(1)]);
  }
  const slide = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) =>
      idle &&
      !hiddenControls &&
      Math.abs(g.dy) > 10 &&
      Math.abs(g.dy) > 1.5 * Math.abs(g.dx),
    onPanResponderRelease: (_, g) => {
      if ((compact && g.dy < -22) || (!compact && g.dy > 22)) onToggle();
    },
  });
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) =>
      idle &&
      !hiddenControls &&
      options.length > 1 &&
      Math.abs(g.dx) > 12 &&
      Math.abs(g.dx) > 2 * Math.abs(g.dy),
    onPanResponderRelease: (_, g) => {
      const next = browseReply(selected, options.length, g.dx, g.dy);
      if (next !== selected) choose(options[next], false);
    },
  });
  const rotate = () => {
    note("");
    change([...queue.slice(1), reply]);
  };
  const close = idle && !hiddenControls && (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p[1]}
      onPress={dismiss}
      style={{
        flexDirection: "row",
        minHeight: 44,
        alignItems: "center",
        gap: 4,
        minWidth: 44,
        justifyContent: "center",
        paddingHorizontal: 6,
      }}
    >
      <X size={18} color={c.ink} />
      {!compact && !wide && !reply.own && (
        <Text style={{ color: c.ink }}>
          {["Dismiss", "Elvetés", "Descartar", "Fermer"][ui]}
        </Text>
      )}
    </Pressable>
  );
  const playback = (
    <>
      {idle &&
        tool(Volume2, m[4], () => {
          if (reply.options) {
            remember(reply.meaning);
            change([{ ...reply, pinned: true }, ...queue.slice(1)]);
          }
          stopHear();
          play(reply.text, reply.language);
        })}
      {idle &&
        tool(
          Headphones,
          [
            "Slow playback on selected audio output",
            "Lassú lejátszás a kiválasztott hangkimeneten",
            "Reproducción lenta en la salida seleccionada",
            "Lecture lente sur la sortie sélectionnée",
          ][ui],
          () => {
            if (reply.options)
              change([{ ...reply, pinned: true }, ...queue.slice(1)]);
            note("");
            void Speech.stop()
              .then(() => (hearReply ?? hear)(reply.text, reply.language))
              .catch(() =>
                note(
                  [
                    "Connect headphones and install an offline voice.",
                    "Csatlakoztass fejhallgatót és telepíts offline hangot.",
                    "Conecta auriculares e instala una voz sin conexión.",
                    "Branchez un casque et installez une voix hors ligne.",
                  ][ui],
                ),
              );
          },
        )}
    </>
  );
  const controls = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        flexWrap: "wrap",
        gap: 5,
      }}
    >
      {playback}
      {idle && reply.own ? (
        tool(Mic, ["Retry", "Újra", "Reintentar", "Réessayer"][ui], onRetry)
      ) : live ? null : idle || phase === "listening" ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => (idle ? void begin() : void finish(true))}
          style={{
            minHeight: 44,
            flexShrink: 1,
            paddingHorizontal: 5,
            gap: 6,
            borderRadius: 14,
            backgroundColor: c.accent,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {idle ? (
            queue.length > 1 ? null : (
              <AudioLines size={18} color={c.onAccent} />
            )
          ) : (
            <Square size={18} color={c.onAccent} />
          )}
          <Text
            style={{
              color: c.onAccent,
              fontSize: 13,
              fontWeight: "700",
              flexShrink: 1,
              textAlign: "center",
            }}
          >
            {idle ? (message ? p[8] : p[0]) : p[9]}
          </Text>
        </Pressable>
      ) : (
        <Text style={{ color: c.ink }}>{copy[ui][20]}</Text>
      )}
      {idle && queue.length > 1 && tool(SkipForward, p[2], rotate)}
      {idle &&
        queue.length > 1 &&
        tool(ListX, p[3], () =>
          ask(p[3] + "?", undefined, [
            { text: copy[ui][19], style: "cancel" },
            {
              text: p[3],
              style: "destructive",
              onPress: () => dismissReplies(true),
            },
          ]),
        )}
      {!idle &&
        tool(X, m[8], () => {
          current.current?.abort();
          if (phase === "listening") void finish(false);
        })}
    </View>
  );
  const title = reply.own
    ? [
        "Your translation",
        "Saját fordítás",
        "Tu traducción",
        "Votre traduction",
      ][ui]
    : reply.options && !reply.pinned
      ? [
          "Suggested replies",
          "Javasolt válaszok",
          "Respuestas sugeridas",
          "Réponses proposées",
        ][ui]
      : ["Pinned", "Rögzítve", "Fijada", "Épinglée"][ui];
  const toggleLabel = compact
    ? [
        "Expand replies",
        "Válaszok kibontása",
        "Ampliar respuestas",
        "Développer les réponses",
      ][ui]
    : [
        "Collapse replies",
        "Válaszok összecsukása",
        "Contraer respuestas",
        "Réduire les réponses",
      ][ui];
  const canToggle = idle && !hiddenControls;
  const header = (
    <View {...slide.panHandlers} style={{ gap: 4 }}>
      {!wide && !compact && (
        <View
          style={{
            backgroundColor: c.muted,
            borderRadius: 3,
            width: 38,
            height: 4,
            alignSelf: "center",
          }}
        />
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Pressable
          accessibilityRole="button"
          disabled={!canToggle}
          accessibilityState={{ expanded: !compact, disabled: !canToggle }}
          accessibilityLabel={
            toggleLabel + " · " + title + (compact ? " · " + reply.text : "")
          }
          onPress={onToggle}
          style={{
            flex: 1,
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
          }}
        >
          {canToggle &&
            (compact ? (
              <ChevronUp size={21} color={c.green} />
            ) : (
              <ChevronDown size={21} color={c.green} />
            ))}
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              numberOfLines={1}
              style={{
                fontSize: compact ? 13 : 16,
                fontWeight: "700",
                color: compact ? c.green : c.ink,
              }}
            >
              {title}
              {queue.length > 1 ? "  +" + (queue.length - 1) : ""}
            </Text>
            {compact ? (
              <Text numberOfLines={1} style={{ fontSize: 15, color: c.ink }}>
                {reply.text}
              </Text>
            ) : (
              options.length > 1 && (
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 12, color: c.muted }}
                >
                  ‹ {["Swipe for more", "Lapozz", "Desliza", "Balayez"][ui]} ·{" "}
                  {selected + 1}/{options.length} ›
                </Text>
              )
            )}
          </View>
        </Pressable>
        {compact && playback}
        {close}
      </View>
    </View>
  );
  const panel = {
    backgroundColor: c.surface,
    borderTopWidth: 2,
    borderTopColor: c.green,
  };
  if (compact)
    return (
      <View style={[panel, { paddingHorizontal: 12, paddingTop: 4 }]}>
        {header}
      </View>
    );
  return (
    <View
      {...swipe.panHandlers}
      style={{
        ...panel,
        paddingHorizontal: wide ? 12 : 16,
        paddingVertical: wide ? 6 : 8,
        flexDirection: wide ? "row" : "column",
        alignItems: wide ? "center" : "stretch",
        gap: wide ? 12 : 4,
      }}
    >
      {!wide && header}
      <ScrollView
        key={reply.language + reply.text}
        contentContainerStyle={{
          gap: wide ? 10 : 5,
          flexDirection: wide ? "row" : "column",
        }}
        style={{
          flexGrow: 0,
          ...(wide ? { flex: 1 } : {}),
          maxHeight: wide ? height * 0.35 : height * 0.34,
        }}
      >
        <View style={wide ? { flex: 1, gap: 2 } : { gap: 2 }}>
          {!reply.own && (
            <Text
              numberOfLines={1}
              style={{ color: c.muted, fontSize: 12, fontWeight: "600" }}
            >
              {reply.question || languageNames[ui][reply.language]}
            </Text>
          )}
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: c.green,
              fontSize:
                reply.text.length > 32 ? 18 : reply.own && !wide ? 24 : 20,
              fontWeight: "700",
            }}
          >
            {reply.text}
          </Text>
          {reply.hint && (
            <Text style={{ color: c.ink, fontSize: 15 }}>{reply.hint}</Text>
          )}
          {!showingMeaning && reply.meaning && (
            <Text style={{ color: c.muted, fontSize: 15 }}>
              {reply.meaning}
            </Text>
          )}
          {!!message && (
            <Text accessibilityLiveRegion="polite" style={{ color: c.ink }}>
              {message}
            </Text>
          )}
        </View>
        {showChoices && (
          <View
            style={{
              flexDirection: stacked ? "column" : "row",
              gap: 6,
              ...(wide ? { width: "43%" } : {}),
            }}
          >
            {choices.map((option, index) => (
              <Pressable
                key={option.text}
                accessibilityRole="button"
                accessibilityState={{ selected: reply.text === option.text }}
                onPress={() => choose(option, true)}
                style={{
                  ...(stacked ? {} : { flex: 1 }),
                  paddingVertical: 5,
                  justifyContent: "center",
                  minHeight: 44,
                  paddingHorizontal: 10,
                  borderRadius: 12,
                  backgroundColor: c.raised,
                  borderWidth: 1,
                  borderColor: reply.text === option.text ? c.green : c.line,
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: reply.text === option.text ? "600" : "400",
                    color: reply.text === option.text ? c.green : c.ink,
                  }}
                >
                  {page + index + 1} · {option.meaning}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
      {wide ? (
        <View style={{ width: queue.length > 1 ? "39%" : "33%", gap: 4 }}>
          {header}
          {!hiddenControls && controls}
        </View>
      ) : (
        !hiddenControls && controls
      )}
    </View>
  );
}
