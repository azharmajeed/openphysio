import { expect, test } from "vitest";
import { buildReviewPage } from "./review-page.ts";
import { fixture } from "./fixture.test-data.ts";
import { DOSE_WORDS, publish, select, validate } from "./index.ts";
import type { KnowledgeData, ReviewState } from "./types.ts";

type Mutate = (d: KnowledgeData) => void;
// Mutation tests poke at records by field name, so they read them loosely.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const first = <K extends keyof KnowledgeData>(d: KnowledgeData, k: K) => d[k][0] as unknown as Record<string, any>;

test("the v2 fixture is valid and covers every new type", () => {
  const d = fixture();
  expect(validate(d)).toEqual([]);
  for (const k of ["goals", "doseGuidelines", "progressionRules", "sessionRules", "loadLimits", "rehabStages", "painModels", "screeningItems", "assessmentTests", "measurementMethods", "referenceValues", "findingRules", "retestRules", "suggestionRules", "notes"] as const)
    expect(d[k].length, k).toBeGreaterThan(0);
});

test("validate catches broken v2 records", () => {
  const cases: [string, Mutate, string][] = [
    ["unknown source", (d) => (first(d, "doseGuidelines").sourceIds = ["nope"]), "source nope unknown"],
    ["no source", (d) => (first(d, "loadLimits").sourceIds = []), "needs at least one source"],
    ["bad grade", (d) => (first(d, "painModels").grade = "D"), "grade must be"],
    ["goal needs unknown group", (d) => (first(d, "goals").needs[0].muscleGroupId = "nope"), "muscle group nope unknown"],
    ["goal unknown test", (d) => (first(d, "goals").progressMeasures[0].testId = "nope"), "progress measure"],
    ["scope unknown id", (d) => (first(d, "doseGuidelines").scope.muscleGroupId = "nope"), "scope muscleGroupId"],
    ["scope unknown key", (d) => (first(d, "doseGuidelines").scope.colour = "red"), "unknown scope key colour"],
    ["dose range unordered", (d) => (first(d, "doseGuidelines").sets = { min: 5, max: 2 }), "not ordered"],
    ["dose without work", (d) => (first(d, "doseGuidelines").work = {}), "needs reps, time"],
    ["dose bad unit", (d) => (first(d, "doseGuidelines").restBetweenSets.unit = "furlongs"), "unit furlongs"],
    ["dose rest in distance", (d) => (first(d, "doseGuidelines").restBetweenSets.unit = "meters"), "not valid here"],
    ["dose unknown progression", (d) => (first(d, "doseGuidelines").progressionRuleId = "nope"), "progression rule nope"],
    ["intensity out of range", (d) => (first(d, "doseGuidelines").intensity.range = { min: 7, max: 12 }), "within 0 to 10"],
    ["progression bands overlap", (d) => (first(d, "progressionRules").regress.rpeMin = 5), "below the regress band"],
    ["session rest not time", (d) => (first(d, "sessionRules").restBetweenHardSessions.unit = "kg"), "not valid here"],
    ["session unknown exercise", (d) => (first(d, "sessionRules").warmup.exerciseIds = ["nope"]), "not in catalogue"],
    ["load unit does not fit metric", (d) => (first(d, "loadLimits").weeklyMax.unit = "meters"), "not valid here"],
    ["deload week outside block", (d) => (first(d, "loadLimits").deload.week = 9), "inside the block"],
    ["stage without includes", (d) => (first(d, "rehabStages").include = []), "at least one include"],
    ["stage without criteria", (d) => (first(d, "rehabStages").progressCriteria = []), "needs progress criteria"],
    ["stage unknown dose", (d) => (first(d, "rehabStages").include[0].doseGuidelineIds = ["nope"]), "dose guideline nope"],
    ["stage without area", (d) => (first(d, "rehabStages").scope = {}), "bodyArea is required"],
    ["pain band out of range", (d) => (first(d, "painModels").bands[0].pain = { min: 0, max: 11 }), "within 0 to 10"],
    ["screening stop mismatch", (d) => (first(d, "screeningItems").stopWhen = { atLeast: 3 }), "stopWhen"],
    ["screening bad pattern", (d) => (first(d, "screeningItems").phrases = [{ pattern: "(" }]), "regular expression"],
    ["test without method", (d) => (first(d, "assessmentTests").methods = []), "at least one method"],
    ["test without steps", (d) => (first(d, "assessmentTests").steps = []), "needs steps"],
    ["test without safety notes", (d) => (first(d, "assessmentTests").safetyNotes = []), "needs safety notes"],
    ["test unknown method", (d) => (first(d, "assessmentTests").methods[1].methodId = "nope"), "method nope unknown"],
    ["camera spec missing", (d) => delete first(d, "assessmentTests").methods[0].camera, "camera spec exactly when"],
    ["camera not first", (d) => first(d, "assessmentTests").methods.reverse(), "camera method goes first"],
    ["camera bad landmark", (d) => (first(d, "assessmentTests").methods[0].camera.angle[0] = "nose"), "three known landmarks"],
    ["test unknown equipment", (d) => (first(d, "assessmentTests").kit = ["jetpack"]), "not catalogue equipment"],
    ["contraindication unknown stage", (d) => (first(d, "assessmentTests").contraindications[0].stageIds = ["nope"]), "stage nope unknown"],
    ["method unit mismatch", (d) => (first(d, "measurementMethods").unit = "reps"), "is measured in degrees"],
    ["reference unit not measured by test", (d) => (first(d, "referenceValues").unit = "centimeters"), "no method of fx-test"],
    ["reference band below limit", (d) => (first(d, "referenceValues").limitedBelow = 170), "limitedBelow must not exceed"],
    ["reference unknown test", (d) => (first(d, "referenceValues").scope.testId = "nope"), "scope testId"],
    ["finding without testId", (d) => (first(d, "findingRules").scope = {}), "scope.testId is required"],
    ["retest unknown test", (d) => (first(d, "retestRules").testIds = ["nope"]), "test nope unknown"],
    ["suggestion unknown group", (d) => (d.suggestionRules[0]!.rule = { kind: "gap", muscleGroupId: "nope", afterDays: 5 }), "muscle group nope unknown"],
    ["note unknown source", (d) => (d.notes[0]!.sourceIds = ["nope"]), "source nope unknown"],
    ["dose in prose", (d) => (first(d, "rehabStages").aim = "Do 3 sets of bridges."), "dose in words"],
    ["dose in test steps", (d) => (first(d, "assessmentTests").steps = ["Hold for 30 seconds."]), "dose in words"],
    ["duplicate id", (d) => d.goals.push(d.goals[0]!), "duplicate ids"],
  ];
  for (const [name, mutate, want] of cases) {
    const d = fixture();
    mutate(d);
    expect(validate(d).join("\n"), name).toContain(want);
  }
});

test("the dose-word check catches doses in words", () => {
  for (const s of ["3 sets", "10 reps", "30 seconds", "2 minutes", "3x"]) expect(DOSE_WORDS.test(s), s).toBe(true);
  expect(DOSE_WORDS.test("Keep your ribs down.")).toBe(false);
});

test("select: most specific wins, then the general record, else a gap reason", () => {
  const d = fixture();
  const full = { goalId: "fx-goal", quality: "strength" as const, muscleGroupId: "glutes" };
  expect(select("doseGuidelines", full, d).record?.id).toBe("fx-dose");
  // query keys a record does not name are ignored: still the most specific match
  expect(select("doseGuidelines", { ...full, ageBand: "18-39" }, d).record?.id).toBe("fx-dose");
  // a record naming a key the query lacks does not match: fall back to the general record
  expect(select("doseGuidelines", { quality: "strength" }, d).record?.id).toBe("fx-dose-general");
  expect(select("doseGuidelines", {}, d).record?.id).toBe("fx-dose-general");
  d.doseGuidelines = d.doseGuidelines.filter((r) => r.id !== "fx-dose-general");
  const miss = select("doseGuidelines", { quality: "power" }, d);
  expect(miss.record).toBeUndefined();
  expect(miss.gap).toContain("doseGuidelines");
  // ties go to the lowest id, so the answer is stable
  const twin = structuredClone(d.doseGuidelines[0]!);
  twin.id = "aa-twin";
  d.doseGuidelines.push(twin);
  expect(select("doseGuidelines", full, d).record?.id).toBe("aa-twin");
  // rehab stages are addressed by their own id
  expect(select("rehabStages", { bodyArea: "hip", stageId: "fx-stage" }, d).record?.id).toBe("fx-stage");
  expect(select("rehabStages", { bodyArea: "hip", stageId: "other" }, d).record).toBeUndefined();
  expect(select("loadLimits", { injured: true }, d).record?.id).toBe("fx-load");
  expect(select("loadLimits", { injured: false }, d).record).toBeUndefined();
});

test("publish ships v2 records only when reviewed and their references ship", () => {
  const set = (state: ReviewState) => {
    const d = fixture();
    for (const list of Object.values(d)) for (const r of list) r.review = { state };
    return d;
  };
  expect(publish(set("draft")).doseGuidelines).toHaveLength(0);
  const all = publish(set("source-checked"));
  expect(all.rehabStages).toHaveLength(1);
  expect(all.assessmentTests).toHaveLength(1);
  const d = set("source-checked");
  d.doseGuidelines.find((r) => r.id === "fx-dose")!.review.state = "draft";
  expect(publish(d).rehabStages).toHaveLength(0); // its include cites the draft dose
  const e = set("source-checked");
  e.measurementMethods.find((r) => r.id === "fx-method-timer")!.review.state = "rejected";
  const o2 = publish(e);
  expect(o2.assessmentTests).toHaveLength(0);
  expect(o2.referenceValues).toHaveLength(0);
  expect(o2.findingRules).toHaveLength(0);
  expect(o2.retestRules).toHaveLength(0);
});

test("review page lists v2 records grouped by type and file", () => {
  const d = fixture() as unknown as Record<string, unknown[]>;
  const files = Object.entries({ doseGuidelines: "doses/t.json", rehabStages: "rehab-stages/t.json", goals: "goals/t.json", sources: "sources/t.json" }).map(
    ([kind, file]) => ({ file, kind: kind as keyof KnowledgeData, records: d[kind] as never }),
  );
  const html = buildReviewPage(files);
  expect(html).toContain("doseGuidelines / doses/t.json");
  expect(html).toContain("rehabStages / rehab-stages/t.json");
  expect(html).toContain("fx-stage");
  expect(html).toContain("src-test");
  expect(html).toContain("Grade C");
});
