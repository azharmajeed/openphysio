import { describe, expect, it } from "vitest";
import { LM, STRIDE, angleAt, leftKneeAngle, lowerBodyVisibility } from "./metrics";

function pose(points: Record<number, [number, number, number?]>): number[] {
  const lm = new Array<number>(33 * STRIDE).fill(0);
  for (const [i, [x, y, vis = 1]] of Object.entries(points)) {
    const k = Number(i) * STRIDE;
    lm[k] = x;
    lm[k + 1] = y;
    lm[k + 3] = vis;
  }
  return lm;
}

describe("pose dev metrics", () => {
  it("reads a straight leg as 180 degrees", () => {
    const lm = pose({ [LM.leftHip]: [0.5, 0.4], [LM.leftKnee]: [0.5, 0.6], [LM.leftAnkle]: [0.5, 0.8] });
    expect(leftKneeAngle(lm)).toBeCloseTo(180, 5);
  });

  it("reads a right angle at the knee", () => {
    const lm = pose({ [LM.leftHip]: [0.3, 0.6], [LM.leftKnee]: [0.5, 0.6], [LM.leftAnkle]: [0.5, 0.8] });
    expect(leftKneeAngle(lm)).toBeCloseTo(90, 5);
  });

  it("corrects for image aspect ratio", () => {
    // In a 9:16 portrait image, 0.1 of width is shorter than 0.1 of height.
    const lm = pose({ 0: [0.6, 0.5], 1: [0.5, 0.5], 2: [0.5, 0.4] });
    expect(angleAt(lm, 0, 1, 2, 9 / 16)).toBeCloseTo(90, 5);
  });

  it("returns undefined without a pose", () => {
    expect(leftKneeAngle([])).toBeUndefined();
    expect(lowerBodyVisibility([])).toBe(0);
  });

  it("averages visibility over hips, knees and ankles", () => {
    const lm = pose({
      [LM.leftHip]: [0, 0, 1],
      [LM.rightHip]: [0, 0, 1],
      [LM.leftKnee]: [0, 0, 0.5],
      [LM.rightKnee]: [0, 0, 0.5],
      [LM.leftAnkle]: [0, 0, 0],
      [LM.rightAnkle]: [0, 0, 0],
    });
    expect(lowerBodyVisibility(lm)).toBeCloseTo(0.5, 5);
  });
});
