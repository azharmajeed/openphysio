import type { BodyArea, ExerciseFacts, Impact, LoadType, MovementPattern, PlayRules } from "@openphysio/core";
import data from "./exercises.json" with { type: "json" };
import playData from "./play.json" with { type: "json" };

export * from "./goals.ts";
export { default as exerciseMedia } from "./media.json" with { type: "json" };

export const name = "@openphysio/catalog";

/** Points and streak rules (AP3a). Core computes, this is the data. */
export const playRules = playData as PlayRules;

export const SESSION_TYPES = [
  "warmup",
  "lower_strength",
  "upper_strength",
  "back_core",
  "plyo",
  "mobility",
  "run",
  "swim",
  "conditioning",
] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

/** Per session type data. countsTowardLoad false: sets of these types never count as hard sets in training history. */
export const SESSION_TYPE_META: Record<SessionType, { countsTowardLoad: boolean }> = {
  warmup: { countsTowardLoad: false },
  lower_strength: { countsTowardLoad: true },
  upper_strength: { countsTowardLoad: true },
  back_core: { countsTowardLoad: true },
  plyo: { countsTowardLoad: true },
  mobility: { countsTowardLoad: false },
  run: { countsTowardLoad: true },
  swim: { countsTowardLoad: true },
  conditioning: { countsTowardLoad: true },
};

export type Equipment = "bodyweight" | "band" | "dumbbell" | "gym" | "pool";
export const ROLES = ["easy", "quality", "long", "recovery", "technique", "endurance"] as const;
export type Role = (typeof ROLES)[number];
export type Unit = "reps" | "seconds" | "meters" | "minutes";

export type Exercise = {
  id: string;
  name: string;
  sessionTypes: SessionType[];
  /** Any one of these makes the exercise possible. "bodyweight" is always available. */
  equipment: Equipment[];
  /** Body areas this exercise stresses. */
  loads: BodyArea[];
  /** Movement facts that knowledge records key on (TP-005 4.2). */
  pattern: MovementPattern;
  loadType: LoadType;
  impact: Impact;
  /** If the user has an active injury in any of these areas, exclude the exercise. */
  avoidIf: BodyArea[];
  primaryMuscles: string[];
  /** Difficulty. The composer prefers the level that matches the person's experience. */
  level: 1 | 2 | 3;
  /** Training qualities it serves (knowledge `Quality` ids); the composer matches goal needs to these. */
  qualities: string[];
  /** Template role for run / swim / conditioning entries. */
  role?: Role;
  /** How hard a template should feel. */
  intensity?: string;
  cues: string[];
  unit: Unit;
  /** Default prescription ranges: sets [min,max], amount [min,max] in `unit`. */
  rx: { sets: [number, number]; amount: [number, number] };
  /** Ground contacts per rep (both feet = 2, single leg = 1), for plyo caps. */
  footContactsPerRep?: number;
  /** Easier variant, used as the pain swap. */
  regressionId?: string;
  progressionId?: string;
  demo: { status: "film-it" };
  /** Evidence registry id (docs/research/sources.md) where the entry makes a health claim. */
  sourceId?: string;
  /** Data source of a library addition (wger or Everkinetic), shown with the exercise. */
  credit?: {
    source: string;
    licence: string;
    author: string;
    attribution: string;
    sourcePage: string;
  };
};

/** A library entry: library additions (v0.3) carry no default dose; doses come from knowledge records (D-23). */
export type LibraryExercise = Omit<Exercise, "rx"> & { rx?: Exercise["rx"] };

/** Everything the exercise library shows (J11, AC-19). Run, swim and other templates have a `role`. */
export const libraryExercises = data as LibraryExercise[];
/** What the plan engine and logging use: entries with a default dose. */
export const exercises = libraryExercises.filter((e): e is Exercise => e.rx !== undefined);
const libraryById = new Map(libraryExercises.map((e) => [e.id, e]));
export const getLibraryExercise = (id: string) => libraryById.get(id);

const byId = new Map(exercises.map((e) => [e.id, e]));
export const getExercise = (id: string) => byId.get(id);
export const bySessionType = (t: SessionType) =>
  exercises.filter((e) => e.sessionTypes.includes(t));

/** Exercise lookup for core's buildHistory: muscles, and whether any of its session types counts toward load. */
export const historyLookup = (id: string) => {
  const e = byId.get(id);
  return (
    e && {
      primaryMuscles: e.primaryMuscles,
      countsTowardLoad: e.sessionTypes.some((t) => SESSION_TYPE_META[t].countsTowardLoad),
    }
  );
};

/** What core's validator and composer read about an exercise. Muscle groups are the catalogue's primary muscles. */
export const exerciseFacts = (list: readonly LibraryExercise[] = libraryExercises): ExerciseFacts[] =>
  list.map((e) => ({
    id: e.id,
    sessionTypes: e.sessionTypes,
    equipment: e.equipment,
    loads: e.loads,
    avoidIf: e.avoidIf,
    pattern: e.pattern,
    loadType: e.loadType,
    impact: e.impact,
    muscleGroupIds: e.primaryMuscles.filter((m) => m !== "cardio"),
    qualities: e.qualities,
    level: e.level,
    unit: e.unit,
    footContactsPerRep: e.footContactsPerRep,
    regressionId: e.regressionId,
    countsTowardLoad: e.sessionTypes.some((t) => SESSION_TYPE_META[t].countsTowardLoad),
  }));
