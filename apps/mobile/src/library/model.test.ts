import { libraryExercises } from "@openphysio/catalog";
import { expect, test } from "vitest";
import { REGION_IDS } from "../components/bodymap/regions";
import { cautionAreas, exercisesFor, matches, muscleInfo, muscleList, NO_FILTERS, search } from "./model";

test("every muscle group has a body map region and a name", () => {
  for (const g of muscleList) {
    expect(REGION_IDS).toContain(g.id);
    expect(g.name).toBeTruthy();
  }
});

test("a muscle sheet lists primary exercises first, and the catalogue's primary muscle is always in", () => {
  for (const g of muscleList) {
    const list = exercisesFor(g.id);
    const firstSecondary = list.findIndex((x) => x.role === "secondary");
    if (firstSecondary >= 0) expect(list.slice(firstSecondary).every((x) => x.role === "secondary")).toBe(true);
    for (const e of libraryExercises.filter((x) => x.primaryMuscles.includes(g.id))) expect(list.find((x) => x.exercise.id === e.id)?.role).toBe("primary");
  }
  expect(muscleInfo("quads").dailyLife.length).toBeGreaterThan(0);
});

test("search matches names, equipment and goal narrow it", () => {
  const squat = search({ ...NO_FILTERS, query: "SQUAT" });
  expect(squat.length).toBeGreaterThan(0);
  expect(squat.every((e) => e.name.toLowerCase().includes("squat"))).toBe(true);
  const bw = search({ ...NO_FILTERS, equipment: "bodyweight" });
  expect(bw.length).toBeLessThan(libraryExercises.length);
  expect(bw.every((e) => e.equipment.includes("bodyweight"))).toBe(true);
  const run = search({ ...NO_FILTERS, goal: "run_faster_longer" });
  expect(run.length).toBeGreaterThan(0);
  expect(run.length).toBeLessThan(libraryExercises.length);
  expect(libraryExercises.every((e) => matches(e, NO_FILTERS))).toBe(true);
});

test("injuries flag an exercise but never remove it", () => {
  const e = libraryExercises.find((x) => x.avoidIf.length)!;
  const knee = { status: "active", deletedAt: null, avoidAreas: [e.avoidIf[0]!] } as Parameters<typeof cautionAreas>[1][number];
  expect(cautionAreas(e, [knee])).toEqual([e.avoidIf[0]]);
  expect(cautionAreas(e, [])).toEqual([]);
  expect(search(NO_FILTERS)).toHaveLength(libraryExercises.length);
});
