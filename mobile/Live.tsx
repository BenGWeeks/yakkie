import { stats } from "./speechStats";
import { localSession, modelError, onDevice, type Mode } from "./deviceSpeech";
import { recognizer } from "./recognition";
import { hear, stopHear } from "./Headphones";
import { TextInput } from "react-native";
import { UserRoundPen, Check, X as CancelName } from "lucide-react-native";
import type { AudioRecorder } from "expo-audio";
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
  useWindowDimensions,
  AppState,
  DeviceEventEmitter,
  NativeModules,
  Pressable,
  Text,
  View,
  FlatList,
  type NativeScrollEvent,
  ActivityIndicator,
} from "react-native";

import * as Speech from "./speech";
import { File } from "expo-file-system";
import {
  Square,
  Volume2,
  AudioLines,
  Languages,
  Mic,
  MicOff,
} from "lucide-react-native";
import {
  logDevice,
  logLive,
  sendClip,
  testConnection,
  type Line,
} from "./clip";
import { copy, mic, codes, languageNames } from "./copy";
import { cleanTurn } from "./practice";
import {
  liveQueue,
  livePcm,
  transcriptMode,
  hasMoreBelow,
  listeningHealth,
} from "./liveQueue";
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
type Part = {
  queuedAt: number;
  durationMs: number;
  uri: string;
  offset: number;
  group?: string[];
};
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
  recognition: Mode;
  background: boolean;

  ui: number;
  from: number;
  to: number;
  destination: number;
  base: string;
  token: string;
  certificate: string;
  publish: (lines: Line[], offset: number, session: string) => void;
  done: (reply: boolean) => void;
};
const healthText = {
  MIC_STALLED: [
    "Mic stalled · Stop and restart",
    "A mikrofon leállt · Indítsd újra",
    "Micrófono bloqueado · Reinicia",
    "Micro bloqué · Relancer",
  ],
  SLOW_CLIP: [
    "Waiting for gateway",
    "Várakozás az átjáróra",
    "Esperando al servidor",
    "En attente du serveur",
  ],
  QUEUED: ["Catching up", "Felzárkózás", "En cola", "En attente"],
  PROCESSING: ["Processing", "Feldolgozás", "Procesando", "Traitement"],
  NO_SPEECH: [
    "No speech detected",
    "Nincs észlelt beszéd",
    "Sin voz detectada",
    "Aucune parole détectée",
  ],
};
export function useLive(params: Params) {
  const [state, show] = useState<
    "off" | "connecting" | "listening" | "finishing"
  >("off");
  const [missed, setMissed] = useState(0);
  const [warning, warn] = useState("");
  const [voiceRequested, requestVoice] = useState(false);
  const [modelName, setModelName] = useState("");
  const [local, setLocal] = useState(false);
  const [count, progress] = useState(0);
  const [muted, mute] = useState(false);
  const [health, setHealth] =
    useState<ReturnType<typeof listeningHealth>>("LISTENING");
  const activity = useRef<{
    frame: number;
    clip: number;
    sending: number | null;
  }>({ frame: 0, clip: 0, sending: null });
  useEffect(() => {
    if (state !== "listening" || muted) return;
    function check() {
      const { frame, clip, sending } = activity.current;
      setHealth(listeningHealth(Date.now(), frame, clip, sending, count));
    }
    const timer = setInterval(check, 1000);
    return () => clearInterval(timer);
  }, [state, muted, count]);
  useEffect(() => {
    if (
      state === "listening" &&
      !muted &&
      (health === "MIC_STALLED" ||
        health === "SLOW_CLIP" ||
        health === "NO_SPEECH")
    )
      logLive(health);
  }, [health, state, muted]);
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
    setHealth("LISTENING");
    mute(false);
    let drain: ReturnType<typeof setTimeout> | undefined;
    let failure: string | undefined;
    const offline = localSession();
    setModelName(offline.modelName);
    const track = stats.session();
    const source = () => (device ? offline.modelName : "Gateway");
    let device = params.recognition === "device";
    setLocal(device);
    const route = recognizer(
      params.recognition,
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
      async (part: Part, signal: AbortSignal) => {
        const began = Date.now();
        try {
          const lines = await offline.run(
            part.group
              ? livePcm(
                  await Promise.all(
                    part.group.map((uri) => new File(uri).bytes()),
                  ),
                )
              : part.uri,
            codes[from],
            codes[to],
            signal,
          );
          logDevice(lines.length ? "OK" : "NO_AUDIO", Date.now() - began);
          return lines;
        } catch {
          logDevice("ERROR", Date.now() - began);
          throw Error("Model");
        }
      },
      () => {
        logLive("FALLBACK");
        device = true;
        setLocal(true);
      },
    );
    const queue = liveQueue(
      async (part: Part, signal: AbortSignal, batch: Part[]) => {
        activity.current.sending = Date.now();
        const start = performance.now();
        try {
          const result = await route.run(
            batch.length > 1
              ? { ...part, group: batch.map((x) => x.uri) }
              : part,
            signal,
          );
          const end = performance.now();
          if (!closed && !signal.aborted)
            track(source(), {
              count: batch.length,
              elapsed: end - start,
              duration: batch.reduce((n, x) => n + x.durationMs, 0),
              delay: batch.reduce((n, x) => n + end - x.queuedAt, 0),
            });
          return result;
        } finally {
          if (!closed) activity.current.sending = null;
        }
      },
      (lines: Line[], offset: number) => {
        const valid = cleanTurn(lines);
        if (valid.length) publish(valid, offset, session);
        else logLive("NO_TRANSCRIPT");
      },
      dispose,
      (_kind: string, code?: string) => {
        if (!device) logLive("CONNECTION");
        stop(false, false, device ? modelError[ui] : serviceWarning(code, ui));
      },
      (count: number, waiting: number) => {
        progress(count);
        if (waiting && !closed) track(source(), { waiting });
      },
      (why: string) => {
        track(source(), { missed: 1 });
        logLive(why === "backlog" ? "BACKLOG" : "UPLOAD_SKIPPED");
        setMissed((n) => n + 1);
      },
      () => device,
    );
    const audio = DeviceEventEmitter.addListener("YakkieLive", (e: Event) => {
      if (e.session !== session) return;
      if (e.kind === "level") activity.current.frame = Date.now();
      if (e.kind === "chunk") {
        activity.current.clip = Date.now();
        queue.add({ ...e, queuedAt: performance.now() });
      }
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
      if (started) logLive("STOP");
      offline.close();
      clearTimeout(drain);
      app.remove();
      audio.remove();
      current.current = null;
      speaking.current++;
      stopHear();
      void Speech.stop();
      requestVoice(false);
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
      requestVoice(reply);
      show("finishing");
      if (flush && started)
        drain = setTimeout(
          () => stop(false, false, l[10]),
          device ? 90000 : 8000,
        );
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
      const result = device
        ? "OK"
        : await testConnection(base, token, certificate);
      if (closed) return;
      if (result !== "OK" && !route.fallback(result)) {
        stop(false, false, serviceWarning(result, ui));
        return;
      }
      if (closed) return;
      if (device) {
        try {
          await offline.prepare();
        } catch {
          stop(false, false, modelError[ui]);
          return;
        }
        if (closed) return;
      }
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
      activity.current = { frame: Date.now(), clip: Date.now(), sending: null };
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
      if (!closed && !ending) {
        logLive("START");
        show("listening");
      }
    } catch {
      stop(false, false, mic[ui][6]);
    }
  }
  async function play(
    text: string,
    lang: number,
    slow = false,
    headset = false,
  ) {
    const handle = current.current;
    if (!handle || state !== "listening") return;
    const id = ++speaking.current;
    const resume = () =>
      void setTimeout(() => {
        if (id !== speaking.current || current.current !== handle) return;
        void native
          .muteLive(handle.session, false)
          .then(() => {
            if (current.current !== handle) return;
            activity.current.frame = activity.current.clip = Date.now();
            setHealth("LISTENING");
            mute(false);
          })
          .catch(() => handle.stop(false, false, mic[ui][6]));
      }, 350);
    try {
      await native.muteLive(handle.session, true);
      if (id !== speaking.current || current.current !== handle) return;
      mute(true);
      await Speech.stop();
      if (id !== speaking.current || current.current !== handle) return;
      stopHear();
      if (headset) {
        await hear(text, lang);
        resume();
        return;
      }
      Speech.speak(text, lang, slow, ui, resume);
    } catch {
      resume();
      if (headset) throw Error("Headphones");
    }
  }
  return {
    hearReply: (text: string, language: number) =>
      play(text, language, true, true),
    state,
    warning,
    warn,
    count,
    health,
    waitingForMic: voiceRequested && state === "finishing",
    onPhone: local,
    modelName,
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
function VoiceWave({
  recorder,
  color,
}: {
  recorder: AudioRecorder;
  color: string;
}) {
  const [levels, set] = useState<number[]>(() => Array(34).fill(0));
  useEffect(() => {
    const timer = setInterval(() => {
      try {
        const db = recorder.getStatus().metering;
        if (db !== undefined && Number.isFinite(db))
          set((samples) => [
            ...samples.slice(1),
            Math.max(0, Math.min(1, (db + 60) / 55)),
          ]);
      } catch {
        clearInterval(timer);
      }
    }, 90);
    return () => clearInterval(timer);
  }, [recorder]);
  return (
    <View
      accessible={false}
      style={{ height: 40, flexDirection: "row", alignItems: "center", gap: 4 }}
    >
      {levels.map((v, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 4 + 36 * v,
            backgroundColor: color,
            borderRadius: 5,
          }}
        />
      ))}
    </View>
  );
}
const cardMargin = 3;

export function LiveScreen({
  live,
  dictating,
  recording,
  seconds,
  destination,
  finish,
  openMenu,
  onLanguages,
  recorder,
  learn,
  label,
  rename,
  savedName,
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
  onLanguages: () => void;
  recorder: AudioRecorder;
  learn: (word: string, lang: number) => void;
  label: (line: Line) => string;
  rename: (line: Line, value: string) => void;
  savedName: (line: Line) => string;
  lines: Line[];
  colors: Palette;
  ui: number;
  from: number;
  to: number;
}) {
  const [edit, setEdit] = useState<Line | null>(null);
  const [name, setName] = useState("");
  const l = liveCopy[ui],
    list = useRef<FlatList<Line>>(null),
    [held, hold] = useState<Line[] | null>(null);
  const gap = useScrollGap(cardMargin);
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

  const mode = useRef("following");
  const frame = useRef<number | null>(null);
  const quiet = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touching = useRef(false);
  const offset = useRef(0);
  function cancelMotion() {
    clearTimeout(quiet.current);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }
  function latest() {
    if (
      mode.current !== "following" ||
      touching.current ||
      frame.current !== null
    )
      return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      if (mode.current !== "following" || touching.current) return;
      const target = Math.max(0, contentHeight.current - viewport.current);
      if (Math.abs(target - offset.current) > 1)
        list.current?.scrollToOffset({ offset: target, animated: false });
    });
  }
  function scrollAction(action: string, e?: NativeScrollEvent) {
    cancelMotion();
    if (e) offset.current = e.contentOffset.y;
    const below = hasMoreBelow(
      e?.contentSize.height ?? contentHeight.current,
      e?.layoutMeasurement.height ?? viewport.current,
      offset.current,
      cardMargin,
    );
    const before = mode.current;
    mode.current = transcriptMode(before, action, below);
    if (mode.current === "following") {
      if (before !== "following") hold(null);
      if (action === "jump" || before !== "following") latest();
    } else if (before === "following") {
      hold(lines);
    }
    // Android may send momentum begin after the finger has lifted.
    if (mode.current === "settling")
      quiet.current = setTimeout(() => scrollAction("quiet"), 120);
  }
  useEffect(() => {
    if (follow) latest();
  }, [lines, follow]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") latest();
      else {
        touching.current = false;
        cancelMotion();
        mode.current = transcriptMode(mode.current, "interrupt");
      }
    });
    return () => {
      sub.remove();
      cancelMotion();
    };
  }, []);
  const { height, width } = useWindowDimensions();
  const short = height < 490;
  const singleRow = short || width >= 360;
  const active = ready && !live.muted && !dictating;
  const compactStatus = dictating
    ? ["Paused", "Szünet", "En pausa", "En pause"][ui]
    : status;
  const languagesButton = (
    <Pressable
      accessibilityRole="button"
      disabled={dictating}
      accessibilityLabel={
        [
          "Translation languages",
          "Fordítási nyelvek",
          "Idiomas de traducción",
          "Langues de traduction",
        ][ui]
      }
      onPress={onLanguages}
      style={{
        height: 44,
        width: 44,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Languages size={22} color={dictating ? c.muted : c.ink} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingHorizontal: 14 }}>
        {!singleRow && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              minHeight: 48,
            }}
          >
            {!dictating && <MenuButton ui={ui} colors={c} open={openMenu} />}
            <Text
              style={{ flex: 1, fontSize: 21, fontWeight: "700", color: c.ink }}
            >
              {copy[ui][0]}
            </Text>
            {!dictating && languagesButton}
          </View>
        )}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            minHeight: 46,
            borderBottomWidth: 1,
            borderColor: c.line,
            marginBottom: 4,
          }}
        >
          {singleRow && !dictating && (
            <MenuButton ui={ui} colors={c} open={openMenu} />
          )}
          {active ? (
            <Meter color={c.green} />
          ) : dictating ? (
            <MicOff color={c.muted} size={19} />
          ) : (
            <AudioLines size={19} color={c.muted} />
          )}
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
            }}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={{
                fontSize: 15,
                fontWeight: "700",
                flexShrink: 1,
                color: active ? c.green : c.ink,
              }}
            >
              {active && live.count === 1 && live.health === "PROCESSING"
                ? healthText.PROCESSING[ui]
                : compactStatus}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={dictating}
              onPress={onLanguages}
              accessibilityLabel={
                (languageNames[ui][from] || copy[ui][12]) +
                " · " +
                languageNames[ui][to]
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                minHeight: 44,
              }}
            >
              <LanguagePair
                from={codes[from]?.toUpperCase() || copy[ui][12]}
                to={codes[to].toUpperCase()}
                color={c.muted}
              />
            </Pressable>
          </View>
          {singleRow && !dictating && width > 520 && languagesButton}
          {!dictating && (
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
          )}
        </View>
        {live.onPhone && ready && (
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {onDevice[ui]} · Whisper {live.modelName}
            {to !== 0
              ? [
                  " · Transcript only",
                  " · Csak átirat",
                  " · Solo transcripción",
                  " · Transcription seule",
                ][ui]
              : ""}
          </Text>
        )}
        {active &&
          live.health !== "LISTENING" &&
          live.health !== "PROCESSING" && (
            <Text
              accessibilityLiveRegion="polite"
              style={{
                fontSize: 13,
                color: live.health === "QUEUED" ? c.muted : "#C58424",
              }}
            >
              {live.onPhone && live.health === "SLOW_CLIP"
                ? (live.count > 1 ? healthText.QUEUED : healthText.PROCESSING)[
                    ui
                  ]
                : healthText[live.health][ui]}
              {live.count > 1 ? " · " + live.count : ""}
            </Text>
          )}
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
        {edit !== null && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              paddingHorizontal: 12,
            }}
          >
            <TextInput
              autoFocus
              maxLength={40}
              style={{
                flex: 1,
                backgroundColor: c.raised,
                color: c.ink,
                padding: 12,
                borderRadius: 12,
              }}
              value={name}
              onChangeText={setName}
              accessibilityLabel={copy[ui][3]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy[ui][4]}
              style={{ padding: 12 }}
              onPress={() => {
                rename(edit, name);
                setEdit(null);
              }}
            >
              <Check size={20} color={c.green} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy[ui][19]}
              style={{ padding: 12 }}
              onPress={() => setEdit(null)}
            >
              <CancelName size={20} color={c.muted} />
            </Pressable>
          </View>
        )}
        <FlatList
          ref={list}
          style={{ flex: 1 }}
          data={held ?? lines}
          keyExtractor={(line, i) => line.rowKey ?? "initial-" + i}
          onTouchStart={() => {
            touching.current = true;
            cancelMotion();
          }}
          onTouchEnd={() => {
            touching.current = false;
            if (mode.current === "following") latest();
            else if (mode.current === "settling") scrollAction("touchEnd");
          }}
          onTouchCancel={() => {
            touching.current = false;
          }}
          onScrollBeginDrag={() => scrollAction("drag")}
          onScroll={(event) => {
            gap.events.onScroll(event);
            offset.current = event.nativeEvent.contentOffset.y;
            if (mode.current === "settling")
              scrollAction("motion", event.nativeEvent);
          }}
          onScrollEndDrag={(event) => {
            touching.current = false;
            gap.events.onScrollEndDrag(event);
            scrollAction("release", event.nativeEvent);
          }}
          onMomentumScrollBegin={() => scrollAction("fling")}
          onMomentumScrollEnd={(event) => {
            gap.events.onMomentumScrollEnd(event);
            scrollAction("settle", event.nativeEvent);
          }}
          scrollEventThrottle={gap.events.scrollEventThrottle}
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
              style={{
                color: c.muted,
                textAlign: "center",
                paddingVertical: 24,
              }}
            >
              {l[11]}
            </Text>
          }
          renderItem={({ item }) => (
            <View
              style={{
                backgroundColor: c.surface,
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 14,
                marginVertical: cardMargin,
                borderLeftWidth: 3,
                borderLeftColor: speakerColor(c, item.solo ? -1 : item.id),
                borderTopLeftRadius: 5,
                borderBottomLeftRadius: 5,
                gap: 2,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 7 }}
              >
                <View
                  style={{
                    backgroundColor: speakerColor(c, item.solo ? -1 : item.id),
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                  }}
                />
                <Text
                  style={{
                    color: speakerColor(c, item.solo ? -1 : item.id),
                    flex: 1,
                    fontSize: 13,
                    fontWeight: "700",
                  }}
                >
                  {label(item)}
                </Text>
                {item.id >= 0 && !dictating && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={copy[ui][3] + " · " + label(item)}
                    style={{ padding: 10 }}
                    onPress={() => {
                      setEdit(item);
                      setName(savedName(item));
                    }}
                  >
                    <UserRoundPen size={17} color={c.muted} />
                  </Pressable>
                )}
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
                />
              )}
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Text
                  style={{
                    flex: 1,
                    fontWeight: "600",
                    fontSize: 20,
                    color: c.green,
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
                ui={ui}
                colors={c}
                play={live.play}
              />
            </View>
          )}
        />
        {held && (gap.below || held !== lines) && (
          <Jump
            ui={ui}
            colors={c}
            onPress={() => {
              touching.current = false;
              scrollAction("jump");
            }}
          />
        )}
      </View>
      {dictating && (
        <View
          style={{
            backgroundColor: c.surface,
            borderTopColor: c.green,
            borderTopWidth: 2,
            paddingHorizontal: 16,
            paddingVertical: short ? 6 : 14,
            gap: 10,
            flexDirection: short && width > 530 ? "row" : "column",
          }}
        >
          <View style={{ flex: short && width > 530 ? 1 : undefined, gap: 10 }}>
            {!short && (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <Text
                  style={{
                    color: c.ink,
                    fontSize: 19,
                    fontWeight: "700",
                    flex: 1,
                  }}
                >
                  {l[6]}
                </Text>
                <LanguagePair
                  color={c.muted}
                  from={codes[ui].toUpperCase()}
                  to={codes[destination].toUpperCase()}
                />
              </View>
            )}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                minHeight: 30,
              }}
            >
              {recording ? (
                <Mic size={20} color={c.green} />
              ) : (
                <ActivityIndicator color={c.green} />
              )}
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  color: c.ink,
                  fontWeight: "600",
                  flex: 1,
                  fontSize: 16,
                }}
              >
                {recording
                  ? [
                      "Listening to you…",
                      "Hallgatlak…",
                      "Te escucho…",
                      "Je vous écoute…",
                    ][ui]
                  : copy[ui][20]}
              </Text>
              {recording && (
                <Text style={{ color: c.muted, fontVariant: ["tabular-nums"] }}>
                  0:{String(seconds).padStart(2, "0")}
                </Text>
              )}
            </View>
            {recording && !short && (
              <VoiceWave color={c.green} recorder={recorder} />
            )}
          </View>
          {recording && (
            <View
              style={{
                flex: short && width > 530 ? 1 : undefined,
                flexDirection: "row",
                gap: 10,
              }}
            >
              {[false, true].map((send) => (
                <Pressable
                  key={String(send)}
                  accessibilityRole="button"
                  onPress={() => void finish(send)}
                  style={{
                    flex: 1,
                    backgroundColor: send ? c.accent : c.raised,
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: 46,
                    padding: 6,
                    borderRadius: 14,
                  }}
                >
                  <Text
                    style={{
                      fontWeight: "700",
                      color: send ? c.onAccent : c.ink,
                      textAlign: "center",
                    }}
                  >
                    {copy[ui][send ? 14 : 19]}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
