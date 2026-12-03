import { NitroModules } from "react-native-nitro-modules";
import type { PoseLandmarker, PoseLandmarkerFactory, PoseModel } from "./specs/PoseLandmarker.nitro";
import type { ScreenRecorder } from "./specs/ScreenRecorder.nitro";

export type { PoseDelegate, PoseLandmarker, PoseModel, PoseResult } from "./specs/PoseLandmarker.nitro";
export type { ScreenRecorder } from "./specs/ScreenRecorder.nitro";
export * from "./metrics";
export * from "./recording";

let factory: PoseLandmarkerFactory | undefined;

/** Creates a MediaPipe PoseLandmarker (Android only). Dispose it when done. */
export function createPoseLandmarker(model: PoseModel, preferGpu = true): PoseLandmarker {
  factory ??= NitroModules.createHybridObject<PoseLandmarkerFactory>("PoseLandmarkerFactory");
  return factory.create(model, preferGpu);
}

/** Dev-only screen recorder (Android 10+). */
export function createScreenRecorder(): ScreenRecorder {
  return NitroModules.createHybridObject<ScreenRecorder>("ScreenRecorder");
}
