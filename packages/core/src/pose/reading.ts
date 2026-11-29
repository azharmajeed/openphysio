import { MS_PER_SECOND, PERCENT } from "../units.ts";
import { jointAngle } from "./angle.ts";
import { poseLandmark, requiredLandmarks, type CameraSpec, type PoseFrame, type PoseSide } from "./landmarks.ts";

type Sample = { t: number; angle: number };
/** `spread` is max minus min inside the chosen window: how steady it was. */
export type Reading = { angle: number; spread: number; fromT: number; toT: number };

/** Lower median (no averaging of the middle pair). */
const median = (values: number[]) => [...values].sort((a, b) => a - b)[(values.length - 1) >> 1] as number;

/**
 * Runs of consecutive frames where every required landmark is at or above the record's confidence and the angle can be
 * computed. Only runs lasting at least the record's minimum hold pass (the confidence gate). No runs = "I couldn't
 * read that clearly".
 */
export function confidenceGate(frames: readonly PoseFrame[], spec: CameraSpec, side: PoseSide): Sample[][] {
  const need = requiredLandmarks(spec);
  const runs: Sample[][] = [];
  let run: Sample[] = [];
  const close = () => {
    const last = run[run.length - 1];
    if (last && last.t - (run[0] as Sample).t >= spec.minHoldSeconds * MS_PER_SECOND) runs.push(run);
    run = [];
  };
  for (const f of frames) {
    const sure = need.every((n) => (poseLandmark(f.landmarks, side, n)?.visibility ?? 0) >= spec.minConfidence);
    const angle = sure ? jointAngle(f, spec, side) : null;
    if (angle === null) close();
    else run.push({ t: f.t, angle });
  }
  close();
  return runs;
}

/**
 * The robust reading: among windows of the record's hold length inside the gated runs, those at the record's phase
 * (top = the larger angles, bottom = the smaller, judged against the median of all samples; other phases: any), then
 * the steadiest (smallest spread); the reading is that window's median. Null when the gate fails.
 */
export function readAngle(frames: readonly PoseFrame[], spec: CameraSpec, side: PoseSide): Reading | null {
  const runs = confidenceGate(frames, spec, side);
  const hold = spec.minHoldSeconds * MS_PER_SECOND;
  const windows: Reading[] = [];
  for (const run of runs) {
    for (let i = 0; i < run.length; i++) {
      const start = run[i] as Sample;
      const end = run.findIndex((s, j) => j >= i && s.t - start.t >= hold);
      if (end < 0) break;
      const angles = run.slice(i, end + 1).map((s) => s.angle);
      windows.push({ angle: median(angles), spread: Math.max(...angles) - Math.min(...angles), fromT: start.t, toT: (run[end] as Sample).t });
    }
  }
  if (!windows.length) return null;
  const mid = median(runs.flat().map((s) => s.angle));
  const atPhase = windows.filter((w) => (spec.phase === "top" ? w.angle >= mid : spec.phase === "bottom" ? w.angle <= mid : true));
  return (atPhase.length ? atPhase : windows).reduce((best, w) => (w.spread < best.spread ? w : best));
}

export type Symmetry = { difference: number; percent: number; higher: PoseSide | "equal"; asymmetric?: boolean };

/** Left against right. `asymmetryPercent` comes from the reference record; without it `asymmetric` is left out. */
export function symmetry(left: number, right: number, asymmetryPercent?: number): Symmetry {
  const difference = Math.abs(left - right);
  const larger = Math.max(Math.abs(left), Math.abs(right));
  const percent = larger > 0 ? (difference / larger) * PERCENT : 0;
  return {
    difference,
    percent,
    higher: left === right ? "equal" : left > right ? "left" : "right",
    ...(asymmetryPercent === undefined ? {} : { asymmetric: percent > asymmetryPercent }),
  };
}

/**
 * Change over time. A change inside the method's error band (`MeasurementMethod.errorBand`, same unit) is "no clear
 * change", so noise is not shown as progress or as getting worse. The band is required: with no known error the caller must not
 * compare (MeasurementMethod.errorBand is optional, so a method without one cannot claim a change).
 */
export function compareReadings(before: number, after: number, errorBand: number): "no-clear-change" | "increased" | "decreased" {
  const change = after - before;
  return Math.abs(change) <= errorBand ? "no-clear-change" : change > 0 ? "increased" : "decreased";
}
