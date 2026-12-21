import { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import type { Palette } from "./appearance";
import { Pin, BookOpen, Volume2 } from "lucide-react-native";

import { LanguagePair } from "./LanguagePair";
import { languageNames, mic } from "./copy";
const dining = [
  [
    "Enjoy your meal!",
    "Jó étvágyat!",
    "¡Buen provecho!",
    "Bon appétit !",
    "YOH AYT-vaah-dyot",
  ],
  [
    "This is delicious!",
    "Ez nagyon finom!",
    "¡Está delicioso!",
    "C’est délicieux !",
    "EZ NAW-dyon FEE-nom",
  ],
  [
    "Yes, please.",
    "Igen, kérek.",
    "Sí, por favor.",
    "Oui, merci.",
    "EE-gen KAY-rek",
  ],
  [
    "Just a little, thanks.",
    "Csak egy kicsit, köszönöm.",
    "Solo un poco, gracias.",
    "Juste un peu, merci.",
    "CHAWK edy KEE-cheet KÖ-sö-nöm",
  ],
  [
    "No, thank you.",
    "Nem, köszönöm.",
    "No, gracias.",
    "Non, merci.",
    "NEM KÖ-sö-nöm",
  ],
  [
    "I’m full, but there’s always room for cake!",
    "Tele vagyok, de a tortának mindig van hely!",
    "¡No puedo más, pero siempre hay sitio para la tarta!",
    "Je n’ai plus faim, mais il reste toujours de la place pour le gâteau !",
    "TEH-leh VAH-dyok deh aw TOR-taah-nak MEEN-deeg vahn HEY",
  ],
  [
    "Could I have some water?",
    "Kaphatok egy kis vizet?",
    "¿Me das un poco de agua?",
    "Je peux avoir de l’eau ?",
    "KAWP-haw-tok edy keesh VEE-zet",
  ],
  [
    "What’s this called?",
    "Hogy hívják ezt?",
    "¿Cómo se llama esto?",
    "Comment ça s’appelle ?",
    "HODY HEEV-yaak ezt",
  ],
  [
    "Could you say that again?",
    "Megismételnéd?",
    "¿Puedes repetirlo?",
    "Tu peux répéter ?",
    "MEG-ish-may-tel-nayd",
  ],
  [
    "A bit slower, please.",
    "Kicsit lassabban, kérlek.",
    "Más despacio, por favor.",
    "Plus lentement, s’il te plaît.",
    "KEE-cheet LAWSH-shawb-bawn KAYR-lek",
  ],
  ["Cheers!", "Egészségünkre!", "¡Salud!", "Santé !", "EH-gaysh-shay-gün-kreh"],
  [
    "Thank you for dinner!",
    "Köszönöm a vacsorát!",
    "¡Gracias por la cena!",
    "Merci pour le dîner !",
    "KÖ-sö-nöm aw VAH-cho-raat",
  ],
];
const sections = [
  {
    label: ["Everyday", "Mindennapok", "Día a día", "Au quotidien"],
    rows: [
      ["Hello!", "Szia!", "¡Hola!", "Salut !", "SEE-yaw"],
      [
        "Nice to meet you.",
        "Örülök, hogy találkoztunk.",
        "Mucho gusto.",
        "Enchanté !",
        "Ö-rü-lök hody TAW-laal-kohz-toonk",
      ],
      [
        "I’m learning Hungarian.",
        "Magyarul tanulok.",
        "Estoy aprendiendo húngaro.",
        "J’apprends le hongrois.",
        "MAW-dyaw-rool TAW-noo-lok",
      ],
      [
        "I don’t understand.",
        "Nem értem.",
        "No entiendo.",
        "Je ne comprends pas.",
        "NEM AYR-tem",
      ],
      ...dining.slice(8, 10),
      [
        "Thank you very much.",
        "Nagyon köszönöm.",
        "Muchas gracias.",
        "Merci beaucoup.",
        "NAW-dyon KÖ-sö-nöm",
      ],
    ],
  },
  {
    label: ["Travel", "Utazás", "Viajes", "Voyage"],
    rows: [
      [
        "Where is the station?",
        "Hol van az állomás?",
        "¿Dónde está la estación?",
        "Où est la gare ?",
        "HOL vawn awz AAL-loh-maash",
      ],
      [
        "Which bus goes to the centre?",
        "Melyik busz megy a központba?",
        "¿Qué autobús va al centro?",
        "Quel bus va au centre-ville ?",
        "MEH-yeek boos mehdj aw KÖZ-pont-baw",
      ],
      [
        "Can you show me on the map?",
        "Meg tudná mutatni a térképen?",
        "¿Me lo puede enseñar en el mapa?",
        "Pouvez-vous me montrer sur la carte ?",
        "MEG tood-naa MOO-tawt-nee aw TAYR-kay-pen",
      ],
      [
        "Where is the toilet?",
        "Hol van a mosdó?",
        "¿Dónde está el baño?",
        "Où sont les toilettes ?",
        "HOL vawn aw MOSH-doh",
      ],
    ],
  },
  {
    label: ["Shopping", "Vásárlás", "Compras", "Achats"],
    rows: [
      [
        "How much is this?",
        "Mennyibe kerül ez?",
        "¿Cuánto cuesta esto?",
        "Combien ça coûte ?",
        "MEN-nyee-beh KEH-rül ez",
      ],
      [
        "Can I pay by card?",
        "Fizethetek kártyával?",
        "¿Puedo pagar con tarjeta?",
        "Je peux payer par carte ?",
        "FEE-zet-heh-tek KAAR-tyaa-vawl",
      ],
      [
        "I’m just looking, thanks.",
        "Csak nézelődöm, köszönöm.",
        "Solo estoy mirando, gracias.",
        "Je regarde, merci.",
        "CHAWK NAY-zeh-lő-döm KÖ-sö-nöm",
      ],
    ],
  },
  {
    label: ["Work", "Munka", "Trabajo", "Travail"],
    rows: [
      [
        "When does the meeting start?",
        "Mikor kezdődik a megbeszélés?",
        "¿Cuándo empieza la reunión?",
        "Quand commence la réunion ?",
        "MEE-kor KEZ-dő-deek aw MEG-bes-say-laysh",
      ],
      [
        "Can you send it to me?",
        "El tudod küldeni?",
        "¿Me lo puedes enviar?",
        "Tu peux me l’envoyer ?",
        "EL TOO-dod KÜL-deh-nee",
      ],
      [
        "Let’s talk tomorrow.",
        "Beszéljünk holnap.",
        "Hablemos mañana.",
        "Parlons-en demain.",
        "BEH-sayl-yünk HOL-nawp",
      ],
    ],
  },
  { label: ["Dining", "Étkezés", "Comidas", "À table"], rows: dining },
];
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
