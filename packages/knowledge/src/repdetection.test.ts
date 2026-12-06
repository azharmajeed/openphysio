import { expect, test } from "vitest";
import { getExercise } from "@openphysio/catalog";
import { POSE_LANDMARK_ORDER, jointAngle, requiredLandmarks, type CameraSpec, type PoseFrame } from "@openphysio/core";
import { allRecords, repDetectionFor, validate } from "./index.ts";
import { fixture } from "./fixture.test-data.ts";
import type { RepDetection } from "./types.ts";

const recs = allRecords.repDetections;
// A synthetic body in world metres (y down, origin at the hips), shoulders and hips apart along z, facing +x.
const XY: Record<string, [number, number]> = { ear: [0, -0.65], shoulder: [0, -0.5], elbow: [0.05, -0.25], wrist: [0.15, -0.05], hip: [0, 0], knee: [0.15, 0.4], ankle: [0, 0.8], heel: [-0.05, 0.85], "foot-index": [0.15, 0.85] };
const frame = (): PoseFrame => {
  const world = POSE_LANDMARK_ORDER.map((name) => {
    const [x, y] = XY[name.replace(/^(left|right)-/, "")] ?? [0, 0];
    return { x, y, z: name.startsWith("right") ? 0.1 : -0.1, visibility: 1 };
  });
  return { t: 0, landmarks: world, world };
};
const exercise = (id: string) => getExercise(id)!;

test("every rep-detection record validates and cites sources that exist", () => {
  expect(recs.length).toBeGreaterThanOrEqual(8);
  expect(validate(allRecords)).toEqual([]);
});

test("each record's landmarks and angle work in A11's maths, and the thresholds are apart", () => {
  for (const r of recs) {
    const spec: CameraSpec = { view: r.view, angle: r.angle, plane: r.plane, phase: "whole", minConfidence: r.minConfidence, minHoldSeconds: 0, signed: r.signed };
    expect(requiredLandmarks(spec).length, r.id).toBeGreaterThan(0);
    for (const side of ["left", "right"] as const)
{
      const a = jointAngle(frame(), spec, side);
      expect(a, `${r.id} ${side}`).not.toBeNull();
      expect(Math.abs(a!), r.id).toBeLessThanOrEqual(180);
    }
    const { top, bottom, hysteresis } = r.thresholds;
    expect(Math.abs(top - bottom), r.id).toBeGreaterThan(2 * hysteresis);
  }
});

test("lookup: exact exercise first, then pattern, then nothing", () => {
  expect(repDetectionFor(recs, exercise("glute_bridge"))?.id).toBe("rep-glute-bridge");
  expect(repDetectionFor(recs, exercise("romanian_deadlift"))?.id).toBe("rep-hinge");
  expect(repDetectionFor(recs, exercise("goblet_squat"))?.id).toBe("rep-squat");
  expect(repDetectionFor(recs, exercise("split_squat"))?.id).toBe("rep-lunge");
  expect(repDetectionFor(recs, exercise("dumbbell_row"))?.id).toBe("rep-single-arm-row");
  expect(repDetectionFor(recs, exercise("wall_sit"))).toBeUndefined(); // excluded from its pattern
  expect(repDetectionFor(recs, exercise("walking_lunge"))).toBeUndefined();
  expect(repDetectionFor(recs, exercise("lying_leg_curl"))).toBeUndefined(); // hinge pattern, but the hinge record names its exercises
  const exact: RepDetection = { ...recs[0]!, id: "x", target: { exerciseIds: ["goblet_squat"] } };
  expect(repDetectionFor([...recs, exact], exercise("goblet_squat"))?.id).toBe("x");
});

test("a new exercise needs a record only: a fixture record is found and validates", () => {
  const d = fixture();
  d.repDetections.push({ ...d.repDetections[0]!, id: "fx-rep-new", target: { exerciseIds: ["bodyweight_squat"] }, angle: ["hip", "knee", "ankle"] });
  expect(validate(d)).toEqual([]);
  expect(repDetectionFor(d.repDetections, { id: "bodyweight_squat", pattern: "squat" })?.id).toBe("fx-rep-new");
  expect(repDetectionFor(d.repDetections, { id: "glute_bridge", pattern: "hinge" })?.id).toBe("fx-rep");
});

test("validate catches broken rep-detection records", () => {
  const cases: [string, (r: RepDetection) => void, string][] = [
    ["no target", (r) => (r.target = {}), "needs exercise ids or a pattern"],
    ["unknown exercise", (r) => (r.target.exerciseIds = ["nope"]), "not in catalogue"],
    ["unknown pattern", (r) => (r.target = { pattern: "dance" as never }), "unknown movement pattern"],
    ["exclude without pattern", (r) => (r.target.excludeExerciseIds = ["glute_bridge"]), "only goes with a pattern"],
    ["bad landmark", (r) => (r.angle[0] = "nose" as never), "three known landmarks"],
    ["reference in the middle", (r) => (r.angle[1] = "vertical-up"), "middle landmark"],
    ["rotation plane", (r) => (r.plane = "transverse" as never), "cannot read rotation"],
    ["thresholds too close", (r) => (r.thresholds.hysteresis = 20), "twice the hysteresis"],
    ["threshold out of range", (r) => (r.thresholds.top = 200), "top threshold"],
    ["rep time unordered", (r) => (r.repSeconds = { min: 5, max: 1 }), "not ordered"],
    ["rep time zero", (r) => (r.repSeconds = { min: 0, max: 5 }), "within 0.2 to 60"],
    ["confidence out of range", (r) => (r.minConfidence = 2), "minConfidence"],
    ["bad sides", (r) => (r.sides = "both" as never), "bilateral or unilateral"],
    ["no hint", (r) => (r.phone.hint = ""), "placement hint is empty"],
    ["bad orientation", (r) => (r.phone.orientation = "upside-down" as never), "orientation"],
    ["no source", (r) => (r.sourceIds = []), "at least one source"],
    ["unknown source", (r) => (r.sourceIds = ["nope"]), "source nope unknown"],
  ];
  for (const [name, mutate, want] of cases) {
    const d = fixture();
    mutate(d.repDetections[0]!);
    expect(validate(d).join("\n"), name).toContain(want);
  }
  const d = fixture();
  d.repDetections.push({ ...d.repDetections[0]!, id: "fx-dup" });
  expect(validate(d).join("\n")).toContain("is also the target of fx-rep");
});
