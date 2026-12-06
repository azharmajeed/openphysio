// A fixed, minimal data set for tests of validate() and publish(), so the tests don't depend on
// the real content K tasks add. One source cited by one claim, muscle, link, cue and fault.
import type { KnowledgeData } from "./types.ts";

const draft = { state: "draft" as const };
const cited = (id: string) => ({ id, sourceIds: ["src-test"], grade: "C" as const, review: draft });

export const fixture = (): KnowledgeData =>
  structuredClone({
    sources: [
      {
        id: "src-test",
        type: "textbook",
        citation: "Test source.",
        url: "https://example.org/test",
        year: 2024,
        licence: "CC BY 4.0",
        review: draft,
      },
    ],
    muscles: [
      {
        id: "gluteus-maximus",
        name: "Gluteus maximus",
        aliases: [],
        region: "hip-trunk",
        bodyMapArea: "gluteal",
        actions: ["hip extension"],
        dailyLifeRole: "Drives you up from a chair.",
        claims: ["claim-test"],
        review: draft,
      },
    ],
    muscleGroups: [{ id: "glutes", name: "Glutes", muscleIds: ["gluteus-maximus"], bodyMapAreas: ["gluteal"], review: draft }],
    exerciseMuscles: [{ exerciseId: "glute_bridge", muscleId: "gluteus-maximus", role: "primary", sourceId: "src-test", review: draft }],
    cues: [
      {
        id: "cue-test",
        exerciseId: "glute_bridge",
        text: "Ribs down, squeeze your glutes at the top",
        phase: "top",
        sourceId: "src-test",
        review: draft,
      },
    ],
    faults: [
      {
        id: "fault-test",
        exerciseId: "glute_bridge",
        description: "Lower back arches at the top.",
        whyItMatters: "The work moves to the lower back.",
        cueId: "cue-test",
        severity: "low",
        sourceId: "src-test",
        review: draft,
      },
    ],
    claims: [
      {
        id: "claim-test",
        text: "The gluteus maximus extends the hip.",
        sourceId: "src-test",
        grade: "C",
        subjects: ["gluteus-maximus"],
        review: draft,
      },
    ],
    videoSegments: [],
    // Schema v2 fixtures: one clearly labelled record per type (ids start with fx-). Not real content.
    notes: [{ id: "fx-note", topic: "Fixture note", sourceIds: ["src-test"], grade: "C", body: "A note used only by tests.", review: draft }],
    goals: [{ ...cited("fx-goal"), label: "Fixture goal", description: "A goal used only by tests.", needs: [{ quality: "strength", weight: 0.7, muscleGroupId: "glutes" }], progressMeasures: [{ kind: "test", testId: "fx-test" }], modalities: ["strength"], nutrition: { energyBalance: { min: 5, max: 10 } } }],
    doseGuidelines: [
      { ...cited("fx-dose"), scope: { goalId: "fx-goal", quality: "strength", muscleGroupId: "glutes" }, sets: { min: 2, max: 4 }, work: { reps: { min: 5, max: 8 } }, intensity: { kind: "rpe", range: { min: 7, max: 9 } }, sessionsPerWeek: { min: 2, max: 3 }, restBetweenSets: { min: 120, max: 180, unit: "seconds" }, tempo: { downSeconds: 3, upSeconds: 1 }, progressionRuleId: "fx-prog" },
      { ...cited("fx-dose-general"), scope: {}, sets: { min: 2, max: 3 }, work: { reps: { min: 8, max: 12 } }, intensity: { kind: "rpe", range: { min: 6, max: 8 } }, sessionsPerWeek: { min: 2, max: 3 } },
    ],
    progressionRules: [{ ...cited("fx-prog"), scope: {}, progress: { rpeMax: 7, completionMin: 0.9, minSessions: 2, minSets: 2 }, regress: { rpeMin: 9 }, readinessWindow: { sleepDays: 3, hrRollingDays: 7, hrSustainDays: 2, hrBaselineMinDays: 5, lookbackDays: 28 }, weeklyReview: { offerDaysLeft: 2 }, steps: { addSets: 1 }, readiness: [{ metric: "sleep-hours", direction: "below", threshold: 6, action: "hold" }] }],
    sessionRules: [{ ...cited("fx-session"), kind: "session", scope: { sessionType: "lower_strength" }, warmup: { minutes: { min: 5, max: 10 }, exerciseIds: ["glute_bridge"] }, order: ["rehab", "strength", "accessory"], restBetweenHardSessions: { min: 48, max: 48, unit: "hours" }, maxSessionsPerDay: 2, maxHardSessionsPerDay: 1, maxExercisesPerSession: 6, secondsPerRep: 4 },
      { ...cited("fx-priority"), kind: "priority", scope: {}, rankWeights: [1, 0.6], beyondWeight: 0.3 },
      { ...cited("fx-period"), kind: "periodisation", scope: {}, blockWeeks: 2, phases: [{ name: "Build", week: 1, focus: "build", doseFraction: 0.5 }, { name: "Lighter", week: 2, focus: "deload", doseFraction: 0.8 }], retestWeek: 2 },
      { ...cited("fx-light"), kind: "light-session", scope: {}, doseFraction: 0.3 }],
    loadLimits: [{ ...cited("fx-load"), scope: { injured: true }, metric: "hard-sets", weeklyMin: { min: 2, max: 2, unit: "sets" }, weeklyMax: { min: 10, max: 10, unit: "sets" }, starter: { min: 6, max: 6, unit: "sets" }, spike: { maxRatio: 1.1, windowDays: 28 }, deload: { blockWeeks: 4, week: 3, factor: 0.65 } },
      { ...cited("fx-pace"), scope: { modality: "run" }, metric: "run-distance", assumedPace: { minutesPerKilometer: 6.5 } }],
    nutritionRules: [{ ...cited("fx-nutrition"), scope: {}, trendAdjustKcal: 150, proteinPerMealGramsPerKg: 0.25, maintainTolerancePercentPerWeek: 0.25 }],
    rehabStages: [{ ...cited("fx-stage"), scope: { bodyArea: "hip" }, order: 1, name: "Settle", aim: "Calm the area and restore easy movement.", include: [{ muscleGroupId: "glutes", loadType: "isometric", doseGuidelineIds: ["fx-dose"], protected: true }], exclude: { loadTypes: ["plyometric"], impacts: ["high"], patterns: [] }, pain: { duringMax: 3, afterMax: 3 }, progressCriteria: [{ kind: "pain", maxPain: 2 }, { kind: "time", minDays: 7 }] }],
    painModels: [{ ...cited("fx-pain"), scope: {}, bands: [{ pain: { min: 0, max: 5 }, advice: "continue" }, { pain: { min: 6, max: 10 }, advice: "stop" }], acceptable: { duringMax: 3, afterMax: 3 }, nextMorning: { askAfterHours: { min: 10, max: 14 }, settledMaxPain: 2, worseRise: 2, flareRise: 3 }, flare: { stepBackSets: 1, protectedOnly: true, retest: true }, seePhysio: [{ pattern: "pain-not-settling", afterDays: 14 }] }],
    screeningItems: [{ ...cited("fx-screen"), kind: "red-flag", question: "Have you had chest pain with exercise?", answerType: "yes-no", stopWhen: { answer: "yes" }, advice: "Stop and see a doctor before training.", phrases: [{ pattern: "chest pain" }] }],
    negationLists: [{ id: "fx-negation", words: ["no", "not"], review: { state: "draft" } }],
    assessmentTests: [{ ...cited("fx-test"), name: "Hip bridge hold", category: "strength-endurance", bodyArea: "hip", sides: "both-sides-compare", steps: ["Lie on your back with your knees bent.", "Lift your hips and hold."], safetyNotes: ["Stop if you feel sharp pain."], kit: ["phone-prop"], methods: [{ methodId: "fx-method-camera", camera: { measures: [{ id: "hip-angle", label: "Hip angle", view: "side-on", angle: ["shoulder", "hip", "knee"], plane: "sagittal", phase: "top", signed: { positiveToward: "forward" } }, { id: "knee-valgus", label: "Knee drifting inward", view: "front-on", angle: ["hip", "knee", "ankle"], plane: "frontal", phase: "top", threshold: { flagWhen: "below", degrees: 165, grade: "C", sourceIds: ["src-test"] } }], minConfidence: 0.6, minHoldSeconds: 2, framingMargin: 0.05 } }, { methodId: "fx-method-timer", holdSeconds: 30 }], contraindications: [{ bodyArea: "hip", stageIds: ["fx-stage"], irritability: ["high"] }], order: { stage: "non-loaded", uninjuredSideFirst: true }, stopAtPain: 4 }],
    measurementMethods: [
      { ...cited("fx-method-camera"), kind: "camera-pose-angle", unit: "degrees", errorBand: 15, weakAt: ["hip"] },
      { ...cited("fx-method-timer"), kind: "timer", unit: "seconds", weakAt: [] },
    ],
    referenceValues: [{ ...cited("fx-ref"), scope: { testId: "fx-test", ageBand: "18-39" }, unit: "degrees", direction: "higher-is-better", limitedBelow: 150, typical: { min: 160, max: 180 }, asymmetryPercent: 10 }, { ...cited("fx-ref-sym"), scope: { testId: "fx-test", ageBand: "40-59" }, unit: "degrees", direction: "higher-is-better", symmetryOnly: true, asymmetryPercent: 10 }],
    findingRules: [{ ...cited("fx-finding"), scope: { testId: "fx-test" }, when: "below-band", label: "Low hip extension range", meaning: "Your hips extend less than most people your age.", implies: [{ quality: "mobility", weight: 0.5, bodyArea: "hip" }], park: ["open-flare"] }, { ...cited("fx-finding-form"), scope: { testId: "fx-test" }, when: "form-flag", measureId: "knee-valgus", label: "Knee drifts inward", meaning: "Your knee moves inward as you move.", implies: [{ quality: "strength", weight: 0.4, muscleGroupId: "glutes" }], park: ["open-flare"] }],
    retestRules: [{ ...cited("fx-retest"), scope: {}, cadenceWeeks: { min: 4, max: 6 }, onFlare: true, onNewInjury: true, testIds: ["fx-test"] }],
    repDetections: [{ ...cited("fx-rep"), label: "Fixture reps", target: { exerciseIds: ["glute_bridge"] }, view: "side-on", phone: { heightCm: { min: 20, max: 40 }, distanceM: { min: 2, max: 3 }, orientation: "landscape", hint: "Phone on the floor, side-on to your hips." }, angle: ["shoulder", "hip", "knee"], plane: "sagittal", thresholds: { top: 165, bottom: 135, hysteresis: 8 }, repSeconds: { min: 1, max: 8 }, minConfidence: 0.6, sides: "bilateral" }],
    suggestionRules: [{ ...cited("fx-suggest"), scope: {}, weight: 0.5, reason: "Pushing outweighs pulling in your week.", rule: { kind: "balance", axis: "push-pull", maxRatio: 1.5, unit: "sets" } }, { ...cited("fx-start"), scope: {}, weight: 0.4, reason: "A quick home routine.", rule: { kind: "starter", exerciseIds: ["bodyweight_squat"], label: "Quick home routine", place: "home", equipment: ["bodyweight"], durationMinutes: 15 } }, { ...cited("fx-limit"), scope: {}, weight: 0, reason: "Only a few show at once.", rule: { kind: "limit", maxShown: 3 } }],
  } as KnowledgeData);
