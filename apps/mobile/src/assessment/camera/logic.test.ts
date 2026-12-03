import type { PoseFrame } from "@openphysio/core";
import { describe, expect, it } from "vitest";
// Core's synthetic pose frames (not exported from the package).
import { kneeSpec, makeFrame, sequence } from "../../../../../packages/core/src/pose/fixtures.ts";
import { angleText, cameraStatus, coverMapper, gateWindow, issueText, overlayState, toPoseFrame } from "./logic.ts";

const spec = { ...kneeSpec, framingMargin: 0.05 };
const hold = spec.minHoldSeconds * 1000;

describe("toPoseFrame", () => {
  it("unflattens landmarks and world landmarks; no person gives empty lists", () => {
    const f = toPoseFrame({ landmarks: [0.1, 0.2, 0.3, 0.9, 0.8], worldLandmarks: [1, 2, 3, 0.5, 0.4] }, 42);
    expect(f).toEqual({
      t: 42,
      landmarks: [{ x: 0.1, y: 0.2, z: 0.3, visibility: 0.9, presence: 0.8 }],
      world: [{ x: 1, y: 2, z: 3, visibility: 0.5, presence: 0.4 }],
    });
    expect(toPoseFrame({ landmarks: [], worldLandmarks: [] }, 0)).toEqual({ t: 0, landmarks: [], world: [] });
  });
});

describe("gateWindow", () => {
  it("keeps the hold plus the frame before it", () => {
    const frames = sequence(5, () => 30);
    const w = gateWindow(frames, spec);
    const last = frames[frames.length - 1]!;
    expect(w[0]!.t).toBeLessThan(last.t - hold);
    expect(w[1]!.t).toBeGreaterThanOrEqual(last.t - hold);
    expect(w[w.length - 1]).toBe(last);
    expect(gateWindow([], spec)).toEqual([]);
  });
});

describe("overlayState: green only when framing and gate both pass", () => {
  it("is green after a confident hold, with the live angle", () => {
    const o = overlayState(sequence(3, () => 30), spec, "right");
    expect(o.ready).toBe(true);
    expect(o.angle).toBeCloseTo(150, 3);
  });

  it("framing passes but the hold is too short: not green, angle shown", () => {
    const o = overlayState(sequence(1, () => 30), spec, "right");
    expect(o.framing.ok).toBe(true);
    expect(o.gate).toBe(false);
    expect(o.ready).toBe(false);
    expect(o.angle).not.toBeNull();
  });

  it("a long hold that just lost confidence is not green", () => {
    const frames: PoseFrame[] = [...sequence(3, () => 30), makeFrame({ t: 3100, flex: 30, visibility: 0.1 })];
    const o = overlayState(frames, spec, "right");
    expect(o.gate).toBe(false);
    expect(o.framing.issues[0]?.code).toBe("low-visibility");
    expect(o.angle).toBeNull();
  });

  it("wrong orientation or a landmark at the edge is not green even when the gate passes", () => {
    const front = overlayState(sequence(3, () => 30, () => ({ facing: "front" })), spec, "right");
    expect(front.gate).toBe(true);
    expect(front.ready).toBe(false);
    expect(front.framing.issues.map((i) => i.code)).toContain("wrong-orientation");
    const edge = overlayState(sequence(3, () => 30, () => ({ outOfFrame: ["right-ankle"] })), spec, "right");
    expect(edge.ready).toBe(false);
  });

  it("no frames or no person is not green", () => {
    expect(overlayState([], spec, "right").ready).toBe(false);
    expect(overlayState([toPoseFrame({ landmarks: [], worldLandmarks: [] }, 0)], spec, "right").ready).toBe(false);
  });
});

describe("text", () => {
  it("shows the angle with the method's error band", () => {
    expect(angleText(94.6, 15)).toBe("about 95°, roughly ±15°");
    expect(angleText(-12.2, 15)).toBe("about -12°, roughly ±15°");
  });
  it("gives one instruction per framing issue", () => {
    expect(issueText({ code: "out-of-frame", landmark: "foot-index" }, "left", "side-on")).toBe("Move so your left foot index is inside the frame");
    expect(issueText({ code: "wrong-orientation" }, "left", "side-on")).toBe("Turn side-on to the camera");
    expect(issueText({ code: "wrong-orientation" }, "left", "front-on")).toBe("Face the camera");
    expect(issueText(undefined, "left", "side-on")).toBe("Hold still");
  });
});

describe("cameraStatus", () => {
  const s = { hasPermission: true, canRequestPermission: true, error: "", active: true };
  it("orders permission, error, then active", () => {
    expect(cameraStatus({ ...s, hasPermission: false })).toBe("needs-permission");
    expect(cameraStatus({ ...s, hasPermission: false, canRequestPermission: false })).toBe("denied");
    expect(cameraStatus({ ...s, error: "GPU init failed" })).toBe("error");
    expect(cameraStatus({ ...s, active: false })).toBe("paused");
    expect(cameraStatus(s)).toBe("running");
  });
});

describe("coverMapper", () => {
  it("scales to cover and centres the crop", () => {
    // 480x640 image into a 300x600 view: scale = max(0.625, 0.9375) = 0.9375, image is 450 wide, 75 cut each side.
    const map = coverMapper({ width: 480, height: 640 }, { width: 300, height: 600 }, false);
    expect(map(0.5, 0.5)).toEqual({ x: 150, y: 300 });
    expect(map(0, 0)).toEqual({ x: -75, y: 0 });
  });
  it("mirrors x for the front camera", () => {
    const map = coverMapper({ width: 100, height: 100 }, { width: 100, height: 100 }, true);
    expect(map(0.2, 0.3)).toEqual({ x: 80, y: 30 });
  });
});
