import { File, Paths } from "expo-file-system";
import { AppState } from "react-native";
import { addMatches, dayNumber, prune } from "./recentWords";
import { codes } from "./copy";
import type { Line } from "./clip";
type Entry = [number, number, number];
const storage = () => new File(Paths.document, "recent-words.json");
const listeners = new Set<() => void>();
function load() {
  try {
    const f = storage();
    if (f.exists) {
      const data = JSON.parse(f.textSync());
      if (data.enabled === false)
        return { enabled: false, entries: [] as Entry[] };
      return {
        enabled: true,
        entries: prune(data.entries, dayNumber()) as Entry[],
      };
    }
  } catch {
    /* Leave the word list available when storage is unavailable. */
  }
  return { enabled: true, entries: [] as Entry[] };
}
let state = { ...load(), failed: false };
function save(enabled: boolean, entries: Entry[]) {
  let failed = false;
  try {
    storage().write(JSON.stringify({ enabled, entries }));
  } catch {
    failed = true;
  }
  state = { enabled, entries, failed };
  listeners.forEach((fn) => fn());
}
export function heard() {
  return state;
}
export function subscribeHeard(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function resetHeard(enabled: boolean) {
  save(enabled, []);
}
export function hear(lines: Line[], from: number, to: number) {
  if (!state.enabled) return;
  const entries = addMatches(
    state.entries,
    lines,
    from,
    to,
    codes,
    dayNumber(),
  ) as Entry[];
  if (
    entries.length !== state.entries.length ||
    entries.some((e, i) => e !== state.entries[i])
  )
    save(true, entries);
}
function expire() {
  if (state.enabled) hear([], 0, 0);
}
try {
  if (storage().exists) save(state.enabled, state.entries);
} catch {
  /* Storage can be unavailable. */
}
AppState.addEventListener("change", (s) => {
  if (s === "active") expire();
});
