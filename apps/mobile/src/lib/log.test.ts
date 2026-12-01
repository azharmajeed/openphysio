import { exercises } from "@openphysio/catalog";
import { expect, test } from "vitest";
import { doseOf, pickerExercises, REST, restFor } from "./log.ts";

test("rest comes from the dose record, else a fallback by kind of exercise", () => {
  const squat = exercises.find((e) => e.id === "goblet_squat")!;
  expect(doseOf(squat)?.restSec?.min).toBeGreaterThan(0);
  expect(restFor(squat)).toBe(doseOf(squat)!.restSec!.min);
  const plyo = exercises.find((e) => e.sessionTypes.includes("plyo"))!;
  expect(restFor({ ...plyo, id: "nope" })).toBe(REST.plyoS);
  expect(restFor({ ...plyo, id: "nope", sessionTypes: ["lower_strength"], unit: "seconds" })).toBe(REST.timedS);
  expect(restFor({ ...plyo, id: "nope", sessionTypes: ["lower_strength"], unit: "reps" })).toBe(REST.lightS);
});

test("picker honours injuries, equipment and search", () => {
  const all = pickerExercises("gym", { equipment: ["gym"] }, [], { query: "", sessionType: null });
  const hurt = pickerExercises("gym", { equipment: ["gym"] }, [{ status: "active", avoidAreas: ["knee"] }], { query: "", sessionType: null });
  expect(hurt.length).toBeLessThan(all.length);
  expect(hurt.every((e) => !e.avoidIf.includes("knee"))).toBe(true);
  const home = pickerExercises("home", { equipment: ["gym"] }, [], { query: "", sessionType: null });
  expect(home.every((e) => e.equipment.some((x) => x !== "gym"))).toBe(true);
  expect(pickerExercises("gym", { equipment: ["gym"] }, [], { query: "squat", sessionType: null }).every((e) => /squat/i.test(e.name))).toBe(true);
});
