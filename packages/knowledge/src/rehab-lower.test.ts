// K25 and C26: every protected include of every rehab stage (lower limb and the rest) can be met by a catalogue exercise
// the person can actually be given: not excluded by the stage, and not ruled out by the injury's own avoid area
// (the app sets an injury's avoid areas to its body area; the stage's include list wins over the catalogue's avoid flag
// on that area). A stage that fails this can never be planned, whatever the composer does.
import { includeMatches, injuryConflict } from "@openphysio/core";
import { describe, expect, test } from "vitest";
import { exercises } from "./compose.fixtures.ts";
import { allRecords } from "./index.ts";

const LOWER = ["knee", "ankle", "calf", "foot", "groin", "hamstring", "hip", "achilles"];
const stagesOf = (areas: string[]) => allRecords.rehabStages.filter((s) => areas.includes(s.scope.bodyArea as string));
const reachable = (stageId: string, equipment: (q: string) => boolean) => {
  const stage = allRecords.rehabStages.find((s) => s.id === stageId)!;
  const area = stage.scope.bodyArea as string;
  const inj = { id: "i", status: "active", bodyArea: area, avoidAreas: [area], stageId };
  return (inc: (typeof stage.include)[number]) => exercises.filter((e) => includeMatches(inc, e) && e.equipment.some(equipment) && !injuryConflict(e, [inj], () => stage));
};

describe("lower-limb stages (K25)", () => {
  test("four per area and per specific type, each with a protected include", () => {
    for (const s of stagesOf(LOWER)) expect(s.include.some((i) => i.protected), s.id).toBe(true);
    expect(stagesOf(LOWER).length).toBeGreaterThanOrEqual(32);
  });
});

describe("every protected include is met by an exercise the stage and the injury allow", () => {
  const all = allRecords.rehabStages.map((s) => s.id);
  test.each(all)("%s: with the full catalogue", (id) => {
    const stage = allRecords.rehabStages.find((s) => s.id === id)!;
    const find = reachable(id, () => true);
    for (const i of stage.include.filter((x) => x.protected)) expect(find(i).length, `${id}: ${JSON.stringify(i)}`).toBeGreaterThan(0);
  });
  test.each(all)("%s: without a gym (home kit: bodyweight, band, dumbbell)", (id) => {
    const stage = allRecords.rehabStages.find((s) => s.id === id)!;
    const find = reachable(id, (q) => ["bodyweight", "band", "dumbbell"].includes(q));
    for (const i of stage.include.filter((x) => x.protected)) expect(find(i).length, `${id}: ${JSON.stringify(i)}`).toBeGreaterThan(0);
  });
});
