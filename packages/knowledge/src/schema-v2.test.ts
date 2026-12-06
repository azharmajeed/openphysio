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
  for (const k of ["goals", "doseGuidelines", "progressionRules", "sessionRules", "loadLimits", "nutritionRules", "negationLists", "rehabStages", "painModels", "screeningItems", "assessmentTests", "measurementMethods", "referenceValues", "findingRules", "retestRules", "suggestionRules", "notes"] as const)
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
    ["session rule unknown kind", (d) => (first(d, "sessionRules").kind = "nope"), "unknown session rule kind"],
    ["priority weights rise", (d) => (d.sessionRules[1] as unknown as { rankWeights: number[] }).rankWeights.push(0.9), "must not rise"],
    ["priority weight out of range", (d) => (d.sessionRules[1] as unknown as { beyondWeight: number }).beyondWeight = 2, "rank weight must be"],
    ["periodisation phase count", (d) => (d.sessionRules[2] as unknown as { phases: unknown[] }).phases.pop(), "one phase per week"],
    ["periodisation without deload", (d) => ((d.sessionRules[2] as unknown as { phases: { focus: string }[] }).phases[1]!.focus = "build"), "needs a deload week"],
    ["periodisation retest outside block", (d) => ((d.sessionRules[2] as unknown as { retestWeek: number }).retestWeek = 5), "retestWeek must fall"],
    ["light session fraction", (d) => ((d.sessionRules[3] as unknown as { doseFraction: number }).doseFraction = 1), "doseFraction must be between"],
    ["load weekly minimum above maximum", (d) => (first(d, "loadLimits").weeklyMin = { min: 20, max: 20, unit: "sets" }), "must not exceed the weekly maximum"],
    ["pace on wrong metric", (d) => (d.loadLimits[1]!.metric = "hard-sets"), "assumedPace only applies"],
    ["pace out of range", (d) => (d.loadLimits[1]!.assumedPace!.minutesPerKilometer = 40), "assumedPace must be"],
    ["nutrition rule out of range", (d) => (d.nutritionRules[0]!.trendAdjustKcal = 0), "trendAdjustKcal must be"],
    ["goal weight change out of range", (d) => (d.goals[0]!.nutrition = { weightChangePercentPerWeek: { min: 0, max: 9 } }), "weight change"],
    ["session unknown exercise", (d) => (first(d, "sessionRules").warmup.exerciseIds = ["nope"]), "not in catalogue"],
    ["load unit does not fit metric", (d) => (first(d, "loadLimits").weeklyMax.unit = "meters"), "not valid here"],
    ["deload week outside block", (d) => (first(d, "loadLimits").deload.week = 9), "inside the block"],
    ["stage include with only a quality", (d) => { const i = first(d, "rehabStages").include[0]; delete i.muscleGroupId; delete i.loadType; delete i.pattern; i.quality = "strength"; }, "not only a quality"],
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
    ["camera bad landmark", (d) => (first(d, "assessmentTests").methods[0].camera.measures[0].angle[0] = "nose"), "three known landmarks"],
    ["camera without measures", (d) => (first(d, "assessmentTests").methods[0].camera.measures = []), "at least one measure"],
    ["camera measure ids repeat", (d) => (first(d, "assessmentTests").methods[0].camera.measures[1].id = "hip-angle"), "measure ids repeat"],
    ["form measure without threshold", (d) => delete first(d, "assessmentTests").methods[0].camera.measures[1].threshold, "needs a threshold"],
    ["threshold without a known source", (d) => (first(d, "assessmentTests").methods[0].camera.measures[1].threshold.sourceIds = ["nope"]), "source nope unknown"],
    ["threshold direction unknown", (d) => (first(d, "assessmentTests").methods[0].camera.measures[1].threshold.flagWhen = "near"), "above or below"],
    ["camera rotation plane", (d) => (first(d, "assessmentTests").methods[0].camera.measures[0].plane = "transverse"), "cannot read rotation"],
    ["sign direction unknown", (d) => (first(d, "assessmentTests").methods[0].camera.measures[0].signed = { positiveToward: "left" }), "unknown sign direction"],
    ["signed angle ends on a reference", (d) => (first(d, "assessmentTests").methods[0].camera.measures[0].angle[2] = "vertical-up"), "body landmark last"],
    ["framing margin out of range", (d) => (first(d, "assessmentTests").methods[0].camera.framingMargin = 0.9), "framingMargin"],
    ["camera-unsupported test with a camera", (d) => (first(d, "assessmentTests").cameraUnsupported = "rotation"), "camera-unsupported"],
    ["test unknown equipment", (d) => (first(d, "assessmentTests").kit = ["jetpack"]), "not catalogue equipment or assessment kit"],
    ["test kit from the assessment list", (d) => (first(d, "assessmentTests").kit = ["wall", "step", "chair", "tape-measure", "phone-prop", "band"]), ""],
    ["contraindication empty stage list", (d) => (first(d, "assessmentTests").contraindications[0].stageIds = []), "stageIds is empty"],
    ["contraindication empty irritability list", (d) => (first(d, "assessmentTests").contraindications[0].irritability = []), "irritability is empty"],
    ["contraindication stage of another area", (d) => (first(d, "assessmentTests").contraindications[0].bodyArea = "knee"), "is not a knee stage"],
    ["contraindication unknown stage", (d) => (first(d, "assessmentTests").contraindications[0].stageIds = ["nope"]), "stage nope unknown"],
    ["method unit mismatch", (d) => (first(d, "measurementMethods").unit = "reps"), "is measured in degrees"],
    ["reference unit not measured by test", (d) => (first(d, "referenceValues").unit = "centimeters"), "no method of fx-test"],
    ["reference band below limit", (d) => (first(d, "referenceValues").limitedBelow = 170), "limitedBelow must not exceed"],
    ["reference without direction", (d) => delete first(d, "referenceValues").direction, "direction must be"],
    ["reference higher with limitedAbove", (d) => (first(d, "referenceValues").limitedAbove = 200), "uses limitedBelow only"],
    ["reference lower is better band", (d) => ((first(d, "referenceValues").direction = "lower-is-better"), (first(d, "referenceValues").limitedAbove = 170), delete first(d, "referenceValues").limitedBelow), "limitedAbove must not be below"],
    ["reference without typical band", (d) => delete first(d, "referenceValues").typical, "typical band"],
    ["symmetry-only with a band", (d) => (d.referenceValues[1]!.typical = { min: 1, max: 2 }), "has no bands"],
    ["symmetry-only without a gap", (d) => delete d.referenceValues[1]!.asymmetryPercent, "needs asymmetryPercent"],
    ["reference unknown test", (d) => (first(d, "referenceValues").scope.testId = "nope"), "scope testId"],
    ["finding without testId", (d) => (first(d, "findingRules").scope = {}), "scope.testId is required"],
    ["form-flag without a measure", (d) => delete d.findingRules[1]!.measureId, "names a camera measure"],
    ["form-flag on a measure without threshold", (d) => (d.findingRules[1]!.measureId = "hip-angle"), "names a camera measure"],
    ["measureId on another condition", (d) => (d.findingRules[0]!.measureId = "hip-angle"), "only for form-flag"],
    ["retest unknown test", (d) => (first(d, "retestRules").testIds = ["nope"]), "test nope unknown"],
    ["suggestion unknown group", (d) => (d.suggestionRules[0]!.rule = { kind: "gap", muscleGroupId: "nope", afterDays: 5 }), "muscle group nope unknown"],
    ["balance without unit", (d) => delete (d.suggestionRules[0]!.rule as { unit?: string }).unit, "balance unit"],
    ["starter without label", (d) => ((d.suggestionRules[1]!.rule as { label: string }).label = ""), "label is empty"],
    ["starter unknown place", (d) => ((d.suggestionRules[1]!.rule as { place: string }).place = "moon"), "unknown place"],
    ["starter unknown equipment", (d) => ((d.suggestionRules[1]!.rule as { equipment: string[] }).equipment = ["jetpack"]), "equipment has an unknown value"],
    ["starter without duration", (d) => ((d.suggestionRules[1]!.rule as { durationMinutes: number }).durationMinutes = 0), "durationMinutes"],
    ["more than three shown", (d) => ((d.suggestionRules[2]!.rule as { maxShown: number }).maxShown = 4), "maxShown must be"],
    ["two limit rules", (d) => d.suggestionRules.push({ ...d.suggestionRules[2]!, id: "fx-limit-2" }), "at most one limit"],
    ["negation list empty", (d) => (d.negationLists[0]!.words = []), "needs words"],
    ["negation list repeats", (d) => (d.negationLists[0]!.words = ["no", "no"]), "words repeat"],
    ["note unknown source", (d) => (d.notes[0]!.sourceIds = ["nope"]), "source nope unknown"],
    ["dose in prose", (d) => (first(d, "rehabStages").aim = "Do 3 sets of bridges."), "dose in words"],
    ["dose in test steps", (d) => (first(d, "assessmentTests").steps = ["Hold for 30 seconds."]), "dose in words"],
    ["duplicate id", (d) => d.goals.push(d.goals[0]!), "duplicate ids"],
    // D-28 (K33) fields
    ["field grade on a missing path", (d) => (first(d, "painModels").fieldGrades = [{ path: "nextMorning.nope", grade: "B", sourceIds: first(d, "painModels").sourceIds }]), "fieldGrades path nextMorning.nope"],
    ["field grade source not the record's", (d) => (first(d, "painModels").fieldGrades = [{ path: "acceptable", grade: "B", sourceIds: ["nope"] }]), "fieldGrades acceptable needs sources"],
    ["field grade bad grade", (d) => (first(d, "painModels").fieldGrades = [{ path: "acceptable", grade: "D", sourceIds: first(d, "painModels").sourceIds }]), "fieldGrades acceptable grade"],
    ["flare step-back not whole", (d) => (first(d, "painModels").flare.stepBackSets = 0.5), "flare.stepBackSets"],
    ["readiness direction unknown", (d) => (first(d, "progressionRules").readiness[0].direction = "sideways"), "readiness direction unknown"],
    ["readiness action unknown", (d) => (first(d, "progressionRules").readiness[0].action = "block"), "a number threshold and an action"],
    ["thresholdSd on sleep", (d) => (first(d, "progressionRules").readiness[0].thresholdSd = 1), "thresholdSd only applies"],
    ["hr window not whole", (d) => (first(d, "progressionRules").readinessWindow.hrSustainDays = 0), "hrSustainDays must be a whole number"],
    ["keepApart unknown stage", (d) => (first(d, "sessionRules").keepApart = [["power", "nope"]]), "keepApart has an unknown value"],
    ["keepApart same stage", (d) => (first(d, "sessionRules").keepApart = [["power", "power"]]), "keepApart pairs"],
    ["maintenance floor out of range", (d) => ((d.sessionRules[1] as unknown as { maintenanceSessionsPerWeek: number }).maintenanceSessionsPerWeek = 8), "maintenanceSessionsPerWeek"],
    ["stage excludes unknown equipment", (d) => (first(d, "rehabStages").exclude.equipment = ["jetpack"]), "exclude.equipment has an unknown value"],
    ["re-test without onNewInjury", (d) => delete first(d, "retestRules").onNewInjury, "onNewInjury must be true or false"],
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
  // `where` filters by non-scope fields before specificity is applied
  expect(select("loadLimits", { modality: "run" }, d, { metric: "run-distance" }).record?.id).toBe("fx-pace");
  expect(select("loadLimits", { modality: "run" }, d, { metric: "hard-sets" }).record).toBeUndefined();
  expect(select("sessionRules", {}, d, { kind: "light-session" }).record?.id).toBe("fx-light");
  expect(select("sessionRules", {}, d, { kind: "priority" }).record?.id).toBe("fx-priority");
  expect(select("nutritionRules", {}, d).record?.id).toBe("fx-nutrition");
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

test("the negation record keeps exactly the words red-flags.json has", async () => {
  const { all, redFlags } = await import("./data.ts");
  expect(all.negationLists.flatMap((r) => r.words)).toEqual(redFlags.negation);
});
