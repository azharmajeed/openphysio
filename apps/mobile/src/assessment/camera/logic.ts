// Pure logic behind CameraTest (A12): pose results to core frames, the framing overlay, the angle text, the camera
// status and the preview mapping. Thresholds come from the test record (CameraSpec) and the method's error band;
// the checks themselves are A11's (packages/core/src/pose).
import {
  MS_PER_SECOND,
  confidenceGate,
  framingCheck,
  jointAngle,
  type CameraSpec,
  type FramingIssue,
  type PoseFrame,
  type PoseSide,
} from "@openphysio/core";
import type { PoseResult } from "@openphysio/pose";
import { unflatten } from "@openphysio/pose/src/landmarks";

/** A pose result as a core frame at time `t` (ms). No person = empty landmark lists, which fail every check. */
export function toPoseFrame(result: Pick<PoseResult, "landmarks" | "worldLandmarks">, t: number): PoseFrame {
  return { t, landmarks: unflatten(result.landmarks), world: unflatten(result.worldLandmarks) };
}

/**
 * The newest frames that can decide the confidence gate: those inside the record's hold, plus the one just before it
 * (a run must span the whole hold). Keeps the per-frame gate cheap however long the take is.
 */
export function gateWindow(frames: readonly PoseFrame[], spec: CameraSpec): PoseFrame[] {
  const last = frames[frames.length - 1];
  if (!last) return [];
  const from = last.t - spec.minHoldSeconds * MS_PER_SECOND;
  const i = frames.findIndex((f) => f.t >= from);
  return frames.slice(Math.max(0, i - 1));
}

export type Overlay = {
  /** Green frame: framing check and confidence gate both pass (pattern 4.7). */
  ready: boolean;
  framing: { ok: boolean; issues: FramingIssue[] };
  /** The required landmarks have stayed confident for the record's minimum hold, up to the newest frame. */
  gate: boolean;
  /** Live angle on the newest frame, only while the framing check passes. */
  angle: number | null;
};

/** The overlay for the newest frame of a take. */
export function overlayState(frames: readonly PoseFrame[], spec: CameraSpec, side: PoseSide): Overlay {
  const last = frames[frames.length - 1];
  if (!last) return { ready: false, framing: { ok: false, issues: [{ code: "missing" }] }, gate: false, angle: null };
  const framing = framingCheck(last, spec, side);
  const runs = confidenceGate(gateWindow(frames, spec), spec, side);
  const run = runs[runs.length - 1];
  const gate = run?.[run.length - 1]?.t === last.t;
  return { ready: framing.ok && gate, framing, gate, angle: framing.ok ? jointAngle(last, spec, side) : null };
}

/** "about 95°, roughly ±15°": the band is the method record's error band (TP-005 7.2). */
export function angleText(angle: number, errorBand: number): string {
  return `about ${Math.round(angle)}°, roughly ±${errorBand}°`;
}

/** One plain instruction for the first framing problem. */
export function issueText(issue: FramingIssue | undefined, side: PoseSide, view: CameraSpec["view"]): string {
  const part = issue?.landmark ? `your ${side} ${issue.landmark.replace("-", " ")}` : "your whole body";
  switch (issue?.code) {
    case undefined:
      return "Hold still";
    case "missing":
    case "out-of-frame":
      return `Move so ${part} is inside the frame`;
    case "low-visibility":
      return `The camera can't see ${part} clearly: more light, or turn a little`;
    case "wrong-orientation":
      return view === "side-on" ? "Turn side-on to the camera" : "Face the camera";
    case "orientation-unknown":
      return "Step back so your shoulders and hips are in view";
  }
}

export type CameraStatus = "needs-permission" | "denied" | "error" | "paused" | "running";

/** Permission first, then errors (model load, camera session), then whether frames should flow. */
export function cameraStatus(s: {
  hasPermission: boolean;
  canRequestPermission: boolean;
  error: string;
  active: boolean;
}): CameraStatus {
  if (!s.hasPermission) return s.canRequestPermission ? "needs-permission" : "denied";
  if (s.error) return "error";
  return s.active ? "running" : "paused";
}

type Size = { width: number; height: number };

/**
 * Normalised upright image point to view point for a `cover`-scaled preview; x mirrored for the front camera.
 * ponytail: assumes the preview crops like the analysed frame; use VisionCamera's point converters if the skeleton
 * drifts on the phone.
 */
export function coverMapper(image: Size, view: Size, mirrored: boolean): (x: number, y: number) => { x: number; y: number } {
  const scale = Math.max(view.width / image.width, view.height / image.height);
  const dx = (view.width - image.width * scale) / 2;
  const dy = (view.height - image.height * scale) / 2;
  return (x, y) => ({ x: (mirrored ? 1 - x : x) * image.width * scale + dx, y: y * image.height * scale + dy });
}
