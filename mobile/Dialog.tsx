import { useState } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  type AlertButton,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Palette } from "./appearance";
export type Ask = (
  title: string,
  message?: string,
  buttons?: AlertButton[],
) => void;
export function useDialog() {
  const [dialog, set] = useState<{
    title: string;
    message?: string;
    buttons: AlertButton[];
  } | null>(null);
  const ask: Ask = (title, message, buttons = [{ text: "OK" }]) =>
    set({ title, message, buttons });
  function render(c: Palette) {
    if (!dialog) return null;
    const cancel = () => {
      set(null);
      dialog?.buttons.find((b) => b.style === "cancel")?.onPress?.();
    };
    return (
      <Modal
        visible
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={cancel}
      >
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: "#00000099",
            justifyContent: "flex-end",
            padding: 14,
          }}
        >
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: c.surface,
              borderRadius: 24,
              padding: 20,
              gap: 16,
              maxWidth: 510,
              alignSelf: "center",
              width: "100%",
              maxHeight: "100%",
              borderWidth: 1,
              borderColor: c.line,
            }}
          >
            <ScrollView style={{ flexGrow: 0 }}>
              <Text
                accessibilityRole="header"
                style={{ fontSize: 22, fontWeight: "700", color: c.ink }}
              >
                {dialog.title}
              </Text>
              {!!dialog.message && (
                <Text
                  style={{
                    fontSize: 16,
                    lineHeight: 23,
                    color: c.muted,
                    marginTop: 10,
                  }}
                >
                  {dialog.message}
                </Text>
              )}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {dialog.buttons.map((b) => {
                const primary =
                  b.style !== "cancel" && b.style !== "destructive";
                return (
                  <Pressable
                    key={b.text}
                    accessibilityRole="button"
                    onPress={() => {
                      set(null);
                      b.onPress?.();
                    }}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 15,
                      padding: 8,
                      backgroundColor: primary ? c.accent : c.raised,
                    }}
                  >
                    <Text
                      style={{
                        fontWeight: "700",
                        fontSize: 16,
                        textAlign: "center",
                        color: primary
                          ? c.onAccent
                          : b.style === "destructive"
                            ? c.danger
                            : c.ink,
                      }}
                    >
                      {b.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    );
  }
  return { ask, render };
}
