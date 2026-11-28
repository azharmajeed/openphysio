import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { colors, duration } from "@openphysio/ui-tokens";
import { useUniwind } from "uniwind";
import { Text } from "@/components/ui/text";
import type { State } from "./state";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const STROKE = 10;

type Props = { value: number; label?: string; state?: State; size?: number };

/** Progress ring, value 0-1 with the label centred. Arc colour: state colour, else primary. */
export function Ring({ value, label, state, size = 96 }: Props) {
  const { theme } = useUniwind();
  const palette = colors[theme === "light" ? "light" : "dark"];
  const r = (size - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(v, { duration: duration.slow });
  }, [v, progress]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - progress.value) }));
  return (
    <View
      style={{ width: size, height: size }}
      className="items-center justify-center"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
    >
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={palette.muted} strokeWidth={STROKE} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={state ? palette[state] : palette.primary}
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          animatedProps={animatedProps}
        />
      </Svg>
      {label !== undefined && <Text className="text-lg font-semibold">{label}</Text>}
    </View>
  );
}
