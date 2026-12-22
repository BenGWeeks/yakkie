import { voiceError, voiceTranslation, voiceMessage } from "./voiceReply";
import { captureTime } from "./liveQueue";
import { logVoice, logSetting } from "./clip";
import { RecognitionSettings } from "./RecognitionSettings";
import { localSession, readMode, localConsent } from "./deviceSpeech";
import { clipSpeakers, speakerKey, freeSpeaker } from "./segments";
import { Composer, typeLabel } from "./Composer";
import { Keyboard as TypeIcon } from "lucide-react-native";
import Home from "./Home";
import Warning from "./Warning";
import { Modal, PanResponder } from "react-native";
import { serviceWarning } from "./serviceStatus";
import { hear, heard } from "./heard";
import { Drawer, MenuButton, Learn, type Tab } from "./Navigation";
import { BackHandler } from "react-native";
import { phrasePair } from "./phrasePair";
import { LanguagePair } from "./LanguagePair";
import { Jump, useScrollGap } from "./Jump";
import { Original } from "./Original";
import { withTips } from "./vocabulary";
import { Keyword } from "./Keyword";
import { SignIn } from "./SignIn";
import { Pair } from "./Pair";
import { setupLink, setupFile, pairLink } from "./setupLink";
import { Linking, PermissionsAndroid, Platform } from "react-native";
import { useConnection } from "./connection";
import { useDialog } from "./Dialog";
import {
  learningEnabled,
  remember,
  resetStyle,
  style as replyStyle,
} from "./learning";
import { rank } from "./stylePreferences";
import {
  relevantOptions,
  dismissalHistory,
  advanceReplies,
  isQuestion,
  conversationReplies,
} from "./practice";
import { microphonePermission } from "./microphone";
import { useLive, LiveScreen, supportsLive, liveCopy } from "./Live";
import { Diagnostics } from "./Diagnostics";
import { PracticeBar, prompts, type Reply } from "./PracticeBar";
import { pinFirst, hungarianGuide, questionReplies } from "./practice";
import yak from "./assets/yak.png";
import { Image, StatusBar, ActivityIndicator } from "react-native";
import { useAppearance, speakerColor, type Palette } from "./appearance";
import { Phrases } from "./Phrases";
import {
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { File, Paths } from "expo-file-system";
import * as Speech from "./speech";
import { AppState } from "react-native";
import { useEffect, useEffectEvent } from "react";
import { logDevice, sendClip, gatewayUrl } from "./clip";
import { mic } from "./copy";
import { useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  Switch,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  BookOpen,
  ArrowLeft,
  ArrowRight,
  Sun,
  Moon,
  ChevronDown,
  ArrowLeftRight,
  Volume2,
  Mic,
  X,
  AudioLines,
  UserRoundPen,
  Square,
  Languages,
  Pin,
  Trash2,
} from "lucide-react-native";
import { getDocumentAsync } from "expo-document-picker";
import { copy, codes, languageNames, examples } from "./copy";
import {
  GatewaySummary,
  Fold,
  ServiceChoice,
  AppLanguage,
} from "./ServiceChoice";
import { type Line } from "./clip";
function demo(i: number) {
  return examples[i].map((text, j) => ({
    text,
    language: codes[i],
    id: j % 2,
    start: j * 3,
  }));
}
function readLanguage(key: string) {
  try {
    return Math.max(
      0,
      codes.indexOf(new File(Paths.document, key + ".txt").textSync()),
    );
  } catch {
    return 0;
  }
}
function saveLanguage(key: string, language: number) {
  try {
    new File(Paths.document, key + ".txt").write(codes[language]);
  } catch {
    /* In-memory preference still applies. */
  }
}
export default function App() {
  const { width, height, fontScale } = useWindowDimensions();
  const [cardWidth, measureCard] = useState(0);
  const stacked = cardWidth > 0 && cardWidth / fontScale < 278;
  const { ask, render } = useDialog();
  const [learning, enable] = useState(learningEnabled);
  const learnLabels = [
    "Learn my reply style",
    "Válaszstílus tanulása",
    "Aprender mi estilo",
    "Apprendre mon style",
  ];
  const landscape = width > height;
  const split = landscape && width >= 600;
  const agreed = useRef(false);
  const [recognition, setRecognition] = useState(readMode);
  const [background, setBackground] = useState(() => {
    if (!supportsLive || Platform.OS !== "android") return false;
    try {
      const file = new File(Paths.document, "background-listening.txt");
      return file.exists && file.textSync() === "enabled";
    } catch {
      return false;
    }
  });
  const backgroundTitle = [
    "Keep listening in other apps",
    "Hallgatás más alkalmazásokban",
    "Seguir escuchando en otras apps",
    "Écouter dans les autres applis",
  ];
  const backgroundInfo = [
    "Ask everyone first. Speech goes to your private gateway even when you switch apps or lock the screen. Stop from the notification.",
    "Előbb kérj mindenkitől engedélyt. A beszéd alkalmazásváltás és képernyőzár után is a saját szerveredre kerül. Leállítás az értesítésből.",
    "Pide permiso a todos. El audio se envía a tu servidor aunque cambies de app o bloquees la pantalla. Detén la escucha desde la notificación.",
    "Demandez l’accord de tous. Le son est envoyé à votre serveur même si vous changez d’appli ou verrouillez l’écran. Arrêtez l’écoute depuis la notification.",
  ];

  const [voiceFailure, setVoiceFailure] = useState("");

  const [inlineReply, setInlineReply] = useState(false);
  const resumeRoom = useRef(false);
  const [ui, U] = useState(() => readLanguage("interface")),
    [from, F] = useState(() => {
      try {
        return codes.indexOf(
          new File(Paths.document, "spoken-language.txt").textSync(),
        );
      } catch {
        return -1;
      }
    }),
    [to, T] = useState(() => readLanguage("target")),
    [tab, selectTab] = useState<Tab>("home");
  const [typing, setTyping] = useState(false);
  const [practising, block] = useState(false);
  const settings = tab === "settings";
  const [drawer, showDrawer] = useState(false);
  const [focus, setFocus] = useState<{ word: string; lang: number }>();
  function learnWord(word: string, lang: number) {
    setFocus({ word, lang });
    selectTab("learn");
  }
  function openMenu() {
    setFocus(undefined);
    showDrawer(true);
  }

  useEffect(() => {
    if (tab === "home" || (tab === "live" && (inlineReply || practising)))
      return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (typing) {
        setTyping(false);
        return true;
      }
      selectTab(tab === "live" ? "home" : "live");
      return true;
    });
    return () => listener.remove();
  }, [tab, inlineReply, practising, typing]);
  const [lines, L] = useState<Line[]>([]),
    [sample, D] = useState(false);
  const clipNumber = useRef(0);
  const [names, N] = useState<Record<string, string>>({}),
    [editing, E] = useState(-1),
    [name, A] = useState("");
  const [busy, B] = useState(false),
    [error, H] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const t = copy[ui];
  const [dismissals] = useState(dismissalHistory);
  const [collapsed, setCollapsed] = useState(false);
  const [queue, changeQueue] = useState<Reply[]>([]);

  const transcriptPadding = landscape ? 6 : 40;
  const gap = useScrollGap(transcriptPadding);
  const outer = useRef<React.ComponentRef<typeof ScrollView>>(null);
  function configure() {
    selectTab("settings");
    outer.current?.scrollTo({ y: 0 });
  }
  const p = prompts[ui];
  function pin(
    text: string,
    language: number,
    hint?: string,
    meaning?: string,
  ) {
    const item = { text, language, hint, meaning };
    const next = pinFirst(queue, item);
    if (next !== queue) {
      setCollapsed(false);
      changeQueue(next);
      return;
    }
    const replacement = pinFirst(queue, item, true);
    if (replacement !== queue)
      ask(p[5], queue[2].text, [
        { text: t[19], style: "cancel" },
        {
          text: p[6],
          onPress: () => {
            setCollapsed(false);
            changeQueue(replacement);
          },
        },
      ]);
  }
  function offerLive(turn: Line[]) {
    dismissals.advance();
    const last =
      [...turn]
        .reverse()
        .find(
          (line) =>
            line.options?.length === 2 ||
            isQuestion(line.text, line.translation),
        ) ?? turn.at(-1);
    let suggestion: Reply | undefined;
    if (last?.translation) {
      const lang = codes.indexOf(last.language || "");
      const language = lang < 0 ? from : lang;
      const fallback =
        ui === to &&
        language >= 0 &&
        language !== to &&
        last.text.trim() !== last.translation.trim()
          ? conversationReplies(last.text, last.translation, language, ui)
          : [];
      const choices: Reply[] =
        language >= 0 && last.options?.length === 2
          ? last.options.map((o) => ({
              ...o,
              language,
              hint:
                language === 1 && ui === 0 ? hungarianGuide(o.text) : undefined,
            }))
          : fallback;
      const options = rank(
        relevantOptions([...choices, ...fallback]),
        replyStyle(),
      );
      if (options.length >= 2)
        suggestion = {
          ...options[0],
          options,
          question: last.translation,
          reaction: !isQuestion(last.text, last.translation),
        };
    }
    const fresh = suggestion ? dismissals.keep(suggestion) : undefined;
    changeQueue((q) => advanceReplies(q, turn, fresh));
  }
  function offerReplies(next: Line[], source: number) {
    if (ui !== 0 || to !== 0) return;
    changeQueue((previous) => {
      const items = [...previous];
      for (const line of next) {
        const question = line.translation;
        if (
          !question ||
          items.length >= 3 ||
          items.some((r) => r.question === question)
        )
          continue;
        const options = questionReplies(line.text, question, source);
        if (options.length) {
          const item = dismissals.keep({ ...options[0], question, options });
          if (item) items.push(item);
        }
      }
      return items.length === previous.length ? previous : items;
    });
  }
  function clearConversation() {
    ask(p[4] + "?", undefined, [
      { text: t[19], style: "cancel" },
      {
        text: t[15],
        style: "destructive",
        onPress: () => {
          reset();
          changeQueue((q) => q.filter((r) => !r.question));
          void Speech.stop();
        },
      },
    ]);
  }
  const languages = languageNames[ui];

  function savedName(line: Line) {
    return names[speakerKey(line)] || "";
  }
  function rename(line: Line, value: string) {
    const active = new Set(lines.map(speakerKey));
    N((previous) => ({
      ...Object.fromEntries(
        Object.entries(previous).filter(
          ([key]) => !key.includes(":") || active.has(key),
        ),
      ),
      [speakerKey(line)]: value.trim(),
    }));
  }
  function label(line: Pick<Line, "id" | "clip" | "solo">) {
    if (line.id < 0) return t[2];
    const name = names[speakerKey(line)];
    if (name) return name;
    if (typeof line.clip !== "number") return t[1] + " " + (line.id + 1);
    if (line.solo)
      return ["Unidentified", "Ismeretlen", "Sin identificar", "Non identifié"][
        ui
      ];
    return (
      [
        "Voice in clip",
        "Hang a részletben",
        "Voz del fragmento",
        "Voix de l’extrait",
      ][ui] +
      " " +
      (line.id + 1)
    );
  }
  function button(
    text: string,
    action: () => void,
    on = false,
    Icon?: typeof Square,
  ) {
    return (
      <Pressable
        key={text}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        style={[
          s.button,
          languages.includes(text) && { flexBasis: "48%", flexGrow: 1 },
          on && s.active,
        ]}
        onPress={action}
      >
        {Icon && <Icon color={on ? c.onAccent : c.ink} size={18} />}
        <Text
          style={{
            flexShrink: 1,
            color: on ? c.onAccent : c.ink,
            fontWeight: "600",
          }}
        >
          {text}
        </Text>
      </Pressable>
    );
  }
  function select(
    title: string,
    current: number,
    change: (i: number) => void,
    auto = false,
  ) {
    return (
      <View style={{ gap: 8 }}>
        <Text style={s.title}>{title}</Text>
        <View style={s.row}>
          {auto && button(t[12], () => change(-1), current === -1)}
          {languages.map((v, i) => button(v, () => change(i), i === current))}
        </View>
      </View>
    );
  }
  function reset() {
    setVoiceFailure("");
    setCollapsed(false);
    dismissals.clear();
    live.warn("");
    agreed.current = false;
    pending.current?.abort();
    pending.current = null;
    B(false);
    H(false);
    E(-1);
    A("");
    N({});
    L([]);
    D(false);
  }
  async function run(
    job: (signal: AbortSignal) => Promise<Line[]>,
    onFailure?: (code: string) => void,
  ) {
    const c = new AbortController();
    pending.current = c;
    B(true);
    H(false);
    E(-1);
    const timer = setTimeout(() => c.abort(), 90000);
    try {
      const next = await job(c.signal);
      if (pending.current === c && !c.signal.aborted)
        L(next === lines ? next : withTips([], next, from, ui, codes));
      if (pending.current === c && c.signal.aborted) onFailure?.("TIMEOUT");
    } catch (error) {
      if (pending.current === c) {
        if (onFailure) onFailure(voiceError(error, c.signal.aborted));
        else H(true);
      }
    } finally {
      clearTimeout(timer);
      if (pending.current === c) {
        pending.current = null;
        B(false);
      }
    }
  }
  async function load(offLine = false) {
    let cached: File | undefined;
    try {
      const result = await getDocumentAsync({
        type: ["audio/wav", "audio/x-wav", "audio/wave"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const file = result.assets[0];
      cached = new File(file.uri);
      if (
        !file.name.toLowerCase().endsWith(".wav") ||
        cached.size > 12 * 1024 * 1024
      )
        throw Error();
      reset();
      selectTab("live");
      if (offLine) {
        await run(async (signal) => {
          const session = localSession();
          const started = Date.now();
          try {
            const output = await session.run(
              file.uri,
              codes[from],
              codes[to],
              signal,
            );
            logDevice(output.length ? "OK" : "NO_AUDIO", Date.now() - started);
            return output;
          } catch (error) {
            logDevice("ERROR", Date.now() - started);
            throw error;
          } finally {
            session.close();
          }
        });
        return;
      }
      await run((signal) =>
        sendClip(
          file.uri,
          base,
          token,
          codes[from],
          codes[to],
          signal,
          certificate,
        ),
      );
    } catch {
      selectTab("live");
      H(true);
    } finally {
      if (
        cached?.exists &&
        cached.uri.startsWith(
          Paths.cache.uri + (Paths.cache.uri.endsWith("/") ? "" : "/"),
        )
      ) {
        try {
          cached.delete();
        } catch {
          /* Cache may have been evicted. */
        }
      }
    }
  }
  const {
    base,
    token,
    certificate,
    status: storageStatus,
    update,
    forget,
  } = useConnection();
  const [recording, mark] = useState(false),
    [denied, deny] = useState(false);
  const m = mic[ui];
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const limit = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lock = useRef(false);
  const ownReply = useRef(false);
  const destination =
    from >= 0 && from !== ui ? from : to !== ui ? to : ui === 0 ? 1 : 0;
  const sayLabel =
    queue[0]?.options && !queue[0].pinned
      ? [
          "Say something else",
          "Mást mondanék",
          "Decir otra cosa",
          "Dire autre chose",
        ][ui]
      : liveCopy[ui][6];
  const [replyAfter, setReplyAfter] = useState(false);
  const openReply = useEffectEvent(() => start(true));
  useEffect(() => {
    if (replyAfter) {
      setReplyAfter(false);
      openReply();
    }
  }, [replyAfter]);
  const live = useLive({
    recognition,
    background,
    base,
    token,
    certificate,
    ui,
    from,
    to,
    destination,
    publish: (turn, offset, session) => {
      if (turn[0]?.reply === codes[destination]) {
        const text = turn[0].translation;
        if (text) {
          setCollapsed(false);
          remember(turn[0].text);
        }
        if (text)
          changeQueue((q) => {
            const item = {
              own: true,
              text,
              language: destination,
              hint:
                destination === 1 && ui === 0
                  ? hungarianGuide(text)
                  : undefined,
              meaning: turn[0].text,
            };
            const rest = q.filter(
              (x) => x.text !== text || x.language !== destination,
            );
            return rest.length < 3 ? [item, ...rest] : q;
          });
      } else {
        hear(turn, from, to);
        offerLive(turn);
      }
      const sequence = ++clipNumber.current;
      const scoped = clipSpeakers(turn, sequence);
      L((previous) => {
        const last = previous.at(-1);
        const timing = captureTime(last, session, offset);
        const fresh = scoped.map((line: Line, index: number) => ({
          ...line,
          rowKey: sequence + "-" + index,
          ...timing,
          start: timing.start + line.start,
        }));
        return [
          ...previous,
          ...withTips(previous, fresh, from, ui, codes),
        ].slice(-160);
      });
    },
    done: (reply) => {
      if (reply) {
        resumeRoom.current = true;
        setReplyAfter(true);
      }
    },
  });
  const waitingForMic = live.waitingForMic;
  function listen() {
    if (!supportsLive) {
      start();
      return;
    }
    if (recognition !== "device" && (!base.trim() || !token.trim())) {
      configure();
      return;
    }
    const l = liveCopy[ui];
    const question = [
      "May I send our speech to my private server for translation?",
      "Elküldhetem a beszélgetésünket a saját szerveremre fordítás céljából?",
      "¿Puedo enviar nuestra conversación a mi servidor privado para traducirla?",
      "Puis-je envoyer notre conversation à mon serveur privé pour la traduire ?",
    ];
    const begin = () => {
      if (sample) {
        reset();
        changeQueue((q) => q.filter((r) => !r.question));
      }
      agreed.current = true;
      selectTab("live");
      H(false);
      deny(false);
      pick(null);
      E(-1);

      setExpandedLanguages(false);
      void live.start();
    };
    if (agreed.current && !sample) return begin();
    ask(
      l[0],
      recognition === "device"
        ? localConsent[ui] +
            (from >= 0 && from !== ui ? "\n\n" + localConsent[from] : "")
        : (background ? backgroundInfo[ui] : l[5]) +
            (from >= 0 && from !== ui
              ? "\n\n" + (background ? backgroundInfo[from] : question[from])
              : ""),
      [
        { text: t[19], style: "cancel" },
        { text: l[0], onPress: begin },
      ],
    );
  }
  function requestVoice() {
    if (
      lock.current ||
      waitingForMic ||
      live.state === "connecting" ||
      live.state === "finishing"
    )
      return;
    setVoiceFailure("");
    if (!base.trim() || !token.trim()) {
      setVoiceFailure("SETUP");
      logVoice("SETUP", 0, !!certificate);
      return;
    }
    if (live.state === "listening") {
      live.stop(true);
    } else start(true);
  }
  function start(own = false) {
    if (lock.current) return;
    if (!base.trim() || !token.trim()) {
      configure();
      return;
    }
    const begin = () => {
      ownReply.current = own;
      if (own) setInlineReply(true);
      else agreed.current = true;
      void capture();
    };
    if (own || agreed.current) return begin();
    ask(m[2], m[5], [
      { text: t[19], style: "cancel" },
      { text: m[2], onPress: begin },
    ]);
  }
  function endDictation(resume: boolean) {
    setInlineReply(false);
    if (resumeRoom.current && resume && AppState.currentState === "active")
      void live.start();
    resumeRoom.current = false;
  }
  async function capture() {
    let started = false;
    if (lock.current || AppState.currentState !== "active") {
      if (ownReply.current) endDictation(false);
      return;
    }
    lock.current = true;
    block(true);
    H(false);
    deny(false);
    try {
      gatewayUrl(base);
      await Speech.stop();
      if (!(await microphonePermission())) {
        deny(true);
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (AppState.currentState !== "active") {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      recorder.record();
      started = true;
      count(0);
      selectTab("live");
      mark(true);
      limit.current = setTimeout(() => void finish(true), 30000);
    } catch {
      H(true);
    } finally {
      if (!started && ownReply.current) {
        if (AppState.currentState === "active") {
          H(false);
          deny(false);
          setVoiceFailure("MIC_ERROR");
          logVoice("MIC_ERROR", 0, !!certificate);
        }
        endDictation(false);
      }
      block(false);
      lock.current = false;
    }
  }
  async function finish(send: boolean) {
    if (lock.current) return;
    lock.current = true;
    clearTimeout(limit.current);
    const began = Date.now();
    function failedVoice(code: string) {
      setVoiceFailure(code);
      logVoice(code, Date.now() - began, !!certificate);
    }
    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      mark(false);
      if (send && !uri && ownReply.current) failedVoice("NO_AUDIO");
      if (send && uri) {
        const audio = uri;
        const own = ownReply.current;

        await run(
          async (signal) => {
            const next = await sendClip(
              audio,
              base,
              token,
              codes[own ? ui : from],
              codes[own ? destination : to],
              signal,
              certificate,
              ui === 0 && (own || from === -1 || from === 0)
                ? codes[destination]
                : "",
              own,
            );
            if (signal.aborted) return lines;
            if (own || next[0]?.reply === codes[destination]) {
              const text = voiceTranslation(next);
              const item = {
                own: true,
                text,
                language: destination,
                meaning: next.map((l) => l.text).join(" "),
                hint:
                  destination === 1 && ui === 0
                    ? hungarianGuide(text)
                    : undefined,
              };
              remember(item.meaning);
              const rest = queue.filter(
                (q) => q.language !== destination || q.text !== text,
              );
              setCollapsed(false);
              changeQueue([item, ...rest.slice(0, 2)]);
              if (own) logVoice("OK", Date.now() - began, !!certificate);
              return lines;
            }
            D(false);
            N({});
            A("");
            hear(next, from, to);
            offerReplies(next, from);
            return clipSpeakers(next, undefined);
          },
          own ? failedVoice : undefined,
        );
      }
    } catch {
      if (send && ownReply.current) failedVoice("MIC_ERROR");
      else H(true);
    } finally {
      if (uri)
        try {
          const file = new File(uri);
          if (file.exists) file.delete();
        } catch {
          H(true);
        }
      mark(false);
      lock.current = false;
      if (ownReply.current) endDictation(true);
    }
  }
  const discard = useEffectEvent(() => void finish(false));
  useEffect(() => {
    if (!recording) return;
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        resumeRoom.current = false;
        discard();
      }
    });
    return () => listener.remove();
  }, [recording]);
  async function play(text: string, language = to, slow = false) {
    try {
      await Speech.stop();
      Speech.speak(text, language, slow, ui, undefined, () => H(true));
    } catch {
      H(true);
    }
  }
  const ids = [
    ...new Set(
      lines.filter((l) => l.clip === undefined && l.id >= 0).map((l) => l.id),
    ),
  ];
  const available = freeSpeaker([...ids, ...Object.keys(names).map(Number)]);
  function assign(id: number) {
    L(
      lines.map((line, j) =>
        j === editing ? { ...line, id, clip: undefined, solo: false } : line,
      ),
    );
    E(-1);
    A("");
  }
  const { dark, toggle, colors: c } = useAppearance();
  const previousSettings = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    const next = {
      recognition,
      interface: codes[ui],
      from: codes[from] ?? "auto",
      to: codes[to],
      background: background ? "on" : "off",
      learning: learning ? "on" : "off",
      theme: dark ? "dark" : "light",
      connection: storageStatus === "empty" ? "cleared" : storageStatus,
    };
    const previous = previousSettings.current;
    if (previous)
      for (const [key, value] of Object.entries(next)) {
        if (previous[key] !== value) logSetting(key, value);
      }
    previousSettings.current = next;
  }, [recognition, ui, from, to, background, learning, dark, storageStatus]);
  const s = styles(c, landscape);
  const [expandedLanguages, setExpandedLanguages] = useState(false);
  const [picker, pick] = useState<"from" | "to" | null>(null);
  const [seconds, count] = useState(0);
  useEffect(() => {
    if (!recording) return;
    const interval = setInterval(() => count((v) => Math.min(30, v + 1)), 1000);
    return () => clearInterval(interval);
  }, [recording]);
  const importLabel = [
    "Import setup file",
    "Beállítások importálása",
    "Importar configuración",
    "Importer la configuration",
  ][ui];
  async function importSetup() {
    try {
      const result = await getDocumentAsync({
        type: "text/plain",
        multiple: false,
        copyToCacheDirectory: false,
      });
      if (result.canceled) return;
      const file = new File(result.assets[0].uri);
      if ((result.assets[0].size || file.size) > 16384) throw Error();
      const config = setupFile(await file.text());
      if (!config) throw Error();
      gatewayUrl(config.base);
      ask(importLabel, config.base, [
        { text: t[19], style: "cancel" },
        {
          text: t[4],
          onPress: () => {
            agreed.current = false;
            update(config);
            propose(null);
          },
        },
      ]);
    } catch {
      ask(
        importLabel,
        [
          "Choose the original private setup text file.",
          "Válaszd ki az eredeti beállítási fájlt.",
          "Selecciona el archivo privado original.",
          "Sélectionnez le fichier de configuration d’origine.",
        ][ui],
      );
    }
  }
  const [invite, chooseInvite] = useState<ReturnType<typeof pairLink>>(null);
  const [revision, refresh] = useState(0);
  const [proposal, propose] = useState<ReturnType<typeof setupLink>>(null);
  const receive = useEffectEvent((value: string) => {
    const link = setupLink(value);
    const ticket = pairLink(value);
    if (
      (!link && !ticket) ||
      recording ||
      practising ||
      busy ||
      inlineReply ||
      live.state !== "off"
    )
      return;
    showDrawer(false);
    configure();
    refresh((n) => n + 1);
    chooseInvite(ticket);
    propose(link && (link.gateway || link.from || link.to) ? link : null);
  });
  useEffect(() => {
    let active = true;
    void Linking.getInitialURL()
      .then((url) => {
        if (active && url) receive(url);
      })
      .catch(() => {});
    const sub = Linking.addEventListener("url", ({ url }) => receive(url));
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  const modeLabel = dark
    ? ["Light mode", "Világos mód", "Modo claro", "Mode clair"]
    : ["Dark mode", "Sötét mód", "Modo oscuro", "Mode sombre"];
  function languageButton(key: "from" | "to", title: string, value: string) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title + " " + value}
        accessibilityState={{ expanded: picker === key }}
        onPress={() => pick(picker === key ? null : key)}
        style={{
          flex: stacked ? undefined : 1,
          backgroundColor: c.raised,
          borderWidth: 1,
          borderColor: picker === key ? c.green : c.line,
          borderRadius: 12,
          padding: 8,
          gap: 4,
          minHeight: 48,
          justifyContent: "center",
        }}
      >
        <Text style={s.sub}>{title}</Text>
        <View style={s.inline}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[s.title, { flex: 1, fontSize: 16 }]}
          >
            {value}
          </Text>
          <ChevronDown size={16} color={c.green} />
        </View>
      </Pressable>
    );
  }
  const edge = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (e, g) =>
      !practising &&
      !recording &&
      !busy &&
      !inlineReply &&
      e.nativeEvent.pageX - g.dx < 28 &&
      g.dx > 16 &&
      g.dx > Math.abs(g.dy) * 2,
    onPanResponderRelease: (_, g) => {
      if (g.dx > 38) openMenu();
    },
  });
  const chooseLanguages = () => {
    pick(null);
    setExpandedLanguages(true);
  };
  function changeLanguages(source: number, target: number) {
    F(source);
    T(target);
    saveLanguage("target", target);
    try {
      new File(Paths.document, "spoken-language.txt").write(
        codes[source] || "auto",
      );
    } catch {
      /*session only*/
    }
    if (source !== from || target !== to) {
      changeQueue((q) => q.filter((r) => r.pinned));
      if (sample) L(demo(source < 0 ? 1 : source));
    }
    pick(null);
  }
  const pair = phrasePair(
    from,
    to,
    heard()
      .entries.slice()
      .reverse()
      .find((e) => e[1] !== to)?.[1] ?? destination,
    lines,
    codes,
  );
  const idle =
    live.state === "off" &&
    !inlineReply &&
    !replyAfter &&
    !practising &&
    !recording &&
    !busy;
  const pairingControls = (
    <Pair
      invite={invite}
      choose={chooseInvite}
      colors={c}
      ui={ui}
      save={(config) => {
        agreed.current = false;
        live.warn("");
        update(config);
        refresh((n) => n + 1);
      }}
    />
  );
  const languagesLabel =
    t[11] +
    " " +
    (languages[from] || t[12]) +
    ", " +
    t[13] +
    " " +
    languages[to];
  return (
    <SafeAreaProvider>
      <SafeAreaView
        {...edge.panHandlers}
        style={{ flex: 1, backgroundColor: c.bg }}
      >
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
        {tab === "home" && (
          <Home
            ui={ui}
            colors={c}
            {...pair}
            source={from}
            active={live.state !== "off"}
            menu={openMenu}
            go={(next) => {
              setFocus(undefined);
              selectTab(next);
            }}
            play={live.state === "off" ? play : live.play}
            languages={chooseLanguages}
            start={() => {
              selectTab("live");
              if (
                live.state === "off" &&
                (recognition === "device" || (base.trim() && token.trim()))
              )
                listen();
            }}
          />
        )}
        {tab === "live" && idle && (
          <>
            <View
              style={[
                s.inline,
                { paddingHorizontal: 12, minHeight: split ? 46 : 56 },
              ]}
            >
              <MenuButton ui={ui} colors={c} open={openMenu} />
              <Text
                style={[s.heading, { flex: 1 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {t[0]}
              </Text>
              {!!lines.length && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={p[4]}
                  style={s.icon}
                  onPress={clearConversation}
                >
                  <Trash2 color={c.muted} size={19} />
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={languagesLabel}
                onPress={chooseLanguages}
                style={s.icon}
              >
                <Languages size={21} color={c.ink} />
              </Pressable>
            </View>
            <View
              style={[
                s.inline,
                {
                  paddingHorizontal: 16,
                  paddingBottom: 6,
                  borderBottomWidth: 1,
                  borderColor: c.line,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={languagesLabel}
                onPress={chooseLanguages}
                style={[s.inline, { flex: 1, minHeight: 44 }]}
              >
                <LanguagePair
                  from={codes[from]?.toUpperCase() || t[12]}
                  to={codes[to].toUpperCase()}
                  color={c.muted}
                />
                <ChevronDown size={15} color={c.muted} />
              </Pressable>
              {sample && <Text style={s.badge}>{t[6]}</Text>}
              {!live.warning &&
                button(
                  supportsLive ? liveCopy[ui][0] : m[2],
                  listen,
                  true,
                  Mic,
                )}
            </View>
          </>
        )}
        {tab !== "home" && tab !== "live" && (
          <View
            style={[
              s.inline,
              {
                paddingHorizontal: 12,
                minHeight: 46,
                justifyContent: "space-between",
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              style={[s.inline, { minHeight: 44 }]}
              onPress={() => selectTab("live")}
            >
              <ArrowLeft size={20} color={c.green} />
              <Text style={{ color: c.green, fontWeight: "700" }}>{t[0]}</Text>
            </Pressable>
            <MenuButton ui={ui} colors={c} open={openMenu} />
          </View>
        )}
        <View
          style={{ flex: 1, display: tab === "live" ? "flex" : "none" }}
          accessibilityElementsHidden={tab !== "live"}
          importantForAccessibility={
            tab === "live" ? "auto" : "no-hide-descendants"
          }
        >
          {tab === "live" && idle && !!live.warning && (
            <Warning
              colors={c}
              ui={ui}
              message={live.warning}
              close={() => live.warn("")}
              settings={configure}
              retry={listen}
              base={base}
              token={token}
              certificate={certificate}
              dark={dark}
            />
          )}
          {live.state !== "off" || inlineReply || replyAfter ? (
            <LiveScreen
              recorder={recorder}
              onLanguages={chooseLanguages}
              openMenu={openMenu}
              learn={learnWord}
              label={label}
              savedName={savedName}
              rename={rename}
              live={live}
              dictating={inlineReply || replyAfter}
              recording={recording}
              seconds={seconds}
              destination={destination}
              finish={finish}
              colors={c}
              lines={lines}
              ui={ui}
              from={from}
              to={to}
            />
          ) : (
            <View style={{ flex: 1 }}>
              <ScrollView
                {...gap.events}
                ref={outer}
                pointerEvents={practising ? "none" : "auto"}
                accessibilityElementsHidden={practising}
                importantForAccessibility={
                  practising ? "no-hide-descendants" : "auto"
                }
                key={
                  recording
                    ? "recording"
                    : busy
                      ? "processing"
                      : split
                        ? "columns"
                        : "conversation"
                }

                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  paddingHorizontal: landscape ? 12 : 16,
                  paddingTop: landscape ? 0 : 8,
                  paddingBottom: transcriptPadding,
                  gap: landscape ? 6 : 12,

                  width: "100%",
                  maxWidth: split ? 1180 : 740,
                  alignSelf: "center",
                }}
              >
                {recording ? (
                  <View style={s.card}>
                    <View
                      style={{
                        alignItems: "center",
                        justifyContent: "center",
                        flexDirection: landscape ? "row" : "column",
                        paddingVertical: landscape ? 4 : 30,
                        gap: 14,
                      }}
                    >
                      <AudioLines size={48} color={c.green} />
                      <Text
                        style={{
                          fontVariant: ["tabular-nums"],
                          fontSize: 36,
                          color: c.ink,
                        }}
                      >
                        0:{String(seconds).padStart(2, "0")}
                      </Text>
                    </View>
                    {button(m[3], () => void finish(true), true, Square)}
                    {button(m[8], () => void finish(false), false, X)}
                  </View>
                ) : busy ? (
                  <View style={s.card}>
                    <ActivityIndicator color={c.green} />
                    <Text style={s.title}>{t[20]}</Text>
                    {button(t[19], reset)}
                  </View>
                ) : (
                  <View style={{ gap: 12 }}>
                    {denied && (
                      <Text
                        style={{ color: c.danger }}
                        accessibilityRole="alert"
                      >
                        {m[9]}
                      </Text>
                    )}
                    {error && (
                      <Text
                        style={{ color: c.danger }}
                        accessibilityRole="alert"
                      >
                        {m[6]}
                      </Text>
                    )}
                    {!lines.length && (
                      <Text style={s.sub}>
                        {
                          [
                            "Translations appear here when you listen.",
                            "Figyelés közben itt jelennek meg a fordítások.",
                            "Las traducciones aparecerán aquí al escuchar.",
                            "Les traductions apparaissent ici pendant l’écoute.",
                          ][ui]
                        }
                      </Text>
                    )}
                    {lines.map((line, i) => (
                      <View
                        style={[
                          s.card,
                          {
                            paddingVertical: 6,
                            paddingHorizontal: 11,
                            gap: 2,
                            borderLeftWidth: 3,
                            borderLeftColor: speakerColor(
                              c,
                              line.solo ? -1 : line.id,
                            ),
                            borderTopLeftRadius: 5,
                            borderBottomLeftRadius: 5,
                          },
                        ]}
                        key={i}
                      >
                        <View style={s.inline}>
                          <Pressable
                            accessibilityRole="button"
                            style={{
                              flexDirection: "row",
                              gap: 8,
                              alignItems: "center",
                              flex: 1,
                              minHeight: 44,
                            }}
                            onPress={() => {
                              E(editing === i ? -1 : i);
                              A(savedName(line));
                            }}
                          >
                            <View
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 5,
                                backgroundColor: speakerColor(
                                  c,
                                  line.solo ? -1 : line.id,
                                ),
                              }}
                            />
                            <Text
                              style={{
                                color: speakerColor(
                                  c,
                                  line.solo ? -1 : line.id,
                                ),
                                fontWeight: "600",
                                fontSize: 15,
                                flexShrink: 1,
                              }}
                            >
                              {label(line)}
                            </Text>
                            <UserRoundPen color={c.muted} size={16} />
                          </Pressable>
                          <Text style={s.sub}>{Math.floor(line.start)}s</Text>
                        </View>
                        {line.text.trim() !== line.translation?.trim() && (
                          <Original
                            line={line}
                            from={from}
                            ui={ui}
                            colors={c}
                            play={play}
                          />
                        )}
                        <Keyword
                          learn={learnWord}
                          line={line}
                          ui={ui}
                          colors={c}
                          play={play}
                        />
                        {(line.translation || (sample && examples[to][i])) && (
                          <View style={s.inline}>
                            <Text
                              style={{
                                color: c.green,
                                fontSize: 18,
                                fontWeight: "500",
                                flex: 1,
                              }}
                            >
                              {line.translation || examples[to][i]}
                            </Text>
                            <Pressable
                              accessibilityLabel={p[0]}
                              accessibilityHint={p[11]}
                              accessibilityRole="button"
                              style={s.icon}
                              onPress={() =>
                                pin(
                                  line.translation || examples[to][i],
                                  line.reply ? codes.indexOf(line.reply) : to,
                                  (line.reply
                                    ? codes.indexOf(line.reply)
                                    : to) === 1 && ui === 0
                                    ? hungarianGuide(
                                        line.translation || examples[to][i],
                                      )
                                    : undefined,
                                  line.text,
                                )
                              }
                            >
                              <Pin size={18} color={c.green} />
                            </Pressable>
                            <Pressable
                              accessibilityLabel={m[4]}
                              accessibilityRole="button"
                              onPress={() =>
                                play(
                                  line.translation || examples[to][i],
                                  line.reply ? codes.indexOf(line.reply) : to,
                                )
                              }
                              style={s.icon}
                            >
                              <Volume2 size={20} color={c.green} />
                            </Pressable>
                          </View>
                        )}
                        {editing === i ? (
                          <View style={{ gap: 8 }}>
                            {line.id >= 0 && (
                              <>
                                <TextInput
                                  placeholderTextColor={c.muted}
                                  style={s.input}
                                  accessibilityLabel={t[3]}
                                  placeholder={t[3]}
                                  value={name}
                                  onChangeText={A}
                                  maxLength={40}
                                />
                                {button(
                                  t[4],
                                  () => {
                                    rename(line, name);
                                    E(-1);
                                    A("");
                                  },
                                  true,
                                )}
                              </>
                            )}
                            <Text style={s.sub}>{t[5]}</Text>
                            <View style={s.row}>
                              {ids.map((id) => (
                                <View key={id}>
                                  {button(label({ id }), () => assign(id))}
                                </View>
                              ))}
                              {button(t[18], () => assign(available))}
                              {button(t[2], () => assign(-1))}
                            </View>
                          </View>
                        ) : null}
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
              {gap.below &&
                lines.length > 0 &&
                !busy &&
                !recording &&
                !practising &&
                (!settings || split) && (
                  <Jump
                    ui={ui}
                    colors={c}
                    onPress={() =>
                      outer.current?.scrollToEnd({
                        animated: false,
                      })
                    }
                  />
                )}
            </View>
          )}
          {waitingForMic && (
            <View
              style={{
                backgroundColor: c.surface,
                borderTopWidth: 2,
                borderTopColor: c.green,
                padding: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <ActivityIndicator color={c.green} />
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: c.ink, flex: 1 }}
              >
                {
                  [
                    "Finishing conversation audio before recording…",
                    "A beszélgetés feldolgozása a felvétel előtt…",
                    "Terminando el audio antes de grabar…",
                    "Traitement de la conversation avant l’enregistrement…",
                  ][ui]
                }
              </Text>
            </View>
          )}
          {!!voiceFailure && !inlineReply && !typing && (
            <View
              style={{
                backgroundColor: c.surface,
                borderTopWidth: 2,
                borderTopColor: c.green,
                padding: 12,
                gap: 8,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Text
                  accessibilityRole="alert"
                  style={{ color: c.danger, flex: 1 }}
                >
                  {voiceMessage(voiceFailure, ui)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={p[1]}
                  style={s.icon}
                  onPress={() => setVoiceFailure("")}
                >
                  <X color={c.ink} size={21} />
                </Pressable>
              </View>
              <View style={s.row}>
                {live.state !== "connecting" &&
                  live.state !== "finishing" &&
                  button(
                    [
                      "Record again",
                      "Új felvétel",
                      "Volver a grabar",
                      "Réenregistrer",
                    ][ui],
                    requestVoice,
                    true,
                    Mic,
                  )}
                {button(
                  typeLabel[ui],
                  () => {
                    setVoiceFailure("");
                    setTyping(true);
                  },
                  false,
                  TypeIcon,
                )}
                {button(
                  ["Settings", "Beállítások", "Ajustes", "Réglages"][ui],
                  () => {
                    setVoiceFailure("");
                    configure();
                  },
                )}
              </View>
            </View>
          )}
          {!voiceFailure &&
            !waitingForMic &&
            !typing &&
            !!queue.length &&
            !inlineReply &&
            !replyAfter && (
              <PracticeBar
                hearReply={
                  live.state === "listening" ? live.hearReply : undefined
                }
                onRetry={() => requestVoice()}
                collapsed={collapsed}
                onToggle={() => setCollapsed((value) => !value)}
                ask={ask}
                live={live.state !== "off"}
                hiddenControls={
                  recording ||
                  busy ||
                  live.state === "finishing" ||
                  live.state === "connecting"
                }
                key={queue[0].language + queue[0].text}
                queue={queue}
                change={changeQueue}
                dismissReplies={(all) =>
                  changeQueue(dismissals.dismiss(queue, all))
                }
                ui={ui}
                colors={c}
                play={live.state !== "off" ? live.play : play}
                recorder={recorder}
                base={base}
                token={token}
                certificate={certificate}
                configure={configure}
                block={block}
              />
            )}
        </View>
        {tab !== "live" && live.state !== "off" && (
          <View
            style={[
              s.inline,
              {
                minHeight: 48,
                paddingHorizontal: 16,
                backgroundColor: c.surface,
              },
            ]}
          >
            <Mic size={18} color={c.green} />
            <Text
              accessibilityLiveRegion="polite"
              style={{ flex: 1, color: c.green, fontWeight: "700" }}
            >
              {
                liveCopy[ui][
                  live.state === "listening"
                    ? live.muted
                      ? 7
                      : 1
                    : live.state === "connecting"
                      ? 3
                      : 4
                ]
              }
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => live.stop()}
              style={[s.inline, { minHeight: 44, paddingHorizontal: 10 }]}
            >
              <Square color={c.green} size={16} />
              <Text style={{ color: c.ink, fontWeight: "700" }}>
                {liveCopy[ui][2]}
              </Text>
            </Pressable>
          </View>
        )}
        {tab === "phrases" && (
          <Phrases
            pair={phrasePair(from, to, destination, lines, codes)}
            ui={ui}
            play={live.state === "off" ? play : live.play}
            colors={c}
            pin={(...args) => {
              selectTab("live");
              pin(...args);
            }}
          />
        )}
        {tab === "learn" && (
          <Learn
            focus={focus?.word}
            pair={
              focus
                ? { lang: focus.lang, meaning: ui }
                : phrasePair(
                    from,
                    to,
                    heard()
                      .entries.slice()
                      .reverse()
                      .find((e) => e[1] !== to)?.[1] ?? destination,
                    lines,
                    codes,
                  )
            }
            ui={ui}
            colors={c}
            play={live.state === "off" ? play : live.play}
          />
        )}
        {settings && (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{
              padding: 16,
              gap: 12,
              maxWidth: 740,
              width: "100%",
              alignSelf: "center",
            }}
          >
            <View style={s.inline}>
              <Text style={[s.heading, { flex: 1 }]}>
                {["Settings", "Beállítások", "Ajustes", "Réglages"][ui]}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={modeLabel[ui]}
                onPress={toggle}
                style={s.icon}
              >
                {dark ? (
                  <Sun color={c.ink} size={21} />
                ) : (
                  <Moon color={c.ink} size={21} />
                )}
              </Pressable>
            </View>
            {live.state === "off" ? (
              <>
                {supportsLive && Platform.OS === "android" && (
                  <View style={s.card}>
                    <RecognitionSettings
                      ui={ui}
                      colors={c}
                      mode={recognition}
                      change={(value) => {
                        agreed.current = false;
                        live.warn("");
                        setRecognition(value);
                      }}
                    />
                    {recognition === "device" &&
                      button(
                        [
                          "Test offline with a WAV file",
                          "Offline teszt WAV-fájllal",
                          "Probar sin conexión con WAV",
                          "Tester hors ligne avec un WAV",
                        ][ui],
                        () => void load(true),
                      )}
                  </View>
                )}
                <View style={s.card}>
                  <Text style={s.heading}>{t[7]}</Text>
                  <ServiceChoice
                    key={revision + "-" + !!invite + "-" + !!proposal}
                    ui={ui}
                    colors={c}
                  >
                    {!proposal && !invite && (
                      <GatewaySummary
                        colors={c}
                        ui={ui}
                        base={base}
                        ready={storageStatus === "saved"}
                      />
                    )}
                    {!proposal &&
                      (storageStatus === "saved" && !invite ? (
                        <Fold section="pair" colors={c} ui={ui}>
                          {pairingControls}
                        </Fold>
                      ) : (
                        pairingControls
                      ))}
                    {proposal && (
                      <View style={s.card}>
                        {!!proposal.gateway && (
                          <Text style={s.title}>{proposal.gateway}</Text>
                        )}
                        <LanguagePair
                          color={c.muted}
                          from={
                            languages[
                              proposal.from
                                ? codes.indexOf(proposal.from)
                                : from
                            ] || t[12]
                          }
                          to={
                            languages[
                              proposal.to ? codes.indexOf(proposal.to) : to
                            ]
                          }
                        />
                        {proposal.gateway && proposal.gateway !== base && (
                          <Text style={s.sub}>
                            {
                              [
                                "Changing gateway clears the old token and certificate.",
                                "Az átjáró módosítása törli a régi tokent és tanúsítványt.",
                                "Cambiar de servidor borra el token y el certificado.",
                                "Changer de passerelle efface le jeton et le certificat.",
                              ][ui]
                            }
                          </Text>
                        )}
                        {button(
                          [
                            "Apply settings",
                            "Beállítások alkalmazása",
                            "Aplicar ajustes",
                            "Appliquer",
                          ][ui],
                          () => {
                            if (proposal.gateway && proposal.gateway !== base) {
                              agreed.current = false;
                              update({
                                base: proposal.gateway,
                                token: "",
                                certificate: "",
                              });
                            }
                            if (proposal.from) {
                              F(codes.indexOf(proposal.from));
                              try {
                                new File(
                                  Paths.document,
                                  "spoken-language.txt",
                                ).write(proposal.from);
                              } catch {
                                /* session only */
                              }
                            }
                            if (proposal.to) {
                              const index = codes.indexOf(proposal.to);
                              if (index !== to) {
                                reset();
                                changeQueue([]);
                                T(index);
                                saveLanguage("target", index);
                              }
                            }
                            propose(null);
                          },
                          true,
                        )}
                        {button(t[19], () => propose(null))}
                      </View>
                    )}
                    {!invite && (
                      <>
                        <Fold section="access" ui={ui} colors={c}>
                          {button(importLabel, () => void importSetup())}
                          <Text style={[s.sub, { marginTop: 4 }]}>{m[0]}</Text>
                          <TextInput
                            placeholderTextColor={c.muted}
                            style={s.input}
                            accessibilityLabel={m[0]}
                            placeholder="HTTPS"
                            value={base}
                            onChangeText={(v) => {
                              const [server, secret, cert] = v
                                .trim()
                                .split("#");
                              agreed.current = false;
                              update({
                                base: server,
                                token: secret || "",
                                certificate: cert || "",
                              });
                            }}
                            autoCapitalize="none"
                            autoCorrect={false}
                          />
                          <SignIn
                            colors={c}
                            ui={ui}
                            base={base}
                            certificate={certificate}
                            onSuccess={(access) => {
                              agreed.current = false;
                              live.warn("");
                              update({ base, token: access, certificate });
                              refresh((n) => n + 1);
                            }}
                          />
                          <Text style={s.sub}>{m[1]}</Text>
                          <TextInput
                            placeholderTextColor={c.muted}
                            accessibilityLabel={m[1]}
                            autoCorrect={false}
                            autoComplete="off"
                            autoCapitalize="none"
                            secureTextEntry
                            value={token}
                            style={s.input}
                            onChangeText={(v) => {
                              agreed.current = false;
                              update({ base, token: v, certificate });
                            }}
                          />
                        </Fold>
                        {storageStatus === "saved" && (
                          <Text style={s.sub}>
                            {
                              [
                                "Saved securely on this device",
                                "Biztonságosan mentve az eszközön",
                                "Guardado de forma segura en este dispositivo",
                                "Enregistré en sécurité sur cet appareil",
                              ][ui]
                            }
                          </Text>
                        )}
                        {storageStatus === "error" && (
                          <Text
                            accessibilityRole="alert"
                            style={{ color: c.danger }}
                          >
                            {
                              [
                                "Secure storage unavailable. Previous settings may remain.",
                                "A biztonságos tárhely nem érhető el. A korábbi beállítások megmaradhatnak.",
                                "Almacenamiento seguro no disponible. Es posible que se conserven los ajustes anteriores.",
                                "Stockage sécurisé indisponible. Les anciens réglages peuvent subsister.",
                              ][ui]
                            }
                          </Text>
                        )}
                        <Diagnostics
                          key={
                            base.length +
                            "-" +
                            token.length +
                            "-" +
                            certificate.length
                          }
                          onCheck={(code) =>
                            live.warn(serviceWarning(code, ui))
                          }
                          ui={ui}
                          colors={c}
                          base={base}
                          token={token}
                          certificate={certificate}
                        />
                        {(!!base || !!token || storageStatus === "error") &&
                          button(p[10], () => {
                            agreed.current = false;
                            forget();
                          })}
                        {recognition !== "device" &&
                          !!base &&
                          !!token &&
                          button(t[9], () =>
                            ask(
                              t[9],
                              [
                                "Choose a WAV file to send to your private gateway. Get everyone’s permission first.",
                                "Válassz egy WAV-fájlt a saját átjáródra küldéshez. Előbb kérj mindenkitől engedélyt.",
                                "Elige un archivo WAV para enviarlo a tu servidor privado. Pide permiso primero.",
                                "Choisissez un fichier WAV à envoyer à votre passerelle privée. Demandez d’abord l’accord de tous.",
                              ][ui],
                              [
                                { text: t[19], style: "cancel" },
                                { text: t[9], onPress: () => void load() },
                              ],
                            ),
                          )}
                      </>
                    )}
                  </ServiceChoice>
                </View>
                <View style={s.card}>
                  <AppLanguage colors={c} title={t[21]} value={languages[ui]}>
                    <View style={s.row}>
                      {languages.map((v, i) =>
                        button(
                          v,
                          () => {
                            U(i);
                            saveLanguage("interface", i);
                          },
                          i === ui,
                        ),
                      )}
                    </View>
                  </AppLanguage>
                  {supportsLive && Platform.OS === "android" && (
                    <>
                      <View style={s.inline}>
                        <Text style={[s.title, { flex: 1 }]}>
                          {backgroundTitle[ui]}
                        </Text>
                        <Switch
                          accessibilityLabel={backgroundTitle[ui]}
                          value={background}
                          trackColor={{ true: c.green }}
                          onValueChange={async (value) => {
                            if (value && Number(Platform.Version) >= 33) {
                              const permission =
                                PermissionsAndroid.PERMISSIONS
                                  .POST_NOTIFICATIONS;
                              const allowed =
                                (await PermissionsAndroid.check(permission)) ||
                                (await PermissionsAndroid.request(
                                  permission,
                                )) === PermissionsAndroid.RESULTS.GRANTED;
                              if (!allowed) {
                                ask(
                                  backgroundTitle[ui],
                                  [
                                    "Allow notifications so you can stop listening.",
                                    "Engedélyezd az értesítéseket a hallgatás leállításához.",
                                    "Permite las notificaciones para detener la escucha.",
                                    "Autorisez les notifications pour arrêter l’écoute.",
                                  ][ui],
                                );
                                return;
                              }
                            }
                            try {
                              new File(
                                Paths.document,
                                "background-listening.txt",
                              ).write(value ? "enabled" : "disabled");
                            } catch {
                              ask(
                                backgroundTitle[ui],
                                [
                                  "Couldn’t save this setting. Try again.",
                                  "Nem sikerült menteni. Próbáld újra.",
                                  "No se pudo guardar. Inténtalo de nuevo.",
                                  "Échec de l’enregistrement. Réessayez.",
                                ][ui],
                              );
                              return;
                            }
                            agreed.current = false;
                            setBackground(value);
                          }}
                        />
                      </View>
                      <Text style={s.sub}>
                        {recognition === "device"
                          ? localConsent[ui]
                          : backgroundInfo[ui]}
                      </Text>
                    </>
                  )}
                  <View style={s.inline}>
                    <Text style={[s.title, { flex: 1 }]}>
                      {learnLabels[ui]}
                    </Text>
                    <Switch
                      accessibilityLabel={learnLabels[ui]}
                      value={learning}
                      trackColor={{ true: c.green }}
                      onValueChange={(v) => {
                        enable(v);
                        resetStyle(v);
                      }}
                    />
                  </View>
                  <Text style={s.sub}>
                    {
                      [
                        "Only style counts are saved on this phone. Turning this off clears them.",
                        "Csak stílusadatokat mentünk a telefonon. Kikapcsoláskor törlődnek.",
                        "Solo se guardan recuentos de estilo en el teléfono. Se borran al desactivar.",
                        "Seuls les compteurs de style restent sur ce téléphone. Les désactiver les efface.",
                      ][ui]
                    }
                  </Text>
                  {!lines.length && (
                    <View style={s.row}>
                      {button(
                        [
                          "Try an example",
                          "Példa megtekintése",
                          "Ver un ejemplo",
                          "Voir un exemple",
                        ][ui],
                        () => {
                          reset();
                          selectTab("live");
                          D(true);
                          const source = from < 0 ? 1 : from;
                          const example = demo(source);
                          L(example);
                          offerReplies(
                            example.map((line, i) => ({
                              ...line,
                              translation: examples[to][i],
                            })),
                            source,
                          );
                        },
                      )}
                    </View>
                  )}
                </View>
              </>
            ) : (
              <View style={s.card}>
                <Text style={s.sub}>
                  {
                    [
                      "Stop listening to change your connection or microphone settings.",
                      "A kapcsolat vagy a mikrofon beállításához állítsd le a figyelést.",
                      "Detén la escucha para cambiar la conexión o el micrófono.",
                      "Arrêtez l’écoute pour modifier la connexion ou le microphone.",
                    ][ui]
                  }
                </Text>
                <Diagnostics
                  ui={ui}
                  colors={c}
                  base={base}
                  token={token}
                  certificate={certificate}
                />
              </View>
            )}
            <View style={s.card}>
              <Text style={s.heading}>
                {["About", "Névjegy", "Acerca de", "À propos"][ui]}
              </Text>
              <View style={s.inline}>
                <Image source={yak} style={{ width: 40, height: 40 }} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={s.title}>Yakkie 0.2.40</Text>
                  <Text style={s.sub}>
                    {
                      [
                        "Built by KnowAll AI",
                        "Készítette a KnowAll AI",
                        "Creada por KnowAll AI",
                        "Créé par KnowAll AI",
                      ][ui]
                    }
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>
        )}
        {tab === "live" &&
          !voiceFailure &&
          !waitingForMic &&
          !practising &&
          !recording &&
          !busy &&
          !inlineReply &&
          !replyAfter &&
          live.state !== "connecting" &&
          live.state !== "finishing" &&
          (typing ? (
            <Composer
              ui={ui}
              destination={destination}
              colors={c}
              token={token}
              base={base}
              certificate={certificate}
              close={() => setTyping(false)}
              done={(text, meaning) => {
                remember(meaning);
                changeQueue((q) => [
                  {
                    own: true,
                    text,
                    meaning,
                    language: destination,
                    hint:
                      destination === 1 && ui === 0
                        ? hungarianGuide(text)
                        : undefined,
                  },
                  ...q
                    .filter(
                      (r) => r.text !== text || r.language !== destination,
                    )
                    .slice(0, 2),
                ]);
                setCollapsed(false);
                setTyping(false);
              }}
            />
          ) : (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 14,
                gap: 10,
                borderTopColor: c.green,
                borderTopWidth: queue.length ? 0 : 2,
                backgroundColor: queue.length ? c.surface : c.bg,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={typeLabel[ui]}
                style={s.icon}
                onPress={() => setTyping(true)}
              >
                <TypeIcon size={22} color={c.green} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={sayLabel}
                accessibilityHint={
                  [
                    "Record your own words for translation",
                    "Saját szöveg felvétele fordításhoz",
                    "Graba tus palabras para traducirlas",
                    "Enregistrez vos mots pour les traduire",
                  ][ui]
                }
                onPress={() => requestVoice()}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 8,
                  minHeight: 48,
                  paddingHorizontal: 16,
                  paddingVertical: 6,
                  backgroundColor: queue.length ? c.accent : c.surface,
                  borderRadius: 15,
                  flex: 1,

                  marginVertical: split ? 2 : 6,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Mic size={19} color={queue.length ? c.onAccent : c.green} />
                <Text
                  style={{
                    flexShrink: 1,
                    color: queue.length ? c.onAccent : c.green,
                    fontSize: 15,
                    fontWeight: "700",
                    textAlign: "center",
                  }}
                >
                  {sayLabel}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  [
                    "Common phrases",
                    "Gyakori kifejezések",
                    "Frases útiles",
                    "Expressions utiles",
                  ][ui]
                }
                onPress={() => selectTab("phrases")}
                style={{
                  minWidth: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: c.raised,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <BookOpen size={22} color={c.green} />
              </Pressable>
            </View>
          ))}
        {expandedLanguages && (
          <Modal
            transparent
            animationType="slide"
            supportedOrientations={["portrait", "landscape"]}
            onRequestClose={() => setExpandedLanguages(false)}
          >
            <View
              style={{
                flex: 1,
                justifyContent: "flex-end",
                backgroundColor: "#02061788",
              }}
            >
              <Pressable
                style={StyleSheet.absoluteFill}
                accessibilityRole="button"
                accessibilityLabel={t[19]}
                onPress={() => setExpandedLanguages(false)}
              />
              <View
                style={{
                  maxHeight: "90%",
                  width: "100%",
                  alignSelf: "center",
                  maxWidth: 680,
                  backgroundColor: c.surface,
                  borderTopLeftRadius: 22,
                  borderTopRightRadius: 22,
                }}
              >
                <ScrollView
                  contentContainerStyle={{
                    padding: 18,
                    paddingBottom: 34,
                    gap: 14,
                  }}
                >
                  <View style={s.inline}>
                    <Languages size={22} color={c.green} />
                    <Text style={[s.heading, { flex: 1 }]}>
                      {["Languages", "Nyelvek", "Idiomas", "Langues"][ui]}
                    </Text>
                    <Pressable
                      accessibilityLabel={t[19]}
                      accessibilityRole="button"
                      style={s.icon}
                      onPress={() => setExpandedLanguages(false)}
                    >
                      <X size={20} color={c.ink} />
                    </Pressable>
                  </View>
                  {live.state !== "off" ? (
                    <>
                      <LanguagePair
                        color={c.ink}
                        from={languages[from] || t[12]}
                        to={languages[to]}
                      />
                      <Text style={s.sub}>
                        {
                          [
                            "Stop listening to change languages.",
                            "A nyelvváltáshoz állítsd le a figyelést.",
                            "Detén la escucha para cambiar de idioma.",
                            "Arrêtez l’écoute pour changer de langue.",
                          ][ui]
                        }
                      </Text>
                      {button(liveCopy[ui][2], () => live.stop(), true, Square)}
                    </>
                  ) : (
                    <>
                      <View
                        onLayout={(e) =>
                          measureCard(e.nativeEvent.layout.width)
                        }
                        style={stacked ? { gap: 8 } : [s.inline, { gap: 6 }]}
                      >
                        {languageButton(
                          "from",
                          t[11],
                          languages[from] || t[12],
                        )}
                        {from >= 0 ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={
                              [
                                "Swap languages",
                                "Nyelvek cseréje",
                                "Intercambiar idiomas",
                                "Inverser les langues",
                              ][ui]
                            }
                            style={s.icon}
                            onPress={() => changeLanguages(to, from)}
                          >
                            <ArrowLeftRight size={18} color={c.green} />
                          </Pressable>
                        ) : (
                          <ArrowRight color={c.muted} size={18} />
                        )}
                        {languageButton("to", t[13], languages[to])}
                      </View>
                      {picker === "from" &&
                        select(
                          t[11],
                          from,
                          (i) => changeLanguages(i, to),
                          true,
                        )}
                      {picker === "to" &&
                        select(t[13], to, (i) => changeLanguages(from, i))}
                      {button(
                        ["Done", "Kész", "Listo", "Terminé"][ui],
                        () => setExpandedLanguages(false),
                        true,
                      )}
                    </>
                  )}
                </ScrollView>
              </View>
            </View>
          </Modal>
        )}
        {drawer && (
          <Drawer
            ui={ui}
            colors={c}
            tab={tab}
            select={selectTab}
            close={() => showDrawer(false)}
            status={
              live.state === "off"
                ? ""
                : liveCopy[ui][
                    live.state === "listening"
                      ? live.muted
                        ? 7
                        : 1
                      : live.state === "connecting"
                        ? 3
                        : 4
                  ]
            }
            stop={() => live.stop()}
            stopLabel={liveCopy[ui][2]}
          />
        )}
        {render(c)}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
function styles(c: Palette, landscape: boolean) {
  return StyleSheet.create({
    heading: {
      fontSize: 21,
      fontWeight: "700",
      letterSpacing: -0.4,
      color: c.ink,
    },
    title: { fontSize: 17, fontWeight: "600", color: c.ink },
    sub: { fontSize: 13, lineHeight: 19, color: c.muted },
    badge: {
      backgroundColor: c.raised,
      borderRadius: 10,
      color: c.muted,
      fontWeight: "600",
      fontSize: 13,
      paddingVertical: 5,
      paddingHorizontal: 10,
    },
    icon: {
      backgroundColor: c.raised,
      height: 44,
      width: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    button: {
      flexDirection: "row",
      gap: 6,
      backgroundColor: c.raised,
      paddingHorizontal: 14,
      minHeight: 44,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
    },
    active: { backgroundColor: c.accent },
    inline: { flexDirection: "row", alignItems: "center", gap: 9 },
    record: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: 44,
      paddingHorizontal: 10,
      flex: 1,
      borderRadius: 16,
      backgroundColor: c.accent,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 6,
    },
    card: {
      padding: landscape ? 12 : 14,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 20,
      backgroundColor: c.surface,
      gap: 10,
    },
    input: {
      minHeight: 48,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      color: c.ink,
      backgroundColor: c.bg,
    },
  });
}
