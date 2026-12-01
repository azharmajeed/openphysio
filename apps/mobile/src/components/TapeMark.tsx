import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Svg, { Polygon } from "react-native-svg";
import { colors } from "@openphysio/ui-tokens";
import { useUniwind } from "uniwind";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

const CUT = 4;

type Props = { children?: string; tone?: "tape" | "skin"; className?: string };

/**
 * A tape strip with slanted cut ends. Without children it is a bar (tab indicator, selected chip,
 * current step): size it with className. With a string child it is a label ("Protected").
 */
export function TapeMark({ children, tone = "tape", className }: Props) {
  const { theme } = useUniwind();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const { w, h } = size;
  const cut = Math.min(CUT, h / 2);
  return (
    <View onLayout={onLayout} className={cn(children ? "self-start px-3 py-[3px]" : "h-1", className)}>
      <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
        <Polygon
          points={`${cut},0 ${w},0 ${w - cut},${h} 0,${h}`}
          fill={tone === "skin" ? colors[theme].skin : colors[theme].primary}
        />
      </Svg>
      {children ? (
        <Text className={cn("font-body-bold text-[13px] leading-[18px]", tone === "skin" ? "text-[#3A2A18]" : "text-primary-foreground")}>
          {children}
        </Text>
      ) : null}
    </View>
  );
}
