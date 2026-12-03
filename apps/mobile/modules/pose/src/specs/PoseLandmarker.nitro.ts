import type { HybridObject } from "react-native-nitro-modules";
import type { Frame } from "react-native-vision-camera";

/** Which MediaPipe pose model to load. */
export type PoseModel = "lite" | "full";

/** Where MediaPipe runs inference. */
export type PoseDelegate = "gpu" | "cpu";

/**
 * One pose result from MediaPipe PoseLandmarker (LIVE_STREAM mode).
 *
 * Landmark arrays are flat, 33 landmarks x 5 numbers each:
 * `[x, y, z, visibility, presence, x, y, z, ...]`. They are empty when no person was found.
 * - `landmarks`: x and y normalised to the upright image (0..1), z relative depth.
 * - `worldLandmarks`: x, y, z in metres, origin between the hips.
 */
export interface PoseResult {
  landmarks: number[];
  worldLandmarks: number[];
  /** Width and height of the upright image the landmarks refer to (after rotation). */
  imageWidth: number;
  imageHeight: number;
  /**
   * When the source frame was handed to detect(): `SystemClock.uptimeMillis()`, the clock of
   * `RecordingFiles.uptimeMs()`. Recordings use it to put each result on the video's timeline.
   */
  frameTimeMs: number;
  /** Time from detectAsync() to the result callback, in ms. */
  inferenceMs: number;
  /** Camera frames handed to detect() per second (rolling 1 s window). */
  frameFps: number;
  /** Pose results delivered per second (rolling 1 s window). */
  resultFps: number;
  /** Delegate actually in use (GPU may have fallen back to CPU). */
  delegate: PoseDelegate;
  /** Last MediaPipe error, empty if none. */
  error: string;
}

export interface PoseLandmarker extends HybridObject<{ android: "kotlin" }> {
  readonly model: PoseModel;
  readonly delegate: PoseDelegate;
  /**
   * Sends the frame to MediaPipe (asynchronously) and returns the newest result that arrived
   * since the last call, or `undefined` if none did. Call from a frame-processor worklet;
   * the frame can be disposed straight after.
   */
  detect(frame: Frame): PoseResult | undefined;
}

export interface PoseLandmarkerFactory extends HybridObject<{ android: "kotlin" }> {
  /** Creates a PoseLandmarker; `preferGpu` tries the GPU delegate first, then CPU. */
  create(model: PoseModel, preferGpu: boolean): PoseLandmarker;
}
