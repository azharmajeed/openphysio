import { exercises } from "@openphysio/catalog";
import { allRecords } from "@openphysio/knowledge";
import { expect, test } from "vitest";
import { BACK, FRONT, REGION_IDS, ringCentres, bbox } from "./regions.ts";

const groupIds = allRecords.muscleGroups.map((g) => g.id);

test("every catalogue muscle group id has a region", () => {
  expect(groupIds.filter((id) => !REGION_IDS.includes(id))).toEqual([]);
  const used = new Set(exercises.flatMap((e) => e.primaryMuscles).filter((m) => m !== "cardio"));
  expect([...used].filter((id) => !REGION_IDS.includes(id))).toEqual([]);
});

test("every region id exists in the knowledge data", () => {
  expect(REGION_IDS.filter((id) => !groupIds.includes(id))).toEqual([]);
});

test("front and back shapes are non-empty and stay clear of the groin and midline gap", () => {
  for (const map of [FRONT, BACK])
    for (const s of Object.values(map)) expect((s.half?.length ?? 0) + (s.centre?.length ?? 0)).toBeGreaterThan(0);
  // adductors and hip flexors stop short of the midline (x = 60), both halves
  for (const id of ["adductors", "hip_flexors"]) {
    const [b] = FRONT[id].half!.map(bbox);
    expect(b.x + b.w).toBeLessThan(59);
  }
});

test("injury rings: side maps to the right half of each view, groin has none", () => {
  const knee = (view: "front" | "back", side: "left" | "right" | "both" | null) =>
    ringCentres(view, [{ area: "knee", side }]).map((r) => r.cx).sort((a, b) => a - b);
  expect(knee("front", "left")).toEqual([73]);
  expect(knee("front", "right")).toEqual([47]);
  expect(knee("back", "left")).toEqual([47]);
  expect(knee("back", null)).toEqual([47, 73]);
  expect(ringCentres("front", [{ area: "groin" }])).toEqual([]);
  expect(ringCentres("front", [{ area: "lower_back" }])).toEqual([]);
});
