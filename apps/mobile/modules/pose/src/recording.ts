import type { PoseResult } from "./specs/PoseLandmarker.nitro";
import { STRIDE } from "./metrics";

/** Values kept per landmark in the log: x, y, z, visibility (presence is dropped). */
export const LOG_STRIDE = 4;

/** About 5 minutes at 30 pose results per second; later results are not logged. */
export const MAX_LOG_ENTRIES = 30 * 60 * 5;

export interface PoseLogEntry {
  /** ms on the video's timeline: the source frame's time minus the video start (see appendEntry). */
  t_ms: number;
  /** 33 landmarks x (x, y, z, visibility), rounded to 4 decimals; empty when no person was found. */
  lm: number[];
  /** Left knee angle in degrees as shown on screen, or null. */
  leftKnee: number | null;
  frameFps: number;
  resultFps: number;
  inferenceMs: number;
  delegate: string;
}

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

export function logEntry(tMs: number, result: PoseResult, leftKnee: number | undefined): PoseLogEntry {
  const lm: number[] = [];
  for (let i = 0; i + STRIDE <= result.landmarks.length; i += STRIDE) {
    for (let k = 0; k < LOG_STRIDE; k++) lm.push(r4(result.landmarks[i + k] ?? 0));
  }
  return {
    t_ms: Math.round(tMs),
    lm,
    leftKnee: leftKnee === undefined ? null : Math.round(leftKnee * 10) / 10,
    frameFps: result.frameFps,
    resultFps: result.resultFps,
    inferenceMs: result.inferenceMs,
    delegate: result.delegate,
  };
}

/**
 * Logs a pose result on the video's clock: `t_ms = result.frameTimeMs - videoStartMs`, both
 * `SystemClock.uptimeMillis()`. Results from frames before the video started, and any beyond
 * MAX_LOG_ENTRIES, are not logged. Returns whether the result was logged.
 */
export function appendEntry(
  entries: PoseLogEntry[],
  videoStartMs: number,
  result: PoseResult,
  leftKnee: number | undefined,
): boolean {
  const t = result.frameTimeMs - videoStartMs;
  if (t < 0 || entries.length >= MAX_LOG_ENTRIES) return false;
  entries.push(logEntry(t, result, leftKnee));
  return true;
}

/** The session JSON written next to the video: the header plus totals, then one entry per pose result. */
export function sessionLog(header: Record<string, unknown>, entries: PoseLogEntry[], durationMs: number) {
  return {
    header: {
      ...header,
      durationMs: Math.round(durationMs),
      entries: entries.length,
      truncated: entries.length >= MAX_LOG_ENTRIES,
      firstFrameMs: entries[0]?.t_ms ?? null,
      lastFrameMs: entries[entries.length - 1]?.t_ms ?? null,
    },
    entries,
  };
}

/** File stem shared by the video and its log, e.g. `pose-2026-12-01T09-15-30-full-back` (UTC). */
export function recordingName(date: Date, model: string, camera: string): string {
  return `pose-${date.toISOString().slice(0, 19).replace(/:/g, "-")}-${model}-${camera}`;
}
