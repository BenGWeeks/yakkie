import { NativeModules } from "react-native";

const headphones = NativeModules.YakkieHeadphones;

export async function hear(text: string, language: number): Promise<void> {
  if (!headphones) throw new Error("Headphone playback unavailable");
  await headphones.hear(text, language);
}

export function stopHear(): void {
  headphones?.stopHear();
}
