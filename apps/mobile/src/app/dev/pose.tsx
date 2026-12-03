// A10 spike, kept by A12 for diagnostics: dev-only pose screen (not in the tab bar). Open with openphysio://dev/pose,
// or the "Pose test" button in builds bundled with EXPO_PUBLIC_POSE_SPIKE=1.
// Frames stay in memory. "Record" (A10b, Android 10+) records the camera feed with vision-camera's video output
// (no screen-capture consent, no skeleton in the video) to Movies/OpenPhysio and a session log (JSON, pose results
// on the video's clock) to Download/OpenPhysio, both named alike.
import {
  BONES,
  DEFAULT_POSE_MODEL,
  LM,
  STRIDE,
  appendEntry,
  createPoseLandmarker,
  createRecordingFiles,
  leftKneeAngle,
  lowerBodyVisibility,
  recordingName,
  sessionLog,
  type PoseLogEntry,
  type PoseModel,
  type PoseResult,
} from "@openphysio/pose";
import Constants from "expo-constants";
import { Redirect, Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dimensions, type LayoutChangeEvent, Platform, StyleSheet, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import {
  Camera,
  CommonResolutions,
  useCameraPermission,
  useFrameOutput,
  useVideoOutput,
  type Frame,
  type Recorder,
} from "react-native-vision-camera";
import { scheduleOnRN } from "react-native-worklets";
import { useCSSVariable } from "uniwind";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

type Facing = "front" | "back";

/** A recording in progress: the log is built here and written with the video when the recorder finishes. */
interface Recording {
  name: string;
  recorder: Recorder;
  header: Record<string, unknown>;
  entries: PoseLogEntry[];
  /** uptime ms when the recorder reported the start; results are logged only once it is set. */
  videoStartMs?: number;
  /** Video length, set on Stop; results after Stop are not logged. */
  durationMs?: number;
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
  // False once the camera failed with the video output bound next to the frame output: pose only from then on.
  const [videoOk, setVideoOk] = useState(true);
  const files = useMemo(() => {
    try {
      return createRecordingFiles();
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
    if (rec?.videoStartMs === undefined || rec.durationMs !== undefined) return;
    const aspect = r.imageHeight > 0 ? r.imageWidth / r.imageHeight : 1;
    if (appendEntry(rec.entries, rec.videoStartMs, r, leftKneeAngle(r.landmarks, aspect))) {
      rec.imageWidth = r.imageWidth;
      rec.imageHeight = r.imageHeight;
    }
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

  // Same 4:3 aspect as the frame output, so the logged landmarks map onto the video without a crop.
  const videoOutput = useVideoOutput({ targetResolution: CommonResolutions.HD_4_3 });

  /** Ends a recording (Stop, recorder error or leaving the screen): saves the video and the session JSON. */
  const finish = useCallback(
    async (rec: Recording, path: string, error: string) => {
      if (recRef.current !== rec || !files) return;
      recRef.current = undefined;
      setRecStart(undefined);
      rec.durationMs ??= files.uptimeMs() - (rec.videoStartMs ?? files.uptimeMs());
      const errors = error ? [error] : [];
      let videoUri = "";
      let jsonUri = "";
      try {
        videoUri = await files.saveVideo(path, `${rec.name}.mp4`);
      } catch (e) {
        errors.push(`Video not saved: ${String(e)}`);
      }
      const video = videoOutput.currentResolution;
      const log = sessionLog(
        {
          ...rec.header,
          imageWidth: rec.imageWidth,
          imageHeight: rec.imageHeight,
          video: { file: videoUri ? `${rec.name}.mp4` : null, width: video?.width ?? null, height: video?.height ?? null },
          errors: [...errors],
        },
        rec.entries,
        rec.durationMs,
      );
      try {
        jsonUri = await files.saveText(`${rec.name}.json`, "application/json", JSON.stringify(log));
      } catch (e) {
        errors.push(`Log not saved: ${String(e)}`);
      }
      setSaved({ name: rec.name, videoUri, jsonUri, error: errors.join(" ") });
    },
    [files, videoOutput],
  );

  const startRecording = async () => {
    if (!files || !videoOk || recRef.current) return;
    setSaved(undefined);
    setRecError("");
    const name = recordingName(new Date(), model, facing);
    let recorder: Recorder;
    try {
      recorder = await videoOutput.createRecorder({});
    } catch (e) {
      setRecError(`Video recorder could not be prepared: ${String(e)}`);
      return;
    }
    const pc = Platform.constants as { Manufacturer?: string; Model?: string; Release?: string };
    const screen = Dimensions.get("screen");
    const rec: Recording = {
      name,
      recorder,
      entries: [],
      imageWidth: 0,
      imageHeight: 0,
      header: {
        name,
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
        landmarkFormat:
          "lm: 33 x [x, y, z, visibility]; x, y normalised to the upright pose image (imageWidth x imageHeight)",
        clock:
          "t_ms = source frame time - video start, both SystemClock.uptimeMillis(); the video start is when the " +
          "recorder reported it had started, so it lies between startRequestUptimeMs and videoStartUptimeMs",
      },
    };
    recRef.current = rec;
    const requestedMs = files.uptimeMs();
    try {
      await recorder.startRecording(
        (path) => void finish(rec, path, ""),
        (e) => void finish(rec, recorder.filePath, `Recording error: ${e.message}`),
      );
    } catch (e) {
      recRef.current = undefined;
      setRecError(`Video recording did not start: ${String(e)}`);
      return;
    }
    rec.videoStartMs = files.uptimeMs();
    rec.header.startedAt = new Date().toISOString();
    rec.header.startRequestUptimeMs = requestedMs;
    rec.header.videoStartUptimeMs = rec.videoStartMs;
    setElapsed(0);
    setRecStart(Date.now());
  };

  const stopRecording = useCallback(async () => {
    const rec = recRef.current;
    if (!rec || rec.durationMs !== undefined || !files) return;
    // The recorder's own duration resets on stop, so read it first.
    const fromRecorder = rec.recorder.recordedDuration * 1000;
    rec.durationMs = fromRecorder > 0 ? fromRecorder : files.uptimeMs() - (rec.videoStartMs ?? files.uptimeMs());
    try {
      await rec.recorder.stopRecording();
    } catch (e) {
      setRecError(`Stop failed: ${String(e)}`);
    }
  }, [files]);

  // REC timer.
  useEffect(() => {
    if (recStart === undefined) return;
    const id = setInterval(() => setElapsed(Date.now() - recStart), 500);
    return () => clearInterval(id);
  }, [recStart]);

  // Leaving the screen mid-recording stops it; the video and the log are still saved.
  useEffect(() => () => void stopRecording(), [stopRecording]);

  const onCameraError = useCallback(
    (e: Error) => {
      if (!videoOk) {
        setRecError(`Camera error: ${e.message}`);
        return;
      }
      // Never fail silently: drop the video output and keep pose detection running.
      void stopRecording();
      setVideoOk(false);
      setRecError(
        `Camera error with video recording and pose detection bound together: ${e.message}. ` +
          "Recording is off on this screen (pose only); reopen the screen to try again.",
      );
    },
    [videoOk, stopRecording],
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
          outputs={videoOk ? [frameOutput, videoOutput] : [frameOutput]}
          onError={onCameraError}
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
          {files && videoOk ? (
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
              Saved {saved.videoUri ? `${saved.name}.mp4 (Photos, Movies/OpenPhysio)` : "no video"} and{" "}
              {saved.jsonUri ? `${saved.name}.json (Download/OpenPhysio)` : "no log"}
            </Text>
            {saved.error ? <Text variant="muted">{saved.error}</Text> : null}
            <Button size="sm" variant="outline" onPress={() => files?.share([saved.videoUri, saved.jsonUri])}>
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
