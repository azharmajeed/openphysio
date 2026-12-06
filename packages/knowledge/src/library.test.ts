// Exercise library content (PRD-003 AC-19, D-24): what each exercise trains, its purpose and
// common mistakes. Checks the real content, all records included (drafts are labelled in the app).
import { libraryExercises } from "@openphysio/catalog";
import { expect, test } from "vitest";
import { allRecords, DOSE_WORDS } from "./index.ts";

/** Minimum exercises per muscle group in the library, agreed with Azhar for D-24 (2026-11-28). */
const MIN_PER_GROUP = 5;
/** Movements with no honest secondary muscle among our muscle records. */
const NO_SECONDARY: Record<string, string> = {
  leg_extension: "machine isolation of the quadriceps",
  calf_stretch: "a stretch; both calf muscles are already primary",
  wrist_curl: "isolation of the wrist flexors",
  wrist_extension: "isolation of the wrist extensors",
};

// Cardio session templates (run, swim, machines) are not in the muscle library.
const movements = libraryExercises.filter((e) => e.loadType !== "cardio");
const { exerciseMuscles, muscleGroups, claims, faults } = allRecords;
const groupsOf = (muscleId: string) =>
  muscleGroups.filter((g) => g.muscleIds.includes(muscleId)).map((g) => g.id);
const links = (id: string, role: string) =>
  exerciseMuscles.filter((r) => r.exerciseId === id && r.role === role);
const primaryGroups = (id: string) =>
  new Set(links(id, "primary").flatMap((r) => groupsOf(r.muscleId)));

test("every muscle group has at least the minimum number of exercises (primary role)", () => {
  const counts = Object.fromEntries(muscleGroups.map((g) => [g.id, 0]));
  for (const e of movements) for (const g of primaryGroups(e.id)) counts[g]! += 1;
  console.info("library exercises per muscle group:", counts);
  const thin = Object.entries(counts).filter(([, n]) => n < MIN_PER_GROUP);
  expect(thin).toEqual([]);
});

test("catalogue primaryMuscles tags agree with the knowledge base primary links", () => {
  const off = movements.flatMap((e) =>
    e.primaryMuscles
      .filter((tag) => tag !== "cardio" && !primaryGroups(e.id).has(tag))
      .map((tag) => `${e.id}: tag ${tag}, knowledge primary ${[...primaryGroups(e.id)].join(",")}`),
  );
  expect(off).toEqual([]);
});

test("every movement has primary and secondary muscles (isolation exceptions listed)", () => {
  const noPrimary = movements.filter((e) => links(e.id, "primary").length === 0).map((e) => e.id);
  const noSecondary = movements
    .filter((e) => links(e.id, "secondary").length === 0 && !NO_SECONDARY[e.id])
    .map((e) => e.id);
  expect(noPrimary).toEqual([]);
  expect(noSecondary).toEqual([]);
  for (const id of Object.keys(NO_SECONDARY)) expect(links(id, "secondary")).toEqual([]);
});

test("every movement has one purpose claim and 2 to 4 common mistakes", () => {
  const noPurpose = movements.filter(
    (e) => !claims.some((c) => c.id === `claim-purpose-${e.id}` && c.subjects.includes(e.id)),
  );
  const mistakes = (id: string) => faults.filter((f) => f.exerciseId === id).length;
  const badMistakes = movements.filter((e) => mistakes(e.id) < 2 || mistakes(e.id) > 4);
  expect(noPurpose.map((e) => e.id)).toEqual([]);
  expect(badMistakes.map((e) => `${e.id}: ${mistakes(e.id)}`)).toEqual([]);
});

test("library text carries no dose numbers (doses come from dose records, D-23)", () => {
  const dose = DOSE_WORDS;
  const texts = [
    ...claims.filter((c) => c.id.startsWith("claim-purpose-")).map((c) => c.text),
    ...faults.map((f) => `${f.description} ${f.whyItMatters}`),
  ];
  expect(texts.filter((t) => dose.test(t))).toEqual([]);
});

test("no tendon pain-relief claim for isometric holds anywhere in the records (D-28 row 5)", () => {
  // every string in every record, except bibliographic titles (a cited paper's own title is not our claim)
  const strings = (v: unknown, key = ""): string[] =>
    typeof v === "string" ? (key === "citation" ? [] : [v])
    : Array.isArray(v) ? v.flatMap((x) => strings(x))
    : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => strings(x, k))
    : [];
  const relief = /analges|reliev|(?<!no )pain[- ]relief|eas(e|es|ed|ing) (the )?pain|less pain|cuts? pain|reduc\w* (tendon )?pain|calms? (the )?pain/i;
  expect(strings(allRecords).filter((s) => /isometric|\bholds?\b/i.test(s) && relief.test(s))).toEqual([]);
});
