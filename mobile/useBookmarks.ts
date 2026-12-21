import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";
import { words } from "./vocabulary";
const file = () => new File(Paths.document, "bookmarks.json");
function read(): number[] {
  try {
    const f = file();
    const ids = f.exists ? JSON.parse(f.textSync()) : [];
    if (Array.isArray(ids))
      return ids.filter(
        (i) => Number.isInteger(i) && i >= 0 && i < words.length,
      );
  } catch {
    /* Keep vocabulary available if storage is unavailable. */
  }
  return [];
}
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
let state = { saved: read(), failed: false };
function toggle(id: number) {
  const saved = state.saved.includes(id)
    ? state.saved.filter((i) => i !== id)
    : [...state.saved, id];
  try {
    file().write(JSON.stringify(saved));
    state = { saved, failed: false };
  } catch {
    state = { saved, failed: true };
  }
  listeners.forEach((f) => f());
}
export function useBookmarks() {
  return { ...useSyncExternalStore(subscribe, () => state), toggle };
}
