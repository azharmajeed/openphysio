import { colors } from "@openphysio/ui-tokens";
import { View } from "react-native";
import Svg, { Polyline, Rect } from "react-native-svg";
import { useUniwind } from "uniwind";
import { Text } from "@/components/ui/text";

const W = 300;
const H = 80;

type Tone = "primary" | "good" | "watch";
const useTone = (tone: Tone) => colors[useUniwind().theme === "dark" ? "dark" : "light"][tone];

/** Bars, oldest left; the last bar (this week) is solid, the rest faded. */
export function Bars({ values, tone = "primary" }: { values: number[]; tone?: Tone }) {
  const fill = useTone(tone);
  const max = Math.max(...values, 1);
  const bw = W / values.length;
  return (
    <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
      {values.map((v, i) => (
        <Rect key={i} x={i * bw + 2} y={H - (v / max) * H} width={bw - 4} height={(v / max) * H} fill={fill} opacity={i === values.length - 1 ? 1 : 0.55} />
      ))}
    </Svg>
  );
}

export function Line({ values, tone = "good" }: { values: number[]; tone?: Tone }) {
  const stroke = useTone(tone);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const span = max - min || 1;
  const pts = values.map((v, i) => `${values.length > 1 ? (i / (values.length - 1)) * W : W / 2},${H - 4 - ((v - min) / span) * (H - 8)}`).join(" ");
  return (
    <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
      <Polyline points={pts} fill="none" stroke={stroke} strokeWidth={3} />
    </Svg>
  );
}

/** A section on the Progress screen: title, one line of context, then the chart. Plain, with a hairline above (no box). */
export const Card = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <View className="gap-1 border-t border-border py-4">
    <Text variant="title">{title}</Text>
    {sub ? <Text variant="muted">{sub}</Text> : null}
    {children}
  </View>
);
