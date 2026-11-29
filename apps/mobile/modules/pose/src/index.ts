import { NitroModules } from "react-native-nitro-modules";
import type { PoseLandmarker, PoseLandmarkerFactory, PoseModel } from "./specs/PoseLandmarker.nitro";

export type { PoseDelegate, PoseLandmarker, PoseModel, PoseResult } from "./specs/PoseLandmarker.nitro";
export * from "./metrics";

let factory: PoseLandmarkerFactory | undefined;

/** Creates a MediaPipe PoseLandmarker (Android only). Dispose it when done. */
export function createPoseLandmarker(model: PoseModel, preferGpu = true): PoseLandmarker {
  factory ??= NitroModules.createHybridObject<PoseLandmarkerFactory>("PoseLandmarkerFactory");
  return factory.create(model, preferGpu);
}
