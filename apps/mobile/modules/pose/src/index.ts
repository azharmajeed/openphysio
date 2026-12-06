import { NitroModules } from "react-native-nitro-modules";
import type { PoseLandmarker, PoseLandmarkerFactory, PoseModel } from "./specs/PoseLandmarker.nitro";
import type { ScreenRecorder } from "./specs/ScreenRecorder.nitro";

export type { PoseDelegate, PoseLandmarker, PoseModel, PoseResult } from "./specs/PoseLandmarker.nitro";
export type { ScreenRecorder } from "./specs/ScreenRecorder.nitro";
export * from "./landmarks";
export * from "./metrics";
export * from "./recording";

let factory: PoseLandmarkerFactory | undefined;

/**
 * Production default (A12): lite. On the Pixel 8a it holds about 28 pose fps on the GPU delegate (A10 phone run);
 * full stays available for the dev screen.
 */
export const DEFAULT_POSE_MODEL: PoseModel = "lite";

/** Creates a MediaPipe PoseLandmarker (Android only). Dispose it when done. */
export function createPoseLandmarker(model: PoseModel = DEFAULT_POSE_MODEL, preferGpu = true): PoseLandmarker {
  factory ??= NitroModules.createHybridObject<PoseLandmarkerFactory>("PoseLandmarkerFactory");
  return factory.create(model, preferGpu);
}

/** Dev-only screen recorder (Android 10+). */
export function createScreenRecorder(): ScreenRecorder {
  return NitroModules.createHybridObject<ScreenRecorder>("ScreenRecorder");
}
