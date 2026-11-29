// A10 spike: dev-only pose screen (not in the tab bar). Open with openphysio://dev/pose,
// or the "Pose test" button in builds bundled with EXPO_PUBLIC_POSE_SPIKE=1.
// Frames stay in memory; nothing is recorded or saved.
import {
  BONES,
  LM,
  STRIDE,
  createPoseLandmarker,
  leftKneeAngle,
  lowerBodyVisibility,
  type PoseModel,
  type PoseResult,
} from "@openphysio/pose";
import { Redirect, Stack } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { Camera, CommonResolutions, useCameraPermission, useFrameOutput, type Frame } from "react-native-vision-camera";
import { scheduleOnRN } from "react-native-worklets";
import { useCSSVariable } from "uniwind";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

type Facing = "front" | "back";

export default function PoseDevScreen() {
  // Debug builds, or spike builds bundled with EXPO_PUBLIC_POSE_SPIKE=1.
  if (!__DEV__ && process.env.EXPO_PUBLIC_POSE_SPIKE !== "1") return <Redirect href="/" />;
  return <PoseDev />;
}

function PoseDev() {
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const [model, setModel] = useState<PoseModel>("lite");
  const [preferGpu, setPreferGpu] = useState(true);
  const [facing, setFacing] = useState<Facing>("back");
  const [result, setResult] = useState<PoseResult>();
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!hasPermission && canRequestPermission) void requestPermission();
  }, [hasPermission, canRequestPermission, requestPermission]);

  const { landmarker, initError } = useMemo(() => {
    try {
      return { landmarker: createPoseLandmarker(model, preferGpu), initError: "" };
    } catch (e) {
      return { landmarker: undefined, initError: String(e) };
    }
  }, [model, preferGpu]);
  useEffect(() => () => landmarker?.dispose(), [landmarker]);

  const onFrame = useCallback(
    (frame: Frame) => {
      "worklet";
      const r = landmarker?.detect(frame);
      frame.dispose();
      if (r !== undefined) scheduleOnRN(setResult, r);
    },
    [landmarker],
  );

  const frameOutput = useFrameOutput({
    pixelFormat: "rgb",
    targetResolution: CommonResolutions.VGA_4_3,
    onFrame,
    onFrameDropped: () => {},
  });

  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });

  if (!hasPermission)
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background p-4">
        <Text>Camera permission is needed for the pose spike.</Text>
        <Button onPress={() => void requestPermission()}>
          <Text>Allow camera</Text>
        </Button>
      </View>
    );

  const lm = result?.landmarks ?? [];
  const aspect = result && result.imageHeight > 0 ? result.imageWidth / result.imageHeight : 1;
  const knee = leftKneeAngle(lm, aspect);

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Pose spike (dev)" }} />
      <View className="flex-1" onLayout={onLayout}>
        <Camera
          style={StyleSheet.absoluteFill}
          device={facing}
          isActive={landmarker !== undefined}
          outputs={[frameOutput]}
          resizeMode="cover"
        />
        <Skeleton result={result} view={size} mirrored={facing === "front"} />
      </View>
      <View className="gap-2 border-t border-border bg-card p-3">
        <Stat label="Camera fps" value={fmt(result?.frameFps, 0)} />
        <Stat label="Pose fps" value={fmt(result?.resultFps, 0)} />
        <Stat label="Inference ms" value={fmt(result?.inferenceMs, 0)} />
        <Stat label="Model / delegate" value={`${model} / ${result?.delegate ?? landmarker?.delegate ?? "-"}`} />
        <Stat label="Hips, knees, ankles visibility" value={fmt(lm.length ? lowerBodyVisibility(lm) : undefined, 2)} />
        <Stat label="Left knee angle (approx.)" value={knee === undefined ? "-" : `${knee.toFixed(0)}°`} />
        {initError || result?.error ? (
          <Text variant="muted" numberOfLines={2}>
            {initError || result?.error}
          </Text>
        ) : null}
        <View className="flex-row flex-wrap gap-2">
          <Button size="sm" variant="outline" onPress={() => setModel(model === "lite" ? "full" : "lite")}>
            <Text>Model: {model}</Text>
          </Button>
          <Button size="sm" variant="outline" onPress={() => setPreferGpu(!preferGpu)}>
            <Text>Prefer {preferGpu ? "GPU" : "CPU"}</Text>
          </Button>
          <Button size="sm" variant="outline" onPress={() => setFacing(facing === "back" ? "front" : "back")}>
            <Text>Camera: {facing}</Text>
          </Button>
        </View>
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between">
      <Text variant="muted">{label}</Text>
      <Text variant="small">{value}</Text>
    </View>
  );
}

const fmt = (n: number | undefined, digits: number) => (n === undefined ? "-" : n.toFixed(digits));

/** Draws landmarks over a `cover`-scaled preview. */
function Skeleton({
  result,
  view,
  mirrored,
}: {
  result: PoseResult | undefined;
  view: { width: number; height: number };
  mirrored: boolean;
}) {
  const [primary, accent] = useCSSVariable(["--color-primary", "--color-destructive"]) as string[];
  const lm = result?.landmarks ?? [];
  if (!result || lm.length < 33 * STRIDE || !view.width || !result.imageWidth) return null;
  const scale = Math.max(view.width / result.imageWidth, view.height / result.imageHeight);
  const dx = (view.width - result.imageWidth * scale) / 2;
  const dy = (view.height - result.imageHeight * scale) / 2;
  const pt = (i: number) => {
    const nx = lm[i * STRIDE] ?? 0;
    const x = (mirrored ? 1 - nx : nx) * result.imageWidth * scale + dx;
    const y = (lm[i * STRIDE + 1] ?? 0) * result.imageHeight * scale + dy;
    return { x, y, v: lm[i * STRIDE + 3] ?? 0 };
  };
  const lower = new Set<number>([LM.leftHip, LM.leftKnee, LM.leftAnkle]);
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      {BONES.map(([a, b]) => {
        const p = pt(a);
        const q = pt(b);
        if (p.v < 0.3 || q.v < 0.3) return null;
        return <Line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={primary} strokeWidth={3} />;
      })}
      {Array.from({ length: 33 }, (_, i) => {
        const p = pt(i);
        if (p.v < 0.3) return null;
        return <Circle key={i} cx={p.x} cy={p.y} r={lower.has(i) ? 6 : 4} fill={lower.has(i) ? accent : primary} />;
      })}
    </Svg>
  );
}
