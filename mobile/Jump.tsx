import { useRef, useState } from "react";
import {
  Pressable,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type LayoutChangeEvent,
} from "react-native";
import { ArrowDown } from "lucide-react-native";
import type { Palette } from "./appearance";
import { hasMoreBelow } from "./liveQueue";

export function useScrollGap(bottomSpace: number) {
  const measurements = useRef({ height: 0, viewport: 0, offset: 0 });
  const [below, setBelow] = useState(false);
  function update(change: Partial<typeof measurements.current>) {
    const { height, viewport, offset } = Object.assign(
      measurements.current,
      change,
    );
    setBelow(hasMoreBelow(height, viewport, offset, bottomSpace));
  }
  const onScroll = ({
    nativeEvent: e,
  }: NativeSyntheticEvent<NativeScrollEvent>) =>
    update({
      offset: e.contentOffset.y,
      height: e.contentSize.height,
      viewport: e.layoutMeasurement.height,
    });
  return {
    below,
    events: {
      scrollEventThrottle: 16,
      onLayout: (e: LayoutChangeEvent) =>
        update({ viewport: e.nativeEvent.layout.height }),
      onContentSizeChange: (_: number, height: number) => update({ height }),
      onScroll,
      onScrollEndDrag: onScroll,
      onMomentumScrollEnd: onScroll,
    },
  };
}

export function Jump({
  ui,
  colors: c,
  onPress,
}: {
  ui: number;
  colors: Palette;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        ["Jump to latest", "Legutóbbihoz", "Ir al último", "Aller au dernier"][
          ui
        ]
      }
      onPress={onPress}
      style={({ pressed }) => ({
        position: "absolute",
        bottom: 10,
        alignSelf: "center",
        zIndex: 2,
        elevation: 4,
        alignItems: "center",
        justifyContent: "center",
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: c.accent,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <ArrowDown color={c.onAccent} size={24} />
    </Pressable>
  );
}
