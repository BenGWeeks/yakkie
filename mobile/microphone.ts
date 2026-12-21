import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
} from "expo-audio";
import { AppState } from "react-native";

// The Android permission activity temporarily pauses the app, even on some grants.
export async function microphonePermission() {
  if ((await getRecordingPermissionsAsync()).granted) return true;
  const permission = await requestRecordingPermissionsAsync();
  if (!permission.granted) return false;
  for (let i = 0; i < 20 && AppState.currentState !== "active"; i++)
    await new Promise((resolve) => setTimeout(resolve, 50));
  return AppState.currentState === "active";
}
