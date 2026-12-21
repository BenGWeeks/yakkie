import {
  AudioLines,
  MessagesSquare,
  Bookmark,
  Server,
  Zap,
  ArrowUpRight,
} from "lucide-react";

const content = [
  [
    "Get Yakkie for Android",
    "Your words, your server.",
    "Follow the conversation",
    "Read the original beside the translation. Give familiar voices names and scroll back when you miss a line.",
    "Find your own reply",
    "Choose a suggestion or say it your way. Hear the pronunciation before you try it out loud.",
    "Remember the good bits",
    "Save words on your phone. Share a word and its meaning without sharing the conversation.",
    "Self-hosting recommended",
    "Run the gateway and AI models on hardware you control. Connect your phone over a private network. You choose where speech goes and what your services keep.",
    "How to connect",
    "Coming soon",
    "Prefer a hosted option? The plan is to pay a Lightning invoice without signing up or giving us your name or email. Cloud would process the audio you send. Your phone won’t switch automatically.",
    "Built by KnowAll AI",
  ],
  [
    "Yakkie Androidra",
    "Saját szavak, saját szerver.",
    "Kövesd a beszélgetést",
    "Olvasd az eredetit és a fordítást egymás mellett. Nevezd el az ismerős hangokat, és görgess vissza, ha lemaradtál.",
    "Válaszolj természetesen",
    "Válassz egy javaslatot, vagy mondd el saját szavaiddal. Hallgasd meg a kiejtést, mielőtt megszólalsz.",
    "Jegyezd meg a szavakat",
    "Ments szavakat a telefonodra. Oszd meg a szót és a jelentését a beszélgetés nélkül.",
    "Saját szervert ajánlunk",
    "Futtasd az átjárót és a modelleket a saját eszközeiden. Csatlakozz magánhálózaton. Te döntöd el, hová kerül a hang és mit tárolnak a szolgáltatásaid.",
    "Csatlakozás",
    "Hamarosan",
    "A felhőt választanád? A tervek szerint Lightning-számlával fizethetsz regisztráció, név és e-mail nélkül. A felhő feldolgozná a beküldött hangot. A telefon nem vált át automatikusan.",
    "Készítette a KnowAll AI",
  ],
  [
    "Yakkie para Android",
    "Tus palabras, tu servidor.",
    "Sigue la conversación",
    "Lee el original junto a la traducción. Pon nombre a las voces conocidas y vuelve atrás si te pierdes algo.",
    "Responde a tu manera",
    "Elige una sugerencia o usa tus propias palabras. Escucha la pronunciación antes de hablar.",
    "Recuerda lo aprendido",
    "Guarda palabras en tu móvil. Comparte una palabra y su significado sin compartir la conversación.",
    "Recomendamos tu propio servidor",
    "Ejecuta la pasarela y los modelos en tus equipos. Conecta el móvil por una red privada. Tú decides dónde se procesa el audio y qué guardan tus servicios.",
    "Cómo conectar",
    "Próximamente",
    "¿Prefieres la nube? Planeamos aceptar pagos con una factura Lightning sin pedir registro, nombre ni correo. La nube procesaría el audio que envíes. El móvil nunca cambiará de servicio automáticamente.",
    "Creada por KnowAll AI",
  ],
  [
    "Yakkie pour Android",
    "Vos mots, votre serveur.",
    "Suivez la conversation",
    "Lisez le texte original et sa traduction. Nommez les voix familières et remontez le fil si vous avez manqué une phrase.",
    "Trouvez vos mots",
    "Choisissez une suggestion ou dictez votre réponse. Écoutez la prononciation avant de vous lancer.",
    "Retenez les mots utiles",
    "Gardez vos mots sur votre téléphone. Partagez un mot et son sens sans partager la conversation.",
    "Nous recommandons l’auto-hébergement",
    "Hébergez la passerelle et les modèles sur votre matériel. Connectez le téléphone via un réseau privé. Vous décidez où traiter le son et quelles données conserver.",
    "Comment se connecter",
    "Bientôt",
    "Vous préférez le cloud ? Nous prévoyons un paiement par facture Lightning sans inscription, nom ni adresse e-mail. Le cloud traiterait le son envoyé. Votre téléphone ne changera jamais de service automatiquement.",
    "Créé par KnowAll AI",
  ],
];
export function Download({ ui }: { ui: number }) {
  return (
    <a
      className="inline-flex items-center gap-1 py-3 text-base font-bold underline underline-offset-4"
      href="https://github.com/BenGWeeks/yakkie/releases/latest"
    >
      {content[ui][0]}
      <ArrowUpRight size={17} />
    </a>
  );
}
export function Credit({ ui }: { ui: number }) {
  return <span>{content[ui][13]}</span>;
}
export function Benefits({ ui }: { ui: number }) {
  const t = content[ui];
  return (
    <section className="border-t border-stroke py-12 wide:py-16">
      <h2 className="mt-0 mb-9">{t[1]}</h2>
      <div className="grid gap-8 wide:grid-cols-3">
        {[AudioLines, MessagesSquare, Bookmark].map((Icon, i) => (
          <div key={i}>
            <Icon className="mb-3 text-accent" size={27} />
            <h3 className="text-xl font-bold">{t[2 + i * 2]}</h3>
            <p className="mt-2 text-muted">{t[3 + i * 2]}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 grid overflow-hidden rounded-3xl border border-stroke wide:grid-cols-2">
        <div className="bg-reply p-6 wide:p-9">
          <Server className="text-accent" />
          <h3 className="mt-4 text-2xl font-bold">{t[8]}</h3>
          <p className="my-3">{t[9]}</p>
          <details>
            <summary className="text-accent">{t[10]}</summary>
            <p>
              {
                [
                  "In Settings, choose Self-hosted and import the setup file from your gateway administrator. Test the connection before listening. Ask everyone for permission first.",
                  "A beállításokban válaszd a Saját szerver lehetőséget, és importáld a rendszergazdától kapott fájlt. Teszteld a kapcsolatot, és kérj engedélyt mindenkitől.",
                  "En Ajustes, elige Servidor propio e importa el archivo de tu administrador. Prueba la conexión y pide permiso a todos antes de escuchar.",
                  "Dans Réglages, choisissez Auto-hébergement et importez le fichier de votre administrateur. Testez la connexion et demandez l’accord de tous avant d’écouter.",
                ][ui]
              }
            </p>
          </details>
        </div>
        <div className="bg-surface p-6 wide:p-9">
          <Zap className="text-accent" />
          <h3 className="mt-4 text-2xl font-bold">Yakkie Cloud</h3>
          <p className="label my-2 uppercase">{t[11]}</p>
          <p className="text-muted">{t[12]}</p>
        </div>
      </div>
    </section>
  );
}
