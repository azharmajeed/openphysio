// CameraTest (A12, TP-005 7.2): live camera with the framing overlay (green only when A11's framing check and
// confidence gate pass), the live approximate angle with the method's error band, an optional skeleton, and a captured
// reading (A11 readAngle over the take). No assessment flow here (A14). Frames stay in memory.
import { readAngle, type CameraSpec, type PoseFrame, type PoseSide, type Reading } from "@openphysio/core";
import { BONES, STRIDE, type PoseResult } from "@openphysio/pose";
import { useCallback, useRef, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { Camera } from "react-native-vision-camera";
import { useCSSVariable } from "uniwind";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { angleText, coverMapper, issueText, overlayState, toPoseFrame, type Overlay } from "./logic";
import { usePoseCamera } from "./usePoseCamera";

export type CameraTestProps = {
  /** A test record's camera measure merged with its camera: { ...method.camera, ...measure }. */
  spec: CameraSpec;
  side: PoseSide;
  /** The camera method's MeasurementMethod.errorBand (degrees). */
  errorBand: number;
  showSkeleton?: boolean;
  facing?: "front" | "back";
  /** The captured reading, or null for "I couldn't read that clearly" (the caller offers the fallback). */
  onReading?: (reading: Reading | null) => void;
};

type Captured = { reading: Reading | null };

export function CameraTest({ spec, side, errorBand, showSkeleton = false, facing = "back", onReading }: CameraTestProps) {
  // ponytail: the take grows until captured; cap it if takes ever run for minutes.
  const take = useRef<PoseFrame[]>([]);
  const [overlay, setOverlay] = useState<Overlay>();
  const [result, setResult] = useState<PoseResult>();
  const [captured, setCaptured] = useState<Captured>();
  const [view, setView] = useState({ width: 0, height: 0 });

  const onResult = useCallback(
    (r: PoseResult) => {
      take.current.push(toPoseFrame(r, Date.now()));
      setOverlay(overlayState(take.current, spec, side));
      if (showSkeleton) setResult(r);
    },
    [spec, side, showSkeleton],
  );
  const cam = usePoseCamera(onResult);

  const capture = () => {
    const reading = readAngle(take.current, spec, side);
    cam.stop();
    setCaptured({ reading });
    onReading?.(reading);
  };
  const again = () => {
    take.current = [];
    setOverlay(undefined);
    setResult(undefined);
    setCaptured(undefined);
    cam.start();
  };

  if (cam.status === "needs-permission" || cam.status === "denied")
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background p-4">
        <Text>The camera measures the angle. Nothing is recorded.</Text>
        {cam.status === "needs-permission" ? (
          <Button onPress={() => void cam.requestPermission()}>
            <Text>Allow camera</Text>
          </Button>
        ) : (
          <Text variant="muted">Camera access is off. Turn it on for OpenPhysio in Android settings.</Text>
        )}
      </View>
    );

  const ready = overlay?.ready ?? false;
  return (
    <View className="flex-1 bg-background">
      <View className="flex-1" onLayout={(e: LayoutChangeEvent) => setView(e.nativeEvent.layout)}>
        <Camera
          style={StyleSheet.absoluteFill}
          device={facing}
          isActive={cam.isActive}
          outputs={[cam.frameOutput]}
          onError={cam.onCameraError}
          resizeMode="cover"
        />
        {showSkeleton && result ? (
          <Skeleton result={result} view={view} mirrored={facing === "front"} minVisibility={spec.minConfidence} />
        ) : null}
        <View
          pointerEvents="none"
          className={`absolute inset-2 rounded-lg border-4 ${ready ? "border-good" : "border-watch"}`}
          accessibilityLabel={ready ? "Framed: ready" : "Not framed yet"}
        />
        {!captured && cam.status === "running" ? (
          <View className="absolute left-4 right-4 top-4 rounded-md bg-background/80 p-2">
            <Text className={ready ? "text-good" : "text-watch"}>
              {issueText(overlay?.framing.issues[0], side, spec.view)}
            </Text>
            {overlay?.angle != null ? <Text className="text-watch">{angleText(overlay.angle, errorBand)}</Text> : null}
          </View>
        ) : null}
      </View>
      <View className="gap-2 border-t border-border bg-card p-3">
        {cam.status === "error" ? (
          <>
            <Text>The camera stopped: {cam.error}</Text>
            <Button variant="outline" onPress={again}>
              <Text>Try again</Text>
            </Button>
          </>
        ) : captured ? (
          <>
            <Text className={captured.reading ? "text-watch" : undefined}>
              {captured.reading ? angleText(captured.reading.angle, errorBand) : "I couldn't read that clearly."}
            </Text>
            <Button variant="outline" onPress={again}>
              <Text>Measure again</Text>
            </Button>
          </>
        ) : (
          <Button disabled={!overlay} onPress={capture}>
            <Text>Read the angle</Text>
          </Button>
        )}
      </View>
    </View>
  );
}

/** Landmarks and bones over the cover-scaled preview; points below the record's confidence are hidden. */
function Skeleton({
  result,
  view,
  mirrored,
  minVisibility,
}: {
  result: PoseResult;
  view: { width: number; height: number };
  mirrored: boolean;
  minVisibility: number;
}) {
  const [primary] = useCSSVariable(["--color-primary"]) as string[];
  const lm = result.landmarks;
  if (!lm.length || !view.width || !result.imageWidth) return null;
  const map = coverMapper({ width: result.imageWidth, height: result.imageHeight }, view, mirrored);
  const pt = (i: number) => ({ ...map(lm[i * STRIDE] ?? 0, lm[i * STRIDE + 1] ?? 0), v: lm[i * STRIDE + 3] ?? 0 });
  const joints = [...new Set(BONES.flat())];
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      {BONES.map(([a, b]) => {
        const p = pt(a);
        const q = pt(b);
        return p.v < minVisibility || q.v < minVisibility ? null : (
          <Line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={primary} strokeWidth={3} />
        );
      })}
      {joints.map((i) => {
        const p = pt(i);
        return p.v < minVisibility ? null : <Circle key={i} cx={p.x} cy={p.y} r={4} fill={primary} />;
      })}
    </Svg>
  );
}
