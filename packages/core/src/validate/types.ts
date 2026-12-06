import type { MorningContext } from "../checks/index.ts";
import type { ProposalSession } from "../proposal/index.ts";

// Knowledge records are typed structurally here. @openphysio/knowledge depends on core, so core must not import it
// (even `import type` would add a package cycle). The knowledge types are assignable to these; a type test in
// packages/knowledge keeps that true. Callers (app, server) read the records and pass them in.
export type RangeLike = { min: number; max: number };
export type AmountLike = RangeLike & { unit: string };
export type ScopeLike = Record<string, string | boolean | undefined>;

export interface DoseRecord {
  id: string;
  scope: ScopeLike;
  sets: RangeLike;
  work: { reps?: RangeLike; time?: AmountLike; contacts?: RangeLike; distance?: AmountLike };
  restBetweenSets?: AmountLike;
  /** Sessions a week, per muscle group where the scope names one. */
  sessionsPerWeek?: RangeLike;
  intensity?: { kind: string; range?: RangeLike; level?: string };
}
export interface LoadLimitRecord {
  id: string;
  scope: ScopeLike;
  metric: "run-distance" | "foot-contacts" | "hard-sets" | "hard-sessions" | "rest-days";
  weeklyMax?: AmountLike;
  /** A weekly floor, for example the rest days a week must keep. */
  weeklyMin?: AmountLike;
  starter?: AmountLike;
  /** Hard-sets only: a logged set at or above this RPE (or with none) counts as a hard set. */
  hardSetMinRpe?: number;
  spike?: { maxRatio: number; windowDays: number };
  deload?: { blockWeeks: number; week: number; factor: number };
  /** Run distance only: turns planned run minutes into distance. */
  assumedPace?: { minutesPerKilometer: number };
}
export interface SessionRuleRecord {
  id: string;
  scope: ScopeLike;
  warmup?: { minutes?: RangeLike; exerciseIds: string[] };
  /** Earlier first. */
  order: string[];
  restBetweenHardSessions: AmountLike;
  maxSessionsPerDay: number;
  maxHardSessionsPerDay: number;
  /** Most exercises in a session, warm-up excluded. */
  maxExercisesPerSession?: number;
  /** Seconds one repetition takes. */
  secondsPerRep?: number;
  /** Order stages (stageOf) the composer never puts in one session. */
  keepApart?: readonly (readonly string[])[];
}
export interface RehabStageRecord {
  id: string;
  scope: ScopeLike;
  include: {
    quality?: string;
    pattern?: string;
    loadType?: string;
    muscleGroupId?: string;
    doseGuidelineIds: string[];
    protected: boolean;
  }[];
  /** equipment: an exercise whose every equipment option is listed is left out (externally loaded work). */
  exclude: { loadTypes: string[]; impacts: string[]; patterns: string[]; equipment?: string[] };
}

export interface ValidatorRecords {
  doseGuidelines: readonly DoseRecord[];
  loadLimits: readonly LoadLimitRecord[];
  sessionRules: readonly SessionRuleRecord[];
  rehabStages: readonly RehabStageRecord[];
  /** Ids of other records proposals may cite (goals, claims, notes...). They are checked for existence only. */
  otherRecordIds?: readonly string[];
}

/** Catalogue facts about an exercise plus its muscle groups (the caller maps muscles to groups). */
export interface ExerciseFacts {
  id: string;
  sessionTypes: readonly string[];
  equipment: readonly string[];
  loads: readonly string[];
  avoidIf: readonly string[];
  pattern: string;
  loadType: string;
  impact: string;
  muscleGroupIds: readonly string[];
  /** Training qualities the exercise serves (strength, aerobic...), read by the composer. */
  qualities?: readonly string[];
  /** Difficulty 1 to 3, read by the composer to choose among equals. */
  level?: number;
  unit: "reps" | "seconds" | "meters" | "minutes";
  footContactsPerRep?: number;
  regressionId?: string;
  /** False for warm-up and mobility-only work. */
  countsTowardLoad: boolean;
}

export type Hist = { at: number; value: number }[];

export interface ValidationContext {
  now: number;
  /** YYYY-MM-DD, first day of week 1 of the plan block. */
  weekAnchor: string;
  profile: {
    experience: string | null;
    /** Date.getDay numbers. */
    availableWeekdays: readonly number[];
    poolWeekdays: readonly number[];
    sessionMinutes: number;
    equipment: readonly string[];
  };
  injuries: readonly {
    id: string;
    status: string;
    deletedAt?: number | null;
    bodyArea: string;
    avoidAreas: readonly string[];
    stageId: string | null;
  }[];
  /**
   * Next-morning answers (checks/applyMorningCheck) that still bind the plan: a worse answer holds progress on the
   * injured area, a flare also cuts its load and keeps only protected stage work (PainModel record).
   */
  morning?: readonly MorningContext[];
  /** Screening item ids of open red flags. */
  openRedFlagIds: readonly string[];
  exercises: readonly ExerciseFacts[];
  findingIds: readonly string[];
  /** Past load, as the spike guard reads it. Hard sets are keyed by muscle-group id. */
  history: { runs: Hist; contacts: Hist; hardSets: Record<string, Hist> };
  /** The current plan; sessions a proposal replaces (by sessionId) are ignored. */
  plan: readonly ProposalSession[];
  /** User or profile pace used to estimate length and run distance. */
  timing: { secondsPerRep: number; minutesPerKm: number };
}

export const VALIDATOR_MODES = ["auto", "chat", "review", "manual", "routine"] as const;
export type ValidatorMode = (typeof VALIDATOR_MODES)[number];
