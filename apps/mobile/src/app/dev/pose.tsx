// A10 spike, kept by A12 for diagnostics: dev-only pose screen (not in the tab bar). Open with openphysio://dev/pose,
// or the "Pose test" button in builds bundled with EXPO_PUBLIC_POSE_SPIKE=1.
// Frames stay in memory. "Record" (Android 10+) saves a screen recording with the skeleton to
// Movies/OpenPhysio and a per-result pose log (JSON) to Download/OpenPhysio, both named alike.
import {
  BONES,
  DEFAULT_POSE_MODEL,
  LM,
  MAX_LOG_ENTRIES,
  STRIDE,
  createPoseLandmarker,
  createScreenRecorder,
  leftKneeAngle,
  logEntry,
  lowerBodyVisibility,
  recordingName,
  type PoseLogEntry,
  type PoseModel,
  type PoseResult,
} from "@openphysio/pose";
import Constants from "expo-constants";
import { Redirect, Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dimensions, type LayoutChangeEvent, Platform, StyleSheet, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { Camera, CommonResolutions, useCameraPermission, useFrameOutput, type Frame } from "react-native-vision-camera";
import { scheduleOnRN } from "react-native-worklets";
import { useCSSVariable } from "uniwind";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

type Facing = "front" | "back";

/** A recording in progress: the log is built here and written on Stop. */
interface Recording {
  name: string;
  startMs: number;
  header: Record<string, unknown>;
  entries: PoseLogEntry[];
  imageWidth: number;
  imageHeight: number;
}

interface Saved {
  name: string;
  videoUri: string;
  jsonUri: string;
  error: string;
}

export default function PoseDevScreen() {
  // Debug builds, or spike builds bundled with EXPO_PUBLIC_POSE_SPIKE=1.
  if (!__DEV__ && process.env.EXPO_PUBLIC_POSE_SPIKE !== "1") return <Redirect href="/" />;
  return <PoseDev />;
}

function PoseDev() {
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const router = useRouter();
  const [model, setModel] = useState<PoseModel>(DEFAULT_POSE_MODEL);
  const [preferGpu, setPreferGpu] = useState(true);
  const [facing, setFacing] = useState<Facing>("back");
  const [result, setResult] = useState<PoseResult>();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const recRef = useRef<Recording | undefined>(undefined);
  const [recStart, setRecStart] = useState<number>();
  const [elapsed, setElapsed] = useState(0);
  const [saved, setSaved] = useState<Saved>();
  const [recError, setRecError] = useState("");
  const recorder = useMemo(() => {
    try {
      return createScreenRecorder();
    } catch {
      return undefined;
    }
  }, []);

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

  const onResult = useCallback((r: PoseResult) => {
    setResult(r);
    const rec = recRef.current;
    if (!rec || rec.entries.length >= MAX_LOG_ENTRIES) return;
    const aspect = r.imageHeight > 0 ? r.imageWidth / r.imageHeight : 1;
    rec.imageWidth = r.imageWidth;
    rec.imageHeight = r.imageHeight;
    rec.entries.push(logEntry(Date.now() - rec.startMs, r, leftKneeAngle(r.landmarks, aspect)));
  }, []);

  const onFrame = useCallback(
    (frame: Frame) => {
      "worklet";
      const r = landmarker?.detect(frame);
      frame.dispose();
      if (r !== undefined) scheduleOnRN(onResult, r);
    },
    [landmarker, onResult],
  );

  const startRecording = async () => {
    if (!recorder) return;
    setSaved(undefined);
    setRecError("");
    const name = recordingName(new Date(), model, facing);
    try {
      if (!(await recorder.start(name))) {
        setRecError("Screen capture was declined.");
        return;
      }
    } catch (e) {
      setRecError(String(e));
      return;
    }
    const startMs = Date.now();
    const pc = Platform.constants as { Manufacturer?: string; Model?: string; Release?: string };
    const screen = Dimensions.get("screen");
    recRef.current = {
      name,
      startMs,
      entries: [],
      imageWidth: 0,
      imageHeight: 0,
      header: {
        name,
        startedAt: new Date(startMs).toISOString(),
        model,
        camera: facing,
        preferGpu,
        delegate: landmarker?.delegate ?? null,
        device: `${pc.Manufacturer ?? ""} ${pc.Model ?? ""}`.trim(),
        android: pc.Release ?? null,
        apiLevel: Platform.Version,
        app: {
          version: Constants.expoConfig?.version ?? null,
          versionCode: Constants.expoConfig?.android?.versionCode ?? null,
          dev: __DEV__,
        },
        screen: { width: screen.width, height: screen.height, scale: screen.scale },
        landmarkFormat: "lm: 33 x [x, y, z, visibility]; x, y normalised to the upright image; t_ms from video start",
      },
    };
    setElapsed(0);
    setRecStart(startMs);
  };

  const stopRecording = useCallback(async () => {
    const rec = recRef.current;
    if (!rec || !recorder) return;
    recRef.current = undefined;
    setRecStart(undefined);
    const errors: string[] = [];
    let videoUri = "";
    let jsonUri = "";
    try {
      videoUri = await recorder.stop();
      if (!videoUri) errors.push("Video was empty and was dropped.");
    } catch (e) {
      errors.push(String(e));
    }
    const log = {
      header: {
        ...rec.header,
        imageWidth: rec.imageWidth,
        imageHeight: rec.imageHeight,
        durationMs: Date.now() - rec.startMs,
        entries: rec.entries.length,
        truncated: rec.entries.length >= MAX_LOG_ENTRIES,
      },
      entries: rec.entries,
    };
    try {
      jsonUri = await recorder.saveText(`${rec.name}.json`, "application/json", JSON.stringify(log));
    } catch (e) {
      errors.push(String(e));
    }
    setSaved({ name: rec.name, videoUri, jsonUri, error: errors.join(" ") });
  }, [recorder]);

  // REC timer; also notices when the recording was ended from the system UI.
  useEffect(() => {
    if (recStart === undefined) return;
    const id = setInterval(() => {
      setElapsed(Date.now() - recStart);
      if (recorder && !recorder.isRecording) void stopRecording();
    }, 500);
    return () => clearInterval(id);
  }, [recStart, recorder, stopRecording]);

  // Leaving the screen mid-recording still finalises the video (the log is not written).
  useEffect(
    () => () => {
      if (recRef.current) void recorder?.stop();
    },
    [recorder],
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
  const recording = recStart !== undefined;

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
        {recording ? (
          <View className="absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1">
            <Text className="font-bold text-destructive">● REC {mmss(elapsed)}</Text>
          </View>
        ) : null}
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
          {/* Settings are fixed while recording so the log header stays true. */}
          <Button
            size="sm"
            variant="outline"
            disabled={recording}
            onPress={() => setModel(model === "lite" ? "full" : "lite")}
          >
            <Text>Model: {model}</Text>
          </Button>
          <Button size="sm" variant="outline" disabled={recording} onPress={() => setPreferGpu(!preferGpu)}>
            <Text>Prefer {preferGpu ? "GPU" : "CPU"}</Text>
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={recording}
            onPress={() => setFacing(facing === "back" ? "front" : "back")}
          >
            <Text>Camera: {facing}</Text>
          </Button>
          <Button size="sm" variant="outline" disabled={recording} onPress={() => router.push("/dev/measure")}>
            <Text>Measure (A12)</Text>
          </Button>
          {recorder ? (
            <Button
              size="sm"
              variant={recording ? "destructive" : "outline"}
              onPress={() => void (recording ? stopRecording() : startRecording())}
            >
              <Text>{recording ? "Stop" : "Record"}</Text>
            </Button>
          ) : null}
        </View>
        {recError ? <Text variant="muted">{recError}</Text> : null}
        {saved ? (
          <View className="gap-1">
            <Text variant="small">
              Saved {saved.name}.mp4 (Photos, Movies/OpenPhysio) and {saved.name}.json (Download/OpenPhysio)
            </Text>
            {saved.error ? <Text variant="muted">{saved.error}</Text> : null}
            <Button size="sm" variant="outline" onPress={() => recorder?.share([saved.videoUri, saved.jsonUri])}>
              <Text>Share</Text>
            </Button>
          </View>
        ) : null}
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

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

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
