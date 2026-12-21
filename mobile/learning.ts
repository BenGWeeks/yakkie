import { File, Paths } from "expo-file-system";
import { learn, preferred, readStyles } from "./stylePreferences";
const file = () => new File(Paths.document, "reply-style.json");
function load() {
  try {
    const f = file();
    if (f.exists) {
      const data = JSON.parse(f.textSync());
      return {
        enabled: data.enabled !== false,
        counts: readStyles(data.counts),
      };
    }
  } catch {
    /* Start with defaults on an unreadable file. */
  }
  return { enabled: true, counts: readStyles([]) };
}
let profile = load();
function save() {
  try {
    file().write(JSON.stringify(profile));
  } catch {
    /* Current session only if storage is full. */
  }
}
export function learningEnabled() {
  return profile.enabled;
}
export function resetStyle(enabled = profile.enabled) {
  profile = { enabled, counts: readStyles([]) };
  save();
}
export function remember(text?: string) {
  if (!profile.enabled || !text?.trim()) return;
  profile.counts = learn(profile.counts, text);
  save();
}
export function style() {
  return profile.enabled ? preferred(profile.counts) : "mixed";
}
