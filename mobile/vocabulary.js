export const words = [
  ["lion", "oroszlán", "león", "lion"],
  ["water", "víz", "agua", "eau"],
  ["bread", "kenyér", "pan", "pain"],
  ["soup", "leves", "sopa", "soupe"],
  ["apple", "alma", "manzana", "pomme"],
  ["dinner", "vacsora", "cena", "dîner"],
  ["coffee", "kávé", "café", "café"],
  ["table", "asztal", "mesa", "table"],
  ["milk", "tej", "leche", "lait"],
  ["family", "család", "familia", "famille"],
  ["friend", "barát", "amigo", "ami"],
  ["garden", "kert", "jardín", "jardin"],
  ["spoon", "kanál", "cuchara", "cuillère"],
  ["bird", "madár", "pájaro", "oiseau"],
  ["cheese", "sajt", "queso", "fromage"],
  ["fish", "hal", "pescado", "poisson"],
  ["salt", "só", "sal", "sel"],
  ["cake", "torta", "tarta", "gâteau"],
  ["glass", "pohár", "vaso", "verre"],
  ["flower", "virág", "flor", "fleur"],
  ["thank you", "köszönöm", "gracias", "merci"],
  ["breakfast", "reggeli", "desayuno", "petit déjeuner"],
  ["house", "ház", "casa", "maison"],
  ["butter", "vaj", "mantequilla", "beurre"],
  ["plate", "tányér", "plato", "assiette"],
  ["honey", "méz", "miel", "miel"],
  ["fork", "villa", "tenedor", "fourchette"],
  ["chicken", "csirke", "pollo", "poulet"],
  ["grapes", "szőlő", "uvas", "raisin"],
  ["lunch", "ebéd", "almuerzo", "déjeuner"],
  ["knife", "kés", "cuchillo", "couteau"],
];
words.push(
  ["yes", "igen", "sí", "oui"],
  ["no", "nem", "no", "non"],
  ["today", "ma", "hoy", "aujourd’hui"],
  ["tomorrow", "holnap", "mañana", "demain"],
  ["please", "kérem", "por favor", "s’il vous plaît"],
  ["hello", "szia", "hola", "bonjour"],
  ["blue", "kék", "azul", "bleu"],
  ["black", "fekete", "negro", "noir"],
  ["tea", "tea", "té", "thé"],
  ["water", "vizet", "agua", "eau"],
  ["tea", "teát", "té", "thé"],
);
// Append only. Bookmarks and recent matches use these stable row numbers.
words.push(
  ["river", "folyó", "río", "rivière"],
  ["bridge", "híd", "puente", "pont"],
  ["station", "állomás", "estación", "gare"],
  ["train", "vonat", "tren", "train"],
  ["bus", "busz", "autobús", "bus"],
  ["ticket", "jegy", "billete", "billet"],
  ["airport", "repülőtér", "aeropuerto", "aéroport"],
  ["street", "utca", "calle", "rue"],
  ["city", "város", "ciudad", "ville"],
  ["old town", "óváros", "casco antiguo", "vieille ville"],
  ["beautiful", "gyönyörű", "precioso", "magnifique"],
  ["lake", "tó", "lago", "lac"],
  ["mountain", "hegy", "montaña", "montagne"],
  ["park", "park", "parque", "parc"],
  ["museum", "múzeum", "museo", "musée"],
  ["market", "piac", "mercado", "marché"],
  ["hotel", "szálloda", "hotel", "hôtel"],
  ["room", "szoba", "habitación", "chambre"],
  ["key", "kulcs", "llave", "clé"],
  ["map", "térkép", "mapa", "carte"],
  ["car", "autó", "coche", "voiture"],
  ["bicycle", "kerékpár", "bicicleta", "vélo"],
  ["shop", "bolt", "tienda", "magasin"],
  ["money", "pénz", "dinero", "argent"],
  ["price", "ár", "precio", "prix"],
  ["cheap", "olcsó", "barato", "bon marché"],
  ["expensive", "drága", "caro", "cher"],
  ["open", "nyitva", "abierto", "ouvert"],
  ["closed", "zárva", "cerrado", "fermé"],
  ["morning", "reggel", "mañana", "matin"],
  ["afternoon", "délután", "tarde", "après-midi"],
  ["evening", "este", "noche", "soir"],
  ["night", "éjszaka", "noche", "nuit"],
  ["yesterday", "tegnap", "ayer", "hier"],
  ["now", "most", "ahora", "maintenant"],
  ["later", "később", "más tarde", "plus tard"],
  ["soon", "hamarosan", "pronto", "bientôt"],
  ["weekend", "hétvége", "fin de semana", "week-end"],
  ["week", "hét", "semana", "semaine"],
  ["minute", "perc", "minuto", "minute"],
  ["time", "idő", "tiempo", "temps"],
  ["rain", "eső", "lluvia", "pluie"],
  ["sun", "nap", "sol", "soleil"],
  ["snow", "hó", "nieve", "neige"],
  ["wind", "szél", "viento", "vent"],
  ["cold", "hideg", "frío", "froid"],
  ["warm", "meleg", "caliente", "chaud"],
  ["school", "iskola", "escuela", "école"],
  ["work", "munka", "trabajo", "travail"],
  ["meeting", "értekezlet", "reunión", "réunion"],
  ["phone", "telefon", "teléfono", "téléphone"],
  ["book", "könyv", "libro", "livre"],
  ["music", "zene", "música", "musique"],
  ["film", "film", "película", "film"],
  ["dog", "kutya", "perro", "chien"],
  ["cat", "macska", "gato", "chat"],
  ["child", "gyerek", "niño", "enfant"],
  ["mother", "anya", "madre", "mère"],
  ["father", "apa", "padre", "père"],
  ["birthday", "születésnap", "cumpleaños", "anniversaire"],
  ["happy", "boldog", "feliz", "heureux"],
  ["good", "jó", "bueno", "bon"],
  ["delicious", "finom", "delicioso", "délicieux"],
  ["again", "újra", "otra vez", "encore"],
  ["together", "együtt", "juntos", "ensemble"],
  ["here", "itt", "aquí", "ici"],
  ["there", "ott", "allí", "là"],
  ["where", "hol", "dónde", "où"],
  ["when", "mikor", "cuándo", "quand"],
  ["why", "miért", "por qué", "pourquoi"],
  ["how much", "mennyi", "cuánto", "combien"],
  ["maybe", "talán", "quizás", "peut-être"],
  ["of course", "persze", "por supuesto", "bien sûr"],
  ["good morning", "jó reggelt", "buenos días", "bonjour"],
  ["good evening", "jó estét", "buenas noches", "bonsoir"],
  ["good night", "jó éjszakát", "buenas noches", "bonne nuit"],
  ["you're welcome", "szívesen", "de nada", "de rien"],
  ["thanks", "köszi", "gracias", "merci"],
  ["sorry", "bocsánat", "perdón", "pardon"],
  ["slowly", "lassan", "despacio", "lentement"],
  ["more slowly", "lassabban", "más despacio", "plus lentement"],
  ["I understand", "értem", "entiendo", "je comprends"],
  ["I don't understand", "nem értem", "no entiendo", "je ne comprends pas"],
  ["scorpion", "skorpió", "escorpión", "scorpion"],
);
function normal(value) {
  return (
    " " +
    value
      .toLowerCase()
      .normalize("NFC")
      .replace(/[^a-zà-öø-ÿőűœ]+/g, " ")
      .trim() +
    " "
  );
}
const normalized = words.map((row) => row.map(normal));
export function matchedWords(text, translation, language, target) {
  if (
    !text ||
    !translation ||
    language === target ||
    !words[0][language] ||
    !words[0][target]
  )
    return [];
  const phrase = normal(text),
    meaning = normal(translation);
  // Match both languages. Prefer a whole expression over a shorter phrase inside it.
  const matches = [];
  for (const [id, row] of normalized.entries()) {
    const pos = phrase.indexOf(row[language]);
    if (pos >= 0 && meaning.includes(row[target]))
      matches.push({ id, pos, end: pos + row[language].length });
  }
  matches.sort((a, b) => a.pos - b.pos || b.end - a.end);
  const ids = [];
  let end = 0;
  for (const match of matches) {
    if (match.pos < end) continue;
    ids.push(match.id);
    end = match.end - 1;
  }
  return ids;
}
export function keyword(text, translation, language, ui) {
  const [id] = matchedWords(text, translation, language, ui);
  if (id !== undefined)
    return { word: words[id][language], meaning: words[id][ui] };
}

// Decide once as each line arrives. Scrolling, trimming history and stopping
// listening must not move a tip to a different card.
export function withTips(previous, incoming, from, ui, codes) {
  const recent = previous.slice(-30).map((line) => line.tip?.key);
  return incoming.map((line) => {
    const lang = line.language ? codes.indexOf(line.language) : from;
    let tip;
    if (!line.reply) {
      for (const id of matchedWords(line.text, line.translation, lang, ui)) {
        const key = lang + ":" + normalized[id][lang];
        if (recent.includes(key)) continue;
        tip = { id, lang, key };
        break;
      }
    }
    recent.push(tip?.key);
    if (recent.length > 30) recent.shift();
    return { ...line, tip };
  });
}
