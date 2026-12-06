import { useEffect, useId, useRef } from "react";
import { Pressable, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, G, Path } from "react-native-svg";
import type { BodyArea, Side } from "@openphysio/core";
import { colors, duration } from "@openphysio/ui-tokens";
import { useUniwind } from "uniwind";
import { humanizeId } from "../profile/model";
import { bbox, HEAD, MAPS, MIRROR, ringCentres, SEAMS, SILHOUETTE, VIEW_H, VIEW_W, type Shape as ShapeSet, type View as BodyView } from "./bodymap/regions";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING_STROKE = 2.2;
const RING_DASH = "3 2";
const SEAM_STROKE = 1.2;

export type Injured = { area: BodyArea; side?: Side | null };
type Props = {
  view: BodyView;
  /** Catalogue muscle group ids: primary (tape) and secondary (skin). */
  primary?: string[];
  secondary?: string[];
  /** Injured areas get a dashed watch ring (the groin has none: nothing is drawn there). */
  injured?: Injured[];
  /** Makes each region a button. Without it the figure is one image. */
  onPress?: (muscleId: string) => void;
  /** Rendered height; width follows the figure. */
  height?: number;
};

type Fill = "primary" | "secondary" | null;
type Palette = (typeof colors)["light"] | (typeof colors)["dark"];

/** One left-half (or centre) shape: grey base, plus a selection colour that grows from the shape's centre in 200 ms. */
function Shape({ d, mirror, fill, palette, uid }: { d: string; mirror: boolean; fill: Fill; palette: Palette; uid: string }) {
  const b = bbox(d);
  const progress = useSharedValue(fill ? 1 : 0);
  const last = useRef<Exclude<Fill, null>>("primary");
  if (fill) last.current = fill;
  useEffect(() => {
    // ReduceMotion.System: completes instantly when the device asks for reduced motion.
    progress.value = withTiming(fill ? 1 : 0, { duration: duration.base, reduceMotion: ReduceMotion.System });
  }, [fill, progress]);
  const reach = Math.hypot(b.w, b.h) / 2;
  const animatedProps = useAnimatedProps(() => ({ r: reach * progress.value }));
  return (
    <G transform={mirror ? MIRROR : undefined}>
      <Defs>
        <ClipPath id={uid}>
          <AnimatedCircle cx={b.x + b.w / 2} cy={b.y + b.h / 2} animatedProps={animatedProps} />
        </ClipPath>
      </Defs>
      <Path d={d} fill={palette.border} />
      <Path d={d} fill={last.current === "primary" ? palette.primary : palette.skin} clipPath={`url(#${uid})`} />
    </G>
  );
}

/** Every drawn piece of a region: left-half shapes (and their mirror) and centre shapes. */
function parts(m: string, s: ShapeSet, view: BodyView) {
  return [
    ...(s.half ?? []).flatMap((d, i) =>
      // the viewer's-left half is the subject's right from the front, the subject's left from the back
      [false, true].map((mirror) => ({ d, mirror, k: `${m}-h${i}-${mirror}`, side: mirror === (view === "front") ? "left" : "right" })),
    ),
    ...(s.centre ?? []).map((d, i) => ({ d, mirror: false, k: `${m}-c${i}`, side: "" })),
  ];
}

/** Body map, front or back: neutral silhouette, regions keyed by catalogue muscle group id, mirrored left/right. */
export function BodyMap({ view, primary = [], secondary = [], injured = [], onPress, height = 200 }: Props) {
  const { theme } = useUniwind();
  const palette = colors[theme === "light" ? "light" : "dark"];
  const id = useId();
  const width = (height * VIEW_W) / VIEW_H;
  const regions = Object.entries(MAPS[view]);
  const stateOf = (m: string): Fill => (primary.includes(m) ? "primary" : secondary.includes(m) ? "secondary" : null);
  const marked = [...primary, ...secondary].filter((m) => m in MAPS[view]);
  const summary =
    `${view} body map` +
    (marked.length ? `, ${marked.map(humanizeId).join(" and ").toLowerCase()} highlighted` : "") +
    (injured.length ? `, ${injured.map((i) => `${i.side && i.side !== "both" ? `${i.side} ` : ""}${humanizeId(i.area).toLowerCase()}`).join(" and ")} injured` : "");
  const hit = (d: string, mirror: boolean) => {
    const b = bbox(d);
    const x = mirror ? VIEW_W - b.x - b.w : b.x;
    return {
      position: "absolute" as const,
      left: `${(x / VIEW_W) * 100}%` as const,
      top: `${(b.y / VIEW_H) * 100}%` as const,
      width: `${(b.w / VIEW_W) * 100}%` as const,
      height: `${(b.h / VIEW_H) * 100}%` as const,
    };
  };
  return (
    <View
      style={{ width, height }}
      accessible={!onPress}
      accessibilityRole={onPress ? undefined : "image"}
      accessibilityLabel={onPress ? undefined : summary}
    >
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Circle cx={HEAD.cx} cy={HEAD.cy} r={HEAD.r} fill={palette.muted} />
        <Path d={SILHOUETTE} fill={palette.muted} />
        <Path d={SILHOUETTE} fill={palette.muted} transform={MIRROR} />
        {regions.map(([m, s]) => {
          const fill = stateOf(m);
          return parts(m, s, view).map(({ d, mirror, k }) => (
            <Shape key={k} d={d} mirror={mirror} fill={fill} palette={palette} uid={`${id}-${view}-${k}`} />
          ));
        })}
        <Path d={SEAMS[view]} stroke={palette.muted} strokeWidth={SEAM_STROKE} fill="none" />
        {ringCentres(view, injured).map((r) => (
          <Circle key={`${r.cx}-${r.cy}`} {...r} fill="none" stroke={palette.watch} strokeWidth={RING_STROKE} strokeDasharray={RING_DASH} />
        ))}
      </Svg>
      {onPress &&
        regions.flatMap(([m, s]) => {
          const fill = stateOf(m);
          const name = humanizeId(m);
          const state = fill ? `, ${fill}` : "";
          return parts(m, s, view).map(({ d, mirror, k, side }) => (
            <Pressable
              key={k}
              style={hit(d, mirror)}
              onPress={() => onPress(m)}
              accessibilityRole="button"
              accessibilityLabel={`${name}${side && `, ${side} side`}${state}`}
              accessibilityState={{ selected: fill !== null }}
            />
          ));
        })}
    </View>
  );
}
