import { libraryExercises } from "@openphysio/catalog";
import { expect, test } from "vitest";
import type { Injury, Profile } from "../profile/db";
import { cautionFor, detailFor } from "./detail";

const profile = { experience: "beginner", equipment: ["band", "dumbbell"], trainingDays: [], poolDays: [], sessionMinutes: null } as unknown as Profile;
const knee = { id: "i1", status: "active", deletedAt: null, bodyArea: "knee", avoidAreas: ["knee"], stageId: null } as unknown as Injury;
const kneeExercise = libraryExercises.find((e) => e.avoidIf.includes("knee"))!;

test("every library exercise builds a page", () => {
  for (const e of libraryExercises) {
    const d = detailFor(e.id);
    expect(d?.cues.length).toBeGreaterThan(0);
    expect(d?.sources.length).toBeGreaterThan(0);
  }
  expect(detailFor("nope")).toBeUndefined();
});

test("a caution shows only with a conflicting injury, and the swap is safe", () => {
  expect(cautionFor(kneeExercise.id, [], profile)).toBeUndefined();
  expect(cautionFor(kneeExercise.id, [{ ...knee, status: "resolved" }], profile)).toBeUndefined();
  const c = cautionFor(kneeExercise.id, [knee], profile);
  expect(c?.areas).toContain("knee");
  if (c?.swap) expect(c.swap.avoidIf).not.toContain("knee");
  const safe = libraryExercises.find((e) => !e.avoidIf.includes("knee") && !e.loads.includes("knee"))!;
  expect(cautionFor(safe.id, [knee], profile)).toBeUndefined();
});
