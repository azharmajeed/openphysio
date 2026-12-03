// Pure logic behind the Inclinometer (A12, TP-005 7.2): tilt from the gravity vector and steady-hold detection. The
// hold length and the steadiness tolerance are passed in (test record and the method's error band), never fixed here.
import { MS_PER_SECOND, RAD_TO_DEG } from "@openphysio/core";

export type Axis = "x" | "y" | "z";
export type Vector = { x: number; y: number; z: number };
export type Sample = { t: number; angle: number };
/** Same shape as core's camera Reading: `spread` is max minus min inside the held window. */
export type InclinometerReading = { angle: number; spread: number; fromT: number; toT: number };

/**
 * Degrees (0 to 180) between the phone axis laid along the segment and straight up. Android's accelerometer at rest
 * reads the push against gravity, which points up (expo-sensors keeps the sign and divides by g). 0 = the axis points
 * up, 90 = level, 180 = down. Null when the vector has no length.
 */
export function tiltFromVertical(g: Vector, axis: Axis): number | null {
  const along = g[axis];
  const across = Math.hypot(...(["x", "y", "z"] as const).filter((a) => a !== axis).map((a) => g[a]));
  if (along === 0 && across === 0) return null;
  return Math.atan2(across, along) * RAD_TO_DEG;
}

/** Lower median, as core's readAngle. */
const median = (values: number[]) => [...values].sort((a, b) => a - b)[(values.length - 1) >> 1] as number;

/**
 * Steady hold: the samples of the last `holdSeconds` (with history reaching back at least that far) all lie within
 * `tolerance` degrees of each other. Returns that window's median, or null while the phone is still moving or the
 * hold is not long enough yet.
 */
export function steadyHold(samples: readonly Sample[], holdSeconds: number, tolerance: number): InclinometerReading | null {
  const last = samples[samples.length - 1];
  if (!last) return null;
  const from = last.t - holdSeconds * MS_PER_SECOND;
  const start = samples.findLastIndex((s) => s.t <= from);
  if (start < 0) return null;
  const window = samples.slice(start);
  const angles = window.map((s) => s.angle);
  const spread = Math.max(...angles) - Math.min(...angles);
  return spread <= tolerance ? { angle: median(angles), spread, fromT: (window[0] as Sample).t, toT: last.t } : null;
}

/** Where the phone goes, from the record's segment and axis. */
export function placementText(segment: string, axis: Axis): string {
  switch (axis) {
    case "y":
      return `Hold the phone flat on your ${segment}, its long edge along it.`;
    case "x":
      return `Hold the phone flat on your ${segment}, its short edge along it.`;
    case "z":
      return `Hold the phone flat against your ${segment}, screen facing out.`;
  }
}
