import { File, Paths } from "expo-file-system";
import { useState } from "react";
const night = {
  bg: "#020617",
  surface: "#0f172a",
  raised: "#1e293b",
  line: "#25334c",
  ink: "#f8fafc",
  muted: "#afbdd2",
  accent: "#9dff0a",
  onAccent: "#0f172a",
  green: "#adfa52",
  danger: "#ffa9a9",
  speakers: ["#87dbfc", "#e6b2ff", "#a3e635", "#fdba74", "#c4b5fd"],
};
const day = {
  bg: "#f1f5f9",
  surface: "#ffffff",
  raised: "#e6edf5",
  line: "#cbd5e1",
  ink: "#0f172a",
  muted: "#475569",
  accent: "#9dff0a",
  onAccent: "#0f172a",
  green: "#385900",
  danger: "#991b1b",
  speakers: ["#0e6574", "#753c99", "#436700", "#9a3412", "#6b21a8"],
};
export type Palette = typeof day;
function preference() {
  return new File(Paths.document, "appearance.txt");
}
function initial() {
  try {
    const f = preference();
    return !f.exists || f.textSync() !== "light";
  } catch {
    return true;
  }
}
export function useAppearance() {
  const [dark, setDark] = useState(initial);
  function toggle() {
    setDark(!dark);
    try {
      preference().write(dark ? "light" : "dark");
    } catch {
      /* The choice still applies to this session. */
    }
  }
  return { dark, toggle, colors: dark ? night : day };
}

export function speakerColor(c: Palette, id: number) {
  return id < 0 ? c.muted : c.speakers[id % c.speakers.length];
}
