// Production pose camera lifecycle (A12, TP-005 7.2): one PoseLandmarker per mount (lite by default), frames flow only
// while started, the screen is focused and the app is in the foreground; model-load and camera-session errors become
// state instead of a red box. Frames are processed in memory; nothing is stored here.
import { DEFAULT_POSE_MODEL, createPoseLandmarker, type PoseModel, type PoseResult } from "@openphysio/pose";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { CommonResolutions, useCameraPermission, useFrameOutput, type Frame } from "react-native-vision-camera";
import { scheduleOnRN } from "react-native-worklets";
import { cameraStatus } from "./logic";

export function usePoseCamera(onResult: (result: PoseResult) => void, model: PoseModel = DEFAULT_POSE_MODEL) {
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const [running, setRunning] = useState(true);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [focused, setFocused] = useState(false);
  const [cameraError, setCameraError] = useState("");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setForeground(s === "active"));
    return () => sub.remove();
  }, []);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useEffect(() => {
    if (!hasPermission && canRequestPermission) void requestPermission();
  }, [hasPermission, canRequestPermission, requestPermission]);

  const { landmarker, initError } = useMemo(() => {
    try {
      return { landmarker: createPoseLandmarker(model), initError: "" };
    } catch (e) {
      return { landmarker: undefined, initError: String(e) };
    }
  }, [model]);
  useEffect(() => () => landmarker?.dispose(), [landmarker]);

  const onFrame = useCallback(
    (frame: Frame) => {
      "worklet";
      const r = landmarker?.detect(frame);
      frame.dispose();
      if (r !== undefined) scheduleOnRN(onResult, r);
    },
    [landmarker, onResult],
  );
  // VGA as in the A10 phone run (about 28 pose fps with lite on the GPU).
  const frameOutput = useFrameOutput({ pixelFormat: "rgb", targetResolution: CommonResolutions.VGA_4_3, onFrame, onFrameDropped: () => {} });

  const error = initError || cameraError;
  const isActive = hasPermission && !error && landmarker !== undefined && running && focused && foreground;
  return {
    status: cameraStatus({ hasPermission, canRequestPermission, error, active: isActive }),
    error,
    isActive,
    frameOutput,
    delegate: landmarker?.delegate,
    requestPermission,
    /** Passed to the Camera so session errors show in the screen, not as a fatal console error. */
    onCameraError: (e: Error) => setCameraError(e.message || String(e)),
    start: () => {
      setCameraError("");
      setRunning(true);
    },
    stop: () => setRunning(false),
  };
}
