import { describe, expect, it } from "vitest";
import recorded from "./recorded/side-on-knee-hold.json" with { type: "json" };
import { kneeSpec, makeFrame, sequence } from "./fixtures.ts";
import { landmarkIndex } from "./landmarks.ts";
import { bodyOrientation, compareReadings, confidenceGate, framingCheck, jointAngle, readAngle, symmetry, type CameraSpec, type PoseFrame } from "./index.ts";

const frame = (flex: number) => makeFrame({ t: 0, flex });
const withSpec = (s: Partial<CameraSpec>): CameraSpec => ({ ...kneeSpec, ...s });

describe("jointAngle", () => {
  it("measures the knee in the sagittal plane", () => {
    expect(jointAngle(frame(0), kneeSpec, "right")).toBeCloseTo(180, 3);
    expect(jointAngle(frame(90), kneeSpec, "right")).toBeCloseTo(90, 3);
    expect(jointAngle(frame(90), kneeSpec, "left")).toBeCloseTo(90, 3);
  });
  it("measures against vertical and horizontal reference directions", () => {
    expect(jointAngle(frame(30), withSpec({ angle: ["knee", "ankle", "vertical-up"] }), "right")).toBeCloseTo(30, 3);
    expect(jointAngle(frame(30), withSpec({ angle: ["knee", "ankle", "horizontal-forward"] }), "right")).toBeCloseTo(60, 3);
  });
  it("projects onto the named plane: a sagittal bend is invisible in the frontal plane", () => {
    expect(jointAngle(frame(45), withSpec({ plane: "frontal" }), "right")).toBeCloseTo(180, 3);
  });
  it("is null without world landmarks, a landmark, or a limb length in the plane", () => {
    expect(jointAngle(makeFrame({ t: 0, flex: 90, noWorld: true }), kneeSpec, "right")).toBeNull();
    expect(jointAngle({ t: 0, landmarks: [], world: [] }, kneeSpec, "right")).toBeNull();
    expect(jointAngle(frame(90), withSpec({ angle: ["hip", "vertical-up", "ankle"] }), "right")).toBeNull();
  });
});

describe("signed angles", () => {
  const shank = (signed: CameraSpec["signed"], plane: CameraSpec["plane"] = "sagittal") => withSpec({ angle: ["vertical-up", "knee", "ankle"], plane, signed });
  it("stays unsigned without a convention", () => {
    expect(jointAngle(frame(30), shank(undefined), "right")).toBeCloseTo(150, 3);
  });
  it("is negative when the last limb points away from the named direction (forward is +x in the side-on fixture)", () => {
    expect(jointAngle(frame(30), shank({ positiveToward: "forward" }), "right")).toBeCloseTo(-150, 3);
    expect(jointAngle(frame(30), shank({ positiveToward: "back" }), "right")).toBeCloseTo(150, 3);
    expect(jointAngle(frame(30), shank({ positiveToward: "down" }), "right")).toBeCloseTo(150, 3);
    expect(jointAngle(frame(30), shank({ positiveToward: "up" }), "right")).toBeCloseTo(-150, 3);
  });
  it("treats outward and inward as away from or toward the midline of the tested side", () => {
    const front = makeFrame({ t: 0, flex: 30, facing: "front" });
    const out = shank({ positiveToward: "outward" }, "frontal");
    expect(jointAngle(front, out, "right")).toBeCloseTo(-150, 3);
    expect(jointAngle(front, out, "left")).toBeCloseTo(150, 3);
    expect(jointAngle(front, shank({ positiveToward: "inward" }, "frontal"), "right")).toBeCloseTo(150, 3);
  });
  it("horizontal-forward lying on the back points toward the feet: a thigh above flat reads positive, below flat negative", () => {
    const world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
    const set = (side: "left" | "right", name: "shoulder" | "hip" | "knee", x: number, y: number) => {
      world[landmarkIndex(side, name)] = { x, y, z: side === "right" ? -0.1 : 0.1 };
    };
    for (const side of ["left", "right"] as const) {
      set(side, "shoulder", -0.5, 0);
      set(side, "hip", 0, 0);
    }
    const rad20 = (20 * Math.PI) / 180;
    set("right", "knee", 0.4 * Math.cos(rad20), -0.4 * Math.sin(rad20));
    set("left", "knee", 0.4 * Math.cos(rad20), 0.4 * Math.sin(rad20));
    const lying: PoseFrame = { t: 0, landmarks: [], world };
    const thomas = withSpec({ view: "side-on", angle: ["horizontal-forward", "hip", "knee"], signed: { positiveToward: "up" } });
    expect(jointAngle(lying, thomas, "right")).toBeCloseTo(20, 3);
    expect(jointAngle(lying, thomas, "left")).toBeCloseTo(-20, 3);
    expect(jointAngle(lying, { ...thomas, signed: undefined }, "left")).toBeCloseTo(20, 3);
  });
});

describe("framingCheck", () => {
  const side = makeFrame({ t: 0, flex: 90 });
  it("is green when everything passes", () => {
    expect(bodyOrientation(side)).toBe("side-on");
    expect(framingCheck(side, kneeSpec, "right", 0.05)).toEqual({ ok: true, issues: [] });
  });
  it("flags low confidence on a needed landmark", () => {
    const r = framingCheck(makeFrame({ t: 0, flex: 90, visibility: 0.3 }), kneeSpec, "right", 0.05);
    expect(r.ok).toBe(false);
    expect(r.issues.map((i) => i.code)).toEqual(["low-visibility", "low-visibility", "low-visibility"]);
  });
  it("flags a landmark out of frame, and one inside the margin", () => {
    const out = framingCheck(makeFrame({ t: 0, flex: 90, outOfFrame: ["right-ankle"] }), kneeSpec, "right", 0.05);
    expect(out.issues).toEqual([{ code: "out-of-frame", landmark: "ankle" }]);
    expect(framingCheck(side, kneeSpec, "right", 0.4).issues.map((i) => i.code)).toContain("out-of-frame");
  });
  it("uses the record's framingMargin when no margin is passed", () => {
    expect(framingCheck(side, kneeSpec, "right").ok).toBe(true);
    expect(framingCheck(side, { ...kneeSpec, framingMargin: 0.4 }, "right").issues.map((i) => i.code)).toContain("out-of-frame");
    expect(framingCheck(side, { ...kneeSpec, framingMargin: 0.4 }, "right", 0.05).ok).toBe(true);
  });
  it("flags wrong orientation either way round", () => {
    const front = makeFrame({ t: 0, facing: "front" });
    expect(bodyOrientation(front)).toBe("front-on");
    expect(framingCheck(front, kneeSpec, "right", 0.05).issues).toEqual([{ code: "wrong-orientation" }]);
    expect(framingCheck(side, withSpec({ view: "front-on" }), "right", 0.05).issues).toEqual([{ code: "wrong-orientation" }]);
  });
  it("flags missing landmarks and unknown orientation", () => {
    const r = framingCheck({ t: 0, landmarks: [] }, kneeSpec, "right", 0.05);
    expect(r.issues.map((i) => i.code)).toEqual(["missing", "missing", "missing", "orientation-unknown"]);
  });
});

describe("confidenceGate", () => {
  const held = sequence(3, () => 90);
  it("passes when confidence holds for the record's minimum duration", () => {
    expect(confidenceGate(held, kneeSpec, "right")).toHaveLength(1);
  });
  it("fails when confidence is low throughout", () => {
    expect(confidenceGate(sequence(3, () => 90, () => ({ visibility: 0.4 })), kneeSpec, "right")).toEqual([]);
  });
  it("fails when a dip splits the hold into runs shorter than the minimum", () => {
    const dip = sequence(3, () => 90, (s) => (s >= 1.4 && s <= 1.6 ? { visibility: 0.1 } : {}));
    expect(confidenceGate(dip, kneeSpec, "right")).toEqual([]);
  });
  it("fails when the body is turned so the angle cannot be computed", () => {
    expect(confidenceGate(sequence(3, () => 90, () => ({ noWorld: true })), kneeSpec, "right")).toEqual([]);
  });
  it("a zero minimum hold passes on a single good frame", () => {
    expect(confidenceGate([frame(90)], withSpec({ minHoldSeconds: 0 }), "right")).toHaveLength(1);
  });
});

describe("readAngle", () => {
  // Hold at 170 for 2.5 s, move, hold at 90 from 4 s to 7 s with one wild frame at 4.1 s.
  const flexAt = (s: number) => (s < 2.5 ? 10 : s < 4 ? 10 + (s - 2.5) * (80 / 1.5) : 90);
  const frames = sequence(7, flexAt);
  const spiky: PoseFrame[] = frames.map((f, i) => (i === 123 ? makeFrame({ t: f.t, flex: 130 }) : f));

  it("reads the bottom: the steady window at the smaller angles, ignoring a spike", () => {
    const r = readAngle(spiky, kneeSpec, "right");
    expect(r?.angle).toBeCloseTo(90, 3);
    expect(r?.spread).toBeCloseTo(0, 3);
  });
  it("reads the top: the steady window at the larger angles", () => {
    expect(readAngle(spiky, withSpec({ phase: "top" }), "right")?.angle).toBeCloseTo(170, 3);
  });
  it("prefers the steadiest window over a noisier one", () => {
    const r = readAngle(spiky, withSpec({ phase: "whole" }), "right");
    expect(r?.spread).toBeCloseTo(0, 3);
  });
  it("returns null when the gate fails (low confidence)", () => {
    expect(readAngle(sequence(3, () => 90, () => ({ visibility: 0.2 })), kneeSpec, "right")).toBeNull();
  });
  it("returns null for a hold shorter than the minimum", () => {
    expect(readAngle(sequence(1, () => 90), kneeSpec, "right")).toBeNull();
  });
  it("reads a recorded fixture", () => {
    const rec = recorded.frames.map((f) => ({
      t: f.t,
      landmarks: f.landmarks.map(([x, y, z, visibility]) => ({ x: x as number, y: y as number, z: z as number, visibility: visibility as number })),
      world: f.world.map(([x, y, z, visibility]) => ({ x: x as number, y: y as number, z: z as number, visibility: visibility as number })),
    }));
    const spec = withSpec({ minHoldSeconds: 1 });
    expect(framingCheck(rec[4] as PoseFrame, spec, "right", 0.05).ok).toBe(true);
    const r = readAngle(rec, spec, "right");
    expect(r?.angle).toBeCloseTo(90, 0);
  });
});

describe("symmetry", () => {
  it("reports the difference, percent of the larger and the higher side", () => {
    expect(symmetry(100, 80)).toEqual({ difference: 20, percent: 20, higher: "left" });
    expect(symmetry(0, 0)).toEqual({ difference: 0, percent: 0, higher: "equal" });
  });
  it("applies the reference record's threshold when given", () => {
    expect(symmetry(100, 80, 15)).toMatchObject({ asymmetric: true });
    expect(symmetry(100, 80, 20)).toMatchObject({ asymmetric: false });
    expect(symmetry(70, 100, 10).higher).toBe("right");
  });
});

describe("compareReadings", () => {
  it("calls a change inside the error band no clear change", () => {
    expect(compareReadings(95, 105, 15)).toBe("no-clear-change");
    expect(compareReadings(95, 110, 15)).toBe("no-clear-change");
    expect(compareReadings(110, 95, 15)).toBe("no-clear-change");
  });
  it("reports a change beyond the band", () => {
    expect(compareReadings(95, 111, 15)).toBe("increased");
    expect(compareReadings(111, 95, 15)).toBe("decreased");
  });
  it("a zero band still treats an identical reading as no change", () => {
    expect(compareReadings(5, 5, 0)).toBe("no-clear-change");
    expect(compareReadings(5, 6, 0)).toBe("increased");
  });
});
