export const styles = ["brief", "warm", "playful", "curious"];
export function classify(value) {
  const text = value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  if (
    /\b(joke|funny|haha|hilarious|kidding|laugh|lol|cheeky|vicc|vicces|broma|jaja|chiste|blague|mdr|drole)\b|😂|🤣/.test(
      text,
    )
  )
    return "playful";
  if (
    /\?|^(what|why|how|can|where|when|which|who|miert|hol|hogyan|mikor|quien|como|cuando|donde|comment|pourquoi|quand|ou)\b/.test(
      text,
    )
  )
    return "curious";
  if (
    /\b(please|thank|thanks|love|nice|wonderful|great|glad|koszonom|koszi|szivesen|gracias|por favor|merci|volontiers)\b/.test(
      text,
    ) ||
    text.endsWith("!")
  )
    return "warm";
  return "brief";
}
export function readStyles(data) {
  return styles.map((_, i) =>
    Array.isArray(data) &&
    Number.isInteger(data[i]) &&
    data[i] >= 0 &&
    data[i] <= 100
      ? data[i]
      : 0,
  );
}
export function learn(counts, text) {
  const bucket = classify(text);
  return readStyles(counts).map((n, i) =>
    Math.min(100, Math.round(n * 0.94) + (styles[i] === bucket ? 10 : 0)),
  );
}
export function preferred(counts) {
  const scores = readStyles(counts);
  return Math.max(...scores) > 0
    ? styles[scores.indexOf(Math.max(...scores))]
    : "mixed";
}
export function rank(options, style) {
  const score = (item) => Number(classify(item.meaning || "") === style);
  return [...options].sort((a, b) => score(b) - score(a));
}
