import { describe, expect, it } from "vitest";
import { STRIDE } from "./metrics";
import { LOG_STRIDE, logEntry, recordingName } from "./recording";
import type { PoseResult } from "./specs/PoseLandmarker.nitro";

function result(landmarks: number[]): PoseResult {
  return {
    landmarks,
    worldLandmarks: [],
    imageWidth: 480,
    imageHeight: 640,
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
});
