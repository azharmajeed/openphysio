import { describe, expect, it } from "vitest";
import { STRIDE } from "./metrics";
import { LOG_STRIDE, MAX_LOG_ENTRIES, appendEntry, logEntry, recordingName, sessionLog } from "./recording";
import type { PoseResult } from "./specs/PoseLandmarker.nitro";

function result(landmarks: number[], frameTimeMs = 0): PoseResult {
  return {
    landmarks,
    worldLandmarks: [],
    imageWidth: 480,
    imageHeight: 640,
    frameTimeMs,
    inferenceMs: 21,
    frameFps: 30,
    resultFps: 28,
    delegate: "gpu",
    error: "",
  };
}

describe("pose recording log", () => {
  it("keeps x, y, z, visibility per landmark, rounded to 4 decimals", () => {
    const lm = Array.from({ length: 33 * STRIDE }, (_, i) => i / 7);
    const e = logEntry(1234.6, result(lm), 92.345);
    expect(e.lm).toHaveLength(33 * LOG_STRIDE);
    // Landmark 1 starts at flat index 5: 5/7, 6/7, 7/7, 8/7 (presence 9/7 dropped).
    expect(e.lm.slice(4, 8)).toEqual([0.7143, 0.8571, 1, 1.1429]);
    expect(e).toMatchObject({ t_ms: 1235, leftKnee: 92.3, frameFps: 30, resultFps: 28, inferenceMs: 21, delegate: "gpu" });
  });

  it("logs an empty pose and missing knee angle", () => {
    const e = logEntry(0, result([]), undefined);
    expect(e.lm).toEqual([]);
    expect(e.leftKnee).toBeNull();
  });

  it("names the files from UTC time, model and camera", () => {
    expect(recordingName(new Date("2026-12-01T09:15:30.123Z"), "full", "back")).toBe(
      "pose-2026-12-01T09-15-30-full-back",
    );
  });

  it("puts results on the video's clock and skips frames from before the video started", () => {
    const entries: ReturnType<typeof logEntry>[] = [];
    expect(appendEntry(entries, 10_000, result([], 9_990), undefined)).toBe(false);
    expect(appendEntry(entries, 10_000, result([], 10_000), undefined)).toBe(true);
    expect(appendEntry(entries, 10_000, result([], 10_033.4), 90)).toBe(true);
    expect(entries.map((e) => e.t_ms)).toEqual([0, 33]);
  });

  it("stops logging at MAX_LOG_ENTRIES and marks the log truncated", () => {
    const entries = Array.from({ length: MAX_LOG_ENTRIES - 1 }, (_, i) => logEntry(i, result([]), undefined));
    expect(appendEntry(entries, 0, result([], 99_999), undefined)).toBe(true);
    expect(appendEntry(entries, 0, result([], 100_000), undefined)).toBe(false);
    expect(sessionLog({}, entries, 0).header.truncated).toBe(true);
  });

  it("builds the session JSON with totals and the first and last frame times", () => {
    const entries = [logEntry(12, result([]), undefined), logEntry(4980, result([]), undefined)];
    const log = sessionLog({ name: "pose-x", model: "lite" }, entries, 5012.4);
    expect(log.header).toEqual({
      name: "pose-x",
      model: "lite",
      durationMs: 5012,
      entries: 2,
      truncated: false,
      firstFrameMs: 12,
      lastFrameMs: 4980,
    });
    expect(log.entries).toBe(entries);
    expect(sessionLog({}, [], 0).header).toMatchObject({ entries: 0, firstFrameMs: null, lastFrameMs: null });
  });
});
