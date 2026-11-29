// K26: every trunk and upper-body rehab stage keeps at least one protected include, and each protected
// include can be met by a catalogue exercise the stage itself does not exclude (so a plan cannot drop
// the strengthening around the injury, and the validator can always add it back).
import { libraryExercises } from "@openphysio/catalog";
import { expect, test } from "vitest";
import { allRecords } from "./index.ts";

const AREAS = ["neck", "shoulder", "elbow", "wrist", "upper_back", "lower_back"];
const stages = allRecords.rehabStages.filter((s) => AREAS.includes(s.scope.bodyArea as string));

test("trunk and upper-body stages: four per area and per specific type", () => {
  expect(stages).toHaveLength(36);
});

test("every stage has at least one protected include", () => {
  for (const s of stages) expect(s.include.some((i) => i.protected), s.id).toBe(true);
});

test("every protected include is met by an exercise the stage does not exclude", () => {
  for (const s of stages)
    for (const i of s.include.filter((x) => x.protected)) {
      const ok = libraryExercises.some((e) => {
        const touches = e.loads.includes(s.scope.bodyArea!) || e.avoidIf.includes(s.scope.bodyArea!);
        const excluded = touches && (s.exclude.loadTypes.includes(e.loadType) || s.exclude.impacts.includes(e.impact) || s.exclude.patterns.includes(e.pattern));
        return !excluded && (!i.pattern || i.pattern === e.pattern) && (!i.loadType || i.loadType === e.loadType) && (!i.muscleGroupId || e.primaryMuscles.includes(i.muscleGroupId));
      });
      expect(ok, `${s.id}: ${JSON.stringify(i)}`).toBe(true);
    }
});
