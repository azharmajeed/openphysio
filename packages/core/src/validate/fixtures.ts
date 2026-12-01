// Test fixtures for validate(): a small catalogue, a small record set, a base context. Not shipped logic.
import type { PlanProposal, ProposalItem, ProposalSession } from "../proposal/index.ts";
import type { DoseRecord, ExerciseFacts, LoadLimitRecord, RehabStageRecord, SessionRuleRecord, ValidationContext } from "./types.ts";

/** Records a test may edit. */
export interface Fixture {
  doseGuidelines: DoseRecord[];
  loadLimits: LoadLimitRecord[];
  sessionRules: SessionRuleRecord[];
  rehabStages: RehabStageRecord[];
  otherRecordIds: string[];
}

type Rx = { sets: [number, number]; amount: [number, number] };
/** Default dose a test item starts from (not an ExerciseFacts field: doses come from records). */
const RX: Record<string, Rx> = {};
const ex = ({ rx = { sets: [2, 3], amount: [8, 12] }, ...e }: Partial<ExerciseFacts> & { id: string; rx?: Rx }): ExerciseFacts => (RX[e.id] = rx, {
  sessionTypes: ["gym"],
  equipment: ["bodyweight"],
  loads: [],
  avoidIf: [],
  pattern: "squat",
  loadType: "dynamic",
  impact: "low",
  muscleGroupIds: [],
  unit: "reps",
  countsTowardLoad: true,
  ...e,
});

export const exercises: ExerciseFacts[] = [
  ex({ id: "goblet", loads: ["knee", "hip"], muscleGroupIds: ["quads"], regressionId: "boxsquat" }),
  ex({ id: "boxsquat", loads: ["hip"], muscleGroupIds: ["quads"] }),
  ex({ id: "deadlift", pattern: "hinge", loads: ["lower_back"], avoidIf: ["lower_back"], muscleGroupIds: ["hamstrings"] }),
  ex({
    id: "jump",
    sessionTypes: ["gym", "plyo"],
    pattern: "jump",
    loadType: "plyometric",
    impact: "high",
    loads: ["ankle", "knee"],
    avoidIf: ["ankle"],
    muscleGroupIds: ["calves"],
    footContactsPerRep: 2,
    regressionId: "calfraise",
  }),
  ex({ id: "calfraise", pattern: "isolation", loads: ["ankle"], muscleGroupIds: ["calves"], regressionId: "isocalf" }),
  ex({
    id: "isocalf",
    pattern: "isolation",
    loadType: "isometric",
    loads: ["ankle"],
    muscleGroupIds: ["calves"],
    unit: "seconds",
    rx: { sets: [2, 3], amount: [20, 30] },
  }),
  ex({
    id: "run",
    sessionTypes: ["run"],
    pattern: "gait",
    loadType: "cardio",
    impact: "moderate",
    loads: ["ankle", "knee"],
    muscleGroupIds: ["calves"],
    unit: "meters",
    rx: { sets: [1, 1], amount: [2000, 5000] },
  }),
  ex({ id: "warm", sessionTypes: ["gym", "home"], pattern: "mobility", loadType: "stretch", unit: "seconds", rx: { sets: [1, 1], amount: [30, 30] }, countsTowardLoad: false }),
  ex({ id: "row", pattern: "pull", equipment: ["dumbbell"], muscleGroupIds: ["back"] }),
  ex({ id: "laps", sessionTypes: ["swim"], pattern: "cardio", loadType: "cardio", equipment: ["pool"], unit: "meters", rx: { sets: [1, 1], amount: [400, 800] } }),
  ex({ id: "bear", sessionTypes: ["gym"], pattern: "core", loads: [], muscleGroupIds: ["core"], loadType: "dynamic" }),
];


export const records = (): Fixture =>
  structuredClone({
    doseGuidelines: [
      { id: "dose-quads", scope: { muscleGroupId: "quads", modality: "strength" }, sets: { min: 2, max: 4 }, work: { reps: { min: 6, max: 12 } }, restBetweenSets: { min: 60, max: 120, unit: "seconds" } },
      { id: "dose-strength", scope: { modality: "strength" }, sets: { min: 1, max: 5 }, work: { reps: { min: 5, max: 15 } }, restBetweenSets: { min: 30, max: 180, unit: "seconds" } },
      { id: "dose-plyo", scope: { modality: "plyometric" }, sets: { min: 2, max: 3 }, work: { reps: { min: 5, max: 10 } } },
      { id: "dose-warm", scope: { modality: "mobility", quality: "mobility" }, sets: { min: 1, max: 2 }, work: { time: { min: 30, max: 60, unit: "seconds" } } },
      { id: "dose-run", scope: { modality: "run" }, sets: { min: 1, max: 1 }, work: { distance: { min: 1000, max: 30000, unit: "meters" } } },
      { id: "dose-iso-calf", scope: { muscleGroupId: "calves", modality: "isometric" }, sets: { min: 3, max: 5 }, work: { time: { min: 30, max: 45, unit: "seconds" } }, restBetweenSets: { min: 30, max: 60, unit: "seconds" } },
    ],
    loadLimits: [
      { id: "ll-run", scope: {}, metric: "run-distance", weeklyMax: { min: 0, max: 20, unit: "kilometers" }, starter: { min: 6, max: 6, unit: "kilometers" }, spike: { maxRatio: 1.1, windowDays: 30 } },
      { id: "ll-contacts", scope: {}, metric: "foot-contacts", weeklyMax: { min: 0, max: 200, unit: "contacts" }, starter: { min: 80, max: 80, unit: "contacts" }, spike: { maxRatio: 1.1, windowDays: 30 } },
      { id: "ll-sets", scope: {}, metric: "hard-sets", weeklyMax: { min: 0, max: 14, unit: "sets" }, starter: { min: 6, max: 6, unit: "sets" }, spike: { maxRatio: 1.1, windowDays: 30 } },
      { id: "ll-hard", scope: {}, metric: "hard-sessions", weeklyMax: { min: 0, max: 5, unit: "sessions" } },
      { id: "ll-hard-injured", scope: { injured: true }, metric: "hard-sessions", weeklyMax: { min: 0, max: 3, unit: "sessions" } },
      { id: "ll-rest", scope: {}, metric: "rest-days", weeklyMin: { min: 1, max: 1, unit: "days" } },
    ],
    sessionRules: [
      { id: "sr-general", scope: {}, order: ["rehab", "power", "strength", "accessory", "conditioning", "mobility"], restBetweenHardSessions: { min: 24, max: 24, unit: "hours" }, maxSessionsPerDay: 2, maxHardSessionsPerDay: 1 },
      { id: "sr-gym", scope: { sessionType: "gym" }, warmup: { exerciseIds: ["warm"] }, order: ["rehab", "power", "strength", "accessory", "conditioning", "mobility"], restBetweenHardSessions: { min: 24, max: 24, unit: "hours" }, maxSessionsPerDay: 2, maxHardSessionsPerDay: 1 },
    ],
    rehabStages: [
      {
        id: "stage-ankle-1",
        scope: { bodyArea: "ankle" },
        include: [{ loadType: "isometric", muscleGroupId: "calves", doseGuidelineIds: ["dose-iso-calf"], protected: true }],
        exclude: { loadTypes: ["plyometric"], impacts: [], patterns: [] },
      },
    ],
    otherRecordIds: ["claim-1"],
  });

export const MONDAY = "2026-03-02";
export const day = (n: number) => new Date(Date.parse(MONDAY) + n * 86_400_000).toISOString().split("T")[0]!;

export const context = (over: Partial<ValidationContext> = {}): ValidationContext => ({
  now: Date.parse(MONDAY),
  weekAnchor: MONDAY,
  profile: { experience: "beginner", availableWeekdays: [0, 1, 2, 3, 4, 5, 6], poolWeekdays: [2, 6], sessionMinutes: 90, equipment: [] },
  injuries: [],
  openRedFlagIds: [],
  exercises,
  findingIds: ["finding-1"],
  history: { runs: [], contacts: [], hardSets: {} },
  plan: [],
  timing: { secondsPerRep: 4, minutesPerKm: 6 },
  ...over,
});

export const ankle = { id: "inj-1", status: "active", bodyArea: "ankle", avoidAreas: [], stageId: "stage-ankle-1" };

export const item = (exerciseId: string, over: Partial<ProposalItem> = {}): ProposalItem => {
  const e = exercises.find((x) => x.id === exerciseId)!;
  return {
    exerciseId,
    sets: RX[e.id]!.sets[0],
    amount: RX[e.id]!.amount[0],
    unit: e.unit,
    restSec: 60,
    notes: null,
    reason: { text: "test", recordIds: [], findingIds: [] },
    ...over,
  };
};

export const session = (date: string, items: ProposalItem[], type: ProposalSession["type"] = "gym"): ProposalSession => ({
  sessionId: null,
  date,
  type,
  title: `${type} ${date}`,
  items,
  reason: { text: "test", recordIds: [], findingIds: [] },
});

export const proposal = (sessions: ProposalSession[], scope: PlanProposal["scope"] = "week"): PlanProposal => ({
  scope,
  changes: sessions.map((after) => ({ before: null, after })),
  recordIds: [],
  findingIds: [],
  recordVersion: "test",
  source: "auto",
  model: null,
});

/** A gym session that passes every check on its own: warm-up first, then a quads lift. */
export const gym = (date: string, lift = item("goblet")) => session(date, [item("warm"), lift]);
