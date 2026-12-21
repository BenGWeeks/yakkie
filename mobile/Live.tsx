import { MenuButton } from "./Navigation";
import { speakerColor } from "./appearance";
import { LanguagePair } from "./LanguagePair";
import { Jump, useScrollGap } from "./Jump";
import { Original } from "./Original";
import { Keyword } from "./Keyword";
import { serviceWarning } from "./serviceStatus";

import { style as replyStyle } from "./learning";
import { microphonePermission } from "./microphone";
import { useEffect, useRef, useState } from "react";
import {
  AppState,
  DeviceEventEmitter,
  NativeModules,
  Pressable,
  Text,
  View,
  FlatList,
  ActivityIndicator,
} from "react-native";

import * as Speech from "expo-speech";
import { File } from "expo-file-system";
import { Square, Volume2, AudioLines } from "lucide-react-native";
import { logLive, sendClip, testConnection, type Line } from "./clip";
import { copy, mic, codes, languageNames } from "./copy";
import { cleanTurn } from "./practice";
import { liveQueue, followTranscript } from "./liveQueue";
import type { Palette } from "./appearance";

export const liveCopy = [
  [
    "Listen",
    "Listening",
    "Stop",
    "Connecting…",
    "Finishing…",
    "Ask everyone first. Yakkie sends short audio clips to your private server for translation until you stop or leave the app.",
    "Say something",
    "Playback · mic paused",
    "Translation fell behind. Listening stopped.",
    "Latest",
    "Listening stopped. Check your connection in Settings.",
    "Speak to see translations here.",
  ],
  [
    "Figyelés",
    "Figyelek",
    "Leállítás",
    "Kapcsolódás…",
    "Befejezés…",
    "Mindenki beleegyezése szükséges. A leállításig vagy az alkalmazás elhagyásáig rövid hangrészleteket küldünk az átjáródra.",
    "Mondanék valamit",
    "Lejátszás · mikrofon szünetel",
    "A fordítás lemaradt. A figyelés leállt.",
    "Legújabb",
    "A figyelés leállt. Ellenőrizd a kapcsolatot a beállításokban.",
    "Beszélj a fordításhoz.",
  ],
  [
    "Escuchar",
    "Escuchando",
    "Parar",
    "Conectando…",
    "Terminando…",
    "Todos deben dar su consentimiento. Yakkie envía fragmentos de voz a tu pasarela hasta que pares o salgas de la aplicación.",
    "Decir algo",
    "Reproducción · micrófono en pausa",
    "La traducción se ha retrasado. Escucha detenida.",
    "Último",
    "Escucha detenida. Comprueba la conexión en ajustes.",
    "Habla para ver las traducciones.",
  ],
  [
    "Écouter",
    "Écoute",
    "Arrêter",
    "Connexion…",
    "Fin…",
    "Demandez le consentement de tous. Yakkie envoie de courts extraits à votre passerelle jusqu’à l’arrêt ou la sortie de l’application.",
    "Dire quelque chose",
    "Lecture · micro en pause",
    "La traduction a pris du retard. Écoute arrêtée.",
    "Dernier",
    "Écoute arrêtée. Vérifiez la connexion dans les réglages.",
    "Parlez pour voir les traductions.",
  ],
];
type Part = { uri: string; offset: number };
type Event = Part & { session: string; kind: string; value: number };
const native = NativeModules.YakkieGateway;
export const supportsLive = !!native?.startLive;
function dispose(part: Part) {
  try {
    const file = new File(part.uri);
    if (file.exists) file.delete();
  } catch {
    /* Cache may have been cleared by Android. */
  }
}
type Params = {
  background: boolean;

  ui: number;
  from: number;
  to: number;
  destination: number;
  base: string;
  token: string;
  certificate: string;
  publish: (lines: Line[], offset: number) => void;
  done: (reply: boolean) => void;
};
export function useLive(params: Params) {
  const [state, show] = useState<
    "off" | "connecting" | "listening" | "finishing"
  >("off");
  const [missed, setMissed] = useState(0);
  const [warning, warn] = useState("");
  const [count, progress] = useState(0);
  const [muted, mute] = useState(false);
  const current = useRef<{
    session: string;
    stop: (flush: boolean, reply?: boolean, reason?: string) => void;
  } | null>(null);
  const speaking = useRef(0);
  const { ui, base, token, certificate, from, to, destination, publish, done } =
    params;
  const l = liveCopy[ui];
  useEffect(() => warn(""), [base, token, certificate, ui]);
  useEffect(
    () => () => {
      current.current?.stop(false);
    },
    [],
  );
  async function start() {
    if (current.current) return;
    const session = String(Date.now());
    let closed = false,
      started = false,
      ending = false,
      replyAfter = false;
    warn("");
    show("connecting");
    setMissed(0);
    progress(0);
    mute(false);
    let drain: ReturnType<typeof setTimeout> | undefined;
    let failure: string | undefined;
    const queue = liveQueue(
      (part: Part, signal: AbortSignal) =>
        sendClip(
          part.uri,
          base,
          token,
          codes[from],
          codes[to],
          signal,
          certificate,
          ui === 0 && (from === -1 || from === 0) ? codes[destination] : "",
          true,
          replyStyle(),
        ),
      (lines: Line[], offset: number) => {
        const valid = cleanTurn(lines);
        if (valid.length) publish(valid, offset);
      },
      dispose,
      (_kind: string, code?: string) => {
        logLive("CONNECTION");
        stop(false, false, serviceWarning(code, ui));
      },
      progress,
      (why: string) => {
        logLive(why === "backlog" ? "BACKLOG" : "UPLOAD_SKIPPED");
        setMissed((n) => n + 1);
      },
    );
    const audio = DeviceEventEmitter.addListener("YakkieLive", (e: Event) => {
      if (e.session !== session) return;
      if (e.kind === "chunk") queue.add(e);
      if (e.kind === "error") {
        logLive("MIC_ERROR");
        stop(false, false, mic[ui][6]);
      }
      if (e.kind === "stopped") {
        if (!ending) {
          logLive("CAPTURE_ENDED");
          stop(
            false,
            false,
            [
              "Microphone stopped. Tap Listen to resume.",
              "A mikrofon leállt. A folytatáshoz koppints a Figyelés gombra.",
              "Micrófono detenido. Pulsa Escuchar para continuar.",
              "Micro arrêté. Appuyez sur Écouter pour reprendre.",
            ][ui],
          );
          return;
        }
        void queue.end().then(() => finish());
      }
    });
    let asking = false;
    const app = AppState.addEventListener("change", (s) => {
      if (s === "background" && !asking && !params.background && !ending) {
        logLive("BACKGROUND");
        stop(false);
      }
    });
    function finish(reason = failure) {
      if (closed) return;
      closed = true;
      clearTimeout(drain);
      app.remove();
      audio.remove();
      current.current = null;
      speaking.current++;
      void Speech.stop();
      show("off");
      mute(false);
      warn(reason || "");
      done(replyAfter && !reason && AppState.currentState === "active");
    }
    function stop(flush: boolean, reply = false, reason?: string) {
      if (closed) return;
      if (ending && flush) return;
      failure ||= reason;
      ending = true;
      replyAfter = reply;
      show("finishing");
      if (flush && started)
        drain = setTimeout(() => stop(false, false, l[10]), 8000);
      if (!flush || !started) {
        queue.cancel();
        if (started)
          void native
            .stopLive(session, false)
            .catch(() => {})
            .finally(() => finish(reason));
        else finish(reason);
      } else
        void native
          .stopLive(session, true)
          .catch(() => stop(false, false, mic[ui][6]));
    }
    current.current = { session, stop };
    try {
      await Speech.stop();
      if (closed) return;
      const result = await testConnection(base, token, certificate);
      if (result !== "OK") {
        stop(false, false, serviceWarning(result, ui));
        return;
      }
      if (closed) return;
      asking = true;
      const granted = await microphonePermission();
      asking = false;
      if (!granted) {
        stop(false, false, mic[ui][9]);
        return;
      }
      if (closed || AppState.currentState !== "active") {
        stop(false);
        return;
      }
      started = true;
      await native.startLive(
        session,
        params.background,
        l[1] +
          " · " +
          (languageNames[ui][from] || copy[ui][12]) +
          " · " +
          languageNames[ui][to],
        l[2],
      );
      if (!closed && !ending) show("listening");
    } catch {
      stop(false, false, mic[ui][6]);
    }
  }
  async function play(text: string, lang: number, slow = false) {
    const handle = current.current;
    if (!handle || state !== "listening") return;
    const id = ++speaking.current;
    const resume = () =>
      void setTimeout(() => {
        if (id !== speaking.current || current.current !== handle) return;
        void native
          .muteLive(handle.session, false)
          .then(() => mute(false))
          .catch(() => handle.stop(false, false, mic[ui][6]));
      }, 350);
    try {
      await native.muteLive(handle.session, true);
      if (id !== speaking.current || current.current !== handle) return;
      mute(true);
      await Speech.stop();
      if (id !== speaking.current || current.current !== handle) return;
      Speech.speak(text, {
        language: ["en-GB", "hu-HU", "es-ES", "fr-FR"][lang],
        rate: slow ? 0.63 : 0.86,
        onDone: resume,
        onStopped: resume,
        onError: resume,
      });
    } catch {
      resume();
    }
  }
  return {
    state,
    warning,
    warn,
    count,
    missed,
    muted,
    start,
    play,
    stop: (reply = false) =>
      current.current?.stop(state === "listening", reply),
  };
}
function Meter({ color }: { color: string }) {
  const [level, set] = useState(0);
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener("YakkieLive", (e: Event) => {
      if (e.kind === "level") set(e.value);
    });
    return () => sub.remove();
  }, []);
  return (
    <View
      style={{ height: 26, alignItems: "center", flexDirection: "row", gap: 3 }}
    >
      {[9, 16, 22, 12, 18].map((n) => (
        <View
          key={n}
          style={{
            height: 4 + n * level,
            width: 3,
            borderRadius: 3,
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}
export function LiveScreen({
  live,
  dictating,
  recording,
  seconds,
  destination,
  finish,
  openMenu,
  learn,
  label,
  lines,
  colors: c,
  ui,
  from,
  to,
}: {
  live: ReturnType<typeof useLive>;
  dictating: boolean;
  recording: boolean;
  seconds: number;
  destination: number;
  finish: (send: boolean) => Promise<void>;
  openMenu: () => void;
  learn: (word: string, lang: number) => void;
  label: (id: number) => string;
  lines: Line[];
  colors: Palette;
  ui: number;
  from: number;
  to: number;
}) {
  const l = liveCopy[ui],
    list = useRef<FlatList<Line>>(null),
    [held, hold] = useState<Line[] | null>(null);
  const gap = useScrollGap();
  const follow = held === null;
  const ready = live.state === "listening";
  const status =
    live.state === "connecting"
      ? l[3]
      : live.state === "finishing"
        ? l[4]
        : live.muted
          ? l[7]
          : l[1];
  const contentHeight = useRef(0),
    viewport = useRef(0);

  const following = useRef(true),
    drag = useRef<number | null>(null);
  function followNow(value: boolean) {
    if (following.current === value) return;
    following.current = value;
    // Keep a stable window even when the 160-line live buffer rolls over.
    hold(value ? null : lines);
  }
  function latest() {
    requestAnimationFrame(() => {
      if (following.current && drag.current === null)
        list.current?.scrollToOffset({
          offset: Math.max(0, contentHeight.current - viewport.current),
          animated: false,
        });
    });
  }
  useEffect(() => {
    latest();
  }, [lines, follow]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        drag.current = null;
        latest();
      }
    });
    return () => sub.remove();
  }, []);
  return (
    <View style={{ flex: 1, paddingHorizontal: 16 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 54,
          borderBottomWidth: 1,
          borderColor: c.line,
          marginBottom: 8,
        }}
      >
        {dictating ? (
          <>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.green, fontWeight: "700" }}>
                {recording
                  ? [
                      "Recording your words",
                      "Hangfelvétel",
                      "Grabando tu voz",
                      "Enregistrement",
                    ][ui] +
                    " · 0:" +
                    String(seconds).padStart(2, "0")
                  : copy[ui][20]}
              </Text>
              <LanguagePair
                color={c.muted}
                from={languageNames[ui][ui]}
                to={languageNames[ui][destination]}
              />
            </View>
            {recording ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void finish(false)}
                  style={{ minHeight: 44, justifyContent: "center" }}
                >
                  <Text style={{ color: c.ink }}>{copy[ui][19]}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void finish(true)}
                  style={{
                    backgroundColor: c.accent,
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderRadius: 14,
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontWeight: "700", color: c.onAccent }}>
                    {mic[ui][3]}
                  </Text>
                </Pressable>
              </>
            ) : (
              <ActivityIndicator color={c.green} />
            )}
          </>
        ) : (
          <>
            <MenuButton ui={ui} colors={c} open={openMenu} />
            {ready && !live.muted ? (
              <Meter color={c.green} />
            ) : (
              <AudioLines size={20} color={c.muted} />
            )}
            <View style={{ flex: 1 }}>
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: ready && !live.muted ? c.green : c.ink,
                }}
              >
                {status}
              </Text>
              <LanguagePair
                color={c.muted}
                from={languageNames[ui][from] || copy[ui][12]}
                to={languageNames[ui][to]}
              />
            </View>
            {!!live.count && (
              <View>
                <ActivityIndicator color={c.green} />
                <Text style={{ color: c.muted, textAlign: "center" }}>
                  {live.count}
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => live.stop()}
              style={{
                paddingHorizontal: 12,
                minHeight: 44,
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 5,
                borderRadius: 14,
                backgroundColor: c.accent,
              }}
            >
              <Square size={16} color={c.onAccent} />
              <Text style={{ color: c.onAccent, fontWeight: "700" }}>
                {live.state === "finishing" ? copy[ui][19] : l[2]}
              </Text>
            </Pressable>
          </>
        )}
      </View>
      {live.missed > 0 && (
        <Text style={{ fontSize: 12, color: c.muted }}>
          {
            [
              "Missed clips",
              "Kimaradt részletek",
              "Fragmentos omitidos",
              "Extraits manqués",
            ][ui]
          }{" "}
          · {live.missed}
        </Text>
      )}
      <FlatList
        ref={list}
        style={{ flex: 1 }}
        data={held ?? lines}
        keyExtractor={(line, i) => String(line.start) + "-" + i}
        onScrollBeginDrag={({ nativeEvent: e }) => {
          drag.current = e.contentOffset.y;
        }}
        onScroll={(event) => {
          gap.events.onScroll(event);
          const e = event.nativeEvent;
          if (drag.current === null) return;
          const next = followTranscript(
            following.current,
            drag.current,
            e.contentOffset.y,
            e.contentSize.height -
              e.layoutMeasurement.height -
              e.contentOffset.y,
          );
          if (next !== following.current) followNow(next);
        }}
        onScrollEndDrag={({ nativeEvent: e }) => {
          followNow(
            followTranscript(
              following.current,
              drag.current,
              e.contentOffset.y,
              e.contentSize.height -
                e.layoutMeasurement.height -
                e.contentOffset.y,
            ),
          );
          drag.current = null;
          latest();
        }}
        onMomentumScrollEnd={({ nativeEvent: e }) => {
          if (
            e.contentSize.height -
              e.layoutMeasurement.height -
              e.contentOffset.y <=
            12
          )
            followNow(true);
          latest();
        }}
        scrollEventThrottle={32}
        onContentSizeChange={(_, height) => {
          gap.events.onContentSizeChange(_, height);
          contentHeight.current = height;
          latest();
        }}
        onLayout={(event) => {
          gap.events.onLayout(event);
          viewport.current = event.nativeEvent.layout.height;
          latest();
        }}
        ListEmptyComponent={
          <Text
            style={{ color: c.muted, textAlign: "center", paddingVertical: 24 }}
          >
            {l[11]}
          </Text>
        }
        renderItem={({ item }) => (
          <View
            style={{
              backgroundColor: c.surface,
              padding: 14,
              borderRadius: 16,
              marginVertical: 6,
              borderLeftWidth: 3,
              borderLeftColor: speakerColor(c, item.id),
              borderTopLeftRadius: 5,
              borderBottomLeftRadius: 5,
              gap: 6,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 7 }}
            >
              <View
                style={{
                  backgroundColor: speakerColor(c, item.id),
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                }}
              />
              <Text
                style={{
                  color: speakerColor(c, item.id),
                  flex: 1,
                  fontSize: 13,
                  fontWeight: "700",
                }}
              >
                {label(item.id)}
              </Text>
              <Text style={{ fontSize: 12, color: c.muted }}>
                {Math.floor(item.start / 60)}:
                {String(Math.floor(item.start) % 60).padStart(2, "0")}
              </Text>
            </View>
            {item.text.trim() === item.translation?.trim() ? (
              <Text style={{ color: c.muted, fontSize: 15 }}>
                {["Original", "Eredeti", "Original", "Original"][ui]}
              </Text>
            ) : (
              <Original
                line={item}
                from={from}
                ui={ui}
                colors={c}
                play={live.play}
                live
              />
            )}
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Text
                style={{
                  flex: 1,
                  fontWeight: "600",
                  fontSize: 21,
                  color: c.ink,
                }}
              >
                {item.translation}
              </Text>
              {item.translation && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={mic[ui][4]}
                  style={{
                    height: 44,
                    width: 44,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  onPress={() =>
                    void live.play(
                      item.translation!,
                      item.reply ? codes.indexOf(item.reply) : to,
                    )
                  }
                >
                  <Volume2 size={20} color={c.green} />
                </Pressable>
              )}
            </View>
            <Keyword
              learn={learn}
              line={item}
              from={from}
              ui={ui}
              colors={c}
              play={live.play}
            />
          </View>
        )}
      />
      {(!follow || gap.below) && (
        <Jump
          ui={ui}
          colors={c}
          onPress={() => {
            drag.current = null;
            followNow(true);
            latest();
          }}
        />
      )}
    </View>
  );
}
