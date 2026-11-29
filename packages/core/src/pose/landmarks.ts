// Pose input types. Typed structurally: @openphysio/knowledge depends on core, so core must not import it. A
// knowledge `MethodUse["camera"]` is assignable to CameraSpec. Landmark format: MediaPipe PoseLandmarker, 33 landmarks
// per frame (normalised image x, y, z; world x, y, z in metres, origin at the hips; visibility 0 to 1), as the camera
// plugin (A10) returns them.

export type PoseLandmark = { x: number; y: number; z?: number; visibility?: number; presence?: number };

export type PoseFrame = {
  /** Milliseconds, any origin. */
  t: number;
  /** Normalised image coordinates: x and y in 0..1. */
  landmarks: readonly PoseLandmark[];
  /** Metres, y down. Needed for angles and orientation. */
  world?: readonly PoseLandmark[];
};

export type PoseSide = "left" | "right";
export type CameraLandmark =
  | "ear"
  | "shoulder"
  | "elbow"
  | "wrist"
  | "hip"
  | "knee"
  | "ankle"
  | "heel"
  | "foot-index"
  | "vertical-up"
  | "horizontal-forward";

export interface CameraSpec {
  view: "side-on" | "front-on";
  /** Angle at the middle landmark. Reference directions (vertical, horizontal) may stand in for the outer two. */
  angle: [CameraLandmark, CameraLandmark, CameraLandmark];
  plane: "sagittal" | "frontal" | "transverse";
  /** Which part of the movement to read. */
  phase: "setup" | "descent" | "bottom" | "ascent" | "top" | "breathing" | "whole";
  /** 0 to 1. */
  minConfidence: number;
  minHoldSeconds: number;
}

export type Reference = "vertical-up" | "horizontal-forward";
export type BodyLandmark = Exclude<CameraLandmark, Reference>;

// MediaPipe's documented order; a landmark's index is its position here (no numbers in code).
export const POSE_LANDMARK_ORDER = [
  "nose",
  "left-eye-inner",
  "left-eye",
  "left-eye-outer",
  "right-eye-inner",
  "right-eye",
  "right-eye-outer",
  "left-ear",
  "right-ear",
  "mouth-left",
  "mouth-right",
  "left-shoulder",
  "right-shoulder",
  "left-elbow",
  "right-elbow",
  "left-wrist",
  "right-wrist",
  "left-pinky",
  "right-pinky",
  "left-index",
  "right-index",
  "left-thumb",
  "right-thumb",
  "left-hip",
  "right-hip",
  "left-knee",
  "right-knee",
  "left-ankle",
  "right-ankle",
  "left-heel",
  "right-heel",
  "left-foot-index",
  "right-foot-index",
] as const;

export function isReference(name: CameraLandmark): name is Reference {
  return name === "vertical-up" || name === "horizontal-forward";
}

export function landmarkIndex(side: PoseSide, name: BodyLandmark): number {
  return POSE_LANDMARK_ORDER.indexOf(`${side}-${name}` as (typeof POSE_LANDMARK_ORDER)[number]);
}

/** A side's landmark by its tested-side name, e.g. poseLandmark(frame.world, "right", "hip"). */
export function poseLandmark(list: readonly PoseLandmark[] | undefined, side: PoseSide, name: BodyLandmark): PoseLandmark | undefined {
  return list?.[landmarkIndex(side, name)];
}

/** The body landmarks a test needs (reference directions are not landmarks). */
export function requiredLandmarks(spec: CameraSpec): BodyLandmark[] {
  return spec.angle.filter((n): n is BodyLandmark => !isReference(n));
}
