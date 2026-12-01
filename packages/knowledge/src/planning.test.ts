import { resolveNutrition } from "@openphysio/core";
import { expect, test } from "vitest";
import { allRecords } from "./index.ts";
import { composeRecords, nutritionGoalOf } from "./planning.ts";

const goals = allRecords.goals.map((g) => ({ id: g.id, nutrition: nutritionGoalOf(g) }));

test("nutrition: gain and lose goals carry positive magnitudes with sources; other goals fall back to maintain", () => {
  expect(resolveNutrition(goals, ["gain_weight"])).toMatchObject({ direction: "gain", energyPct: { min: 10, max: 20 }, weightPctPerWeek: { min: 0.25, max: 0.5 } });
  expect(resolveNutrition(goals, ["fat_loss"])).toMatchObject({ direction: "lose", energyPct: { min: 10, max: 20 }, weightPctPerWeek: { min: 0.5, max: 1 } });
  expect(resolveNutrition(goals, ["gain_weight"]).sourceIds.length).toBeGreaterThan(0);
  expect(resolveNutrition(goals, ["swim_more"]).direction).toBe("maintain");
});

test("the planning records carry the session limits the composer reads", () => {
  const r = composeRecords();
  expect(r.priority && r.periodisation && r.lightSession).toBeTruthy();
  for (const s of r.validator.sessionRules) {
    expect(s.maxExercisesPerSession).toBeGreaterThan(0);
    expect(s.secondsPerRep).toBeGreaterThan(0);
    expect(s.warmup?.exerciseIds.length).toBeGreaterThan(0);
  }
});
