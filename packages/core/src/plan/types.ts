import type { BodyArea, Impact, LoadType, MovementPattern, NewPlannedSession } from "../types/index.ts";

/** Structural subset of the catalogue Exercise (core must not import @openphysio/catalog). Adaptation reads it. */
export interface PlanExercise {
  id: string;
  sessionTypes: readonly string[];
  /** Any-of; "bodyweight" is always available; "pool" needs pool access. */
  equipment: readonly string[];
  pattern: MovementPattern;
  loadType: LoadType;
  impact: Impact;
  avoidIf: readonly BodyArea[];
  primaryMuscles: readonly string[];
  unit: "reps" | "seconds" | "meters" | "minutes";
  footContactsPerRep?: number;
  /** Easier variant. */
  regressionId?: string;
}

export type PlanBlock = string;

/** One prescribed exercise. Stored as JSON in planned_session.items / .warmup. */
export type PlanItem = {
  exerciseId: string;
  block: PlanBlock;
  sets: number;
  /** Per set, in `unit`. Runs: total minutes (sets = 1). */
  amount: number;
  unit: PlanExercise["unit"];
  restSec: number;
  notes: string;
  muscles: string[];
  /** Plyo: sets x reps x contacts per rep. */
  footContacts?: number;
  /** Runs: estimated distance at the load limit's assumed pace. */
  distanceM?: number;
  /** Effort guide from the dose record, as words. */
  intensity?: string;
};

export type PlannedSessionRow = Omit<NewPlannedSession, "warmup" | "items"> & {
  id: string;
  updatedAt: number;
  deletedAt: number | null;
  warmup: PlanItem[];
  items: PlanItem[];
};

/** Built by the app from workouts / set_logs. `at` in ms. A hardSets entry is one session's sets for one muscle. */
export interface PlanHistory {
  runs: { at: number; distanceM: number }[];
  plyoContacts: { at: number; contacts: number }[];
  hardSetsByMuscle: Record<string, { at: number; sets: number }[]>;
}
