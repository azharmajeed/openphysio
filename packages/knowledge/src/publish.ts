import { libraryExercises, SESSION_TYPES } from "@openphysio/catalog";
import type { KnowledgeData, Review } from "./types.ts";

const SHIPS = new Set<Review["state"]>(["source-checked", "clinician-reviewed"]);

export type Ctx = {
  exerciseIds: ReadonlySet<string>;
  goalIds: ReadonlySet<string>;
  sessionTypes: ReadonlySet<string>;
  equipment: ReadonlySet<string>;
};
export const catalogCtx: Ctx = {
  exerciseIds: new Set(libraryExercises.map((e) => e.id)),
  // goals are knowledge records now; the catalogue has none
  goalIds: new Set(),
  sessionTypes: new Set(SESSION_TYPES),
  equipment: new Set(libraryExercises.flatMap((e) => e.equipment)),
};

const count = (x: KnowledgeData) => Object.values(x).reduce((a, l) => a + l.length, 0);

/**
 * Only records that are source-checked or clinician-reviewed AND whose references are also published.
 * Greatest fixed point: drop records with an unpublished reference until nothing changes (claims and muscles
 * reference each other, so a single pass would not do). Exercises and goals come from the catalogue.
 */
export function publish(d: KnowledgeData, ctx: Ctx = catalogCtx): KnowledgeData {
  const ok = (r: { review: Review }) => SHIPS.has(r.review.state);
  let cur: KnowledgeData = {
    sources: d.sources.filter(ok),
    muscles: d.muscles.filter(ok),
    muscleGroups: d.muscleGroups.filter(ok),
    exerciseMuscles: d.exerciseMuscles.filter(ok),
    cues: d.cues.filter(ok),
    faults: d.faults.filter(ok),
    claims: d.claims.filter(ok),
    videoSegments: d.videoSegments.filter(ok),
    notes: d.notes.filter(ok),
    goals: d.goals.filter(ok),
    doseGuidelines: d.doseGuidelines.filter(ok),
    progressionRules: d.progressionRules.filter(ok),
    sessionRules: d.sessionRules.filter(ok),
    loadLimits: d.loadLimits.filter(ok),
    nutritionRules: d.nutritionRules.filter(ok),
    rehabStages: d.rehabStages.filter(ok),
    painModels: d.painModels.filter(ok),
    screeningItems: d.screeningItems.filter(ok),
    negationLists: d.negationLists.filter(ok),
    assessmentTests: d.assessmentTests.filter(ok),
    measurementMethods: d.measurementMethods.filter(ok),
    referenceValues: d.referenceValues.filter(ok),
    findingRules: d.findingRules.filter(ok),
    retestRules: d.retestRules.filter(ok),
    repDetections: d.repDetections.filter(ok),
    suggestionRules: d.suggestionRules.filter(ok),
  };
  for (;;) {
    const src = new Set(cur.sources.map((r) => r.id));
    const mus = new Set(cur.muscles.map((r) => r.id));
    const clm = new Set(cur.claims.map((r) => r.id));
    const cue = new Set(cur.cues.map((r) => r.id));
    const ex = ctx.exerciseIds;
    const dose = new Set(cur.doseGuidelines.map((r) => r.id));
    const method = new Set(cur.measurementMethods.map((r) => r.id));
    const test = new Set(cur.assessmentTests.map((r) => r.id));
    const rule = new Set(cur.progressionRules.map((r) => r.id));
    const cites = (r: { sourceIds: string[] }) => r.sourceIds.every((s) => src.has(s));
    const goal = new Set(cur.goals.map((r) => r.id));
    const subject = (s: string) => mus.has(s) || ex.has(s) || ctx.goalIds.has(s) || goal.has(s);
    const next: KnowledgeData = {
      sources: cur.sources,
      muscles: cur.muscles.filter((m) => m.claims.every((c) => clm.has(c))),
      muscleGroups: cur.muscleGroups.filter((g) => g.muscleIds.every((m) => mus.has(m))),
      exerciseMuscles: cur.exerciseMuscles.filter(
        (r) => ex.has(r.exerciseId) && mus.has(r.muscleId) && src.has(r.sourceId),
      ),
      cues: cur.cues.filter((r) => ex.has(r.exerciseId) && src.has(r.sourceId)),
      faults: cur.faults.filter(
        (r) => ex.has(r.exerciseId) && src.has(r.sourceId) && cue.has(r.cueId),
      ),
      claims: cur.claims.filter((r) => src.has(r.sourceId) && r.subjects.every(subject)),
      videoSegments: cur.videoSegments.filter(
        (r) => src.has(r.sourceId) && r.subjects.every(subject),
      ),
      notes: cur.notes.filter(cites),
      goals: cur.goals.filter(cites),
      doseGuidelines: cur.doseGuidelines.filter((r) => cites(r) && (!r.progressionRuleId || rule.has(r.progressionRuleId))),
      progressionRules: cur.progressionRules.filter(cites),
      sessionRules: cur.sessionRules.filter(cites),
      loadLimits: cur.loadLimits.filter(cites),
      nutritionRules: cur.nutritionRules.filter(cites),
      rehabStages: cur.rehabStages.filter((r) => cites(r) && r.include.every((i) => i.doseGuidelineIds.every((x) => dose.has(x)))),
      painModels: cur.painModels.filter(cites),
      screeningItems: cur.screeningItems.filter(cites),
      negationLists: cur.negationLists,
      assessmentTests: cur.assessmentTests.filter((r) => cites(r) && r.methods.every((m) => method.has(m.methodId))),
      measurementMethods: cur.measurementMethods.filter(cites),
      referenceValues: cur.referenceValues.filter((r) => cites(r) && test.has(r.scope.testId ?? "")),
      findingRules: cur.findingRules.filter((r) => cites(r) && test.has(r.scope.testId ?? "")),
      retestRules: cur.retestRules.filter((r) => cites(r) && r.testIds.every((t) => test.has(t))),
      repDetections: cur.repDetections.filter(cites),
      suggestionRules: cur.suggestionRules.filter(cites),
    };
    if (count(next) === count(cur)) return next;
    cur = next;
  }
}
