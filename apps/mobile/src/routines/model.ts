import { getExercise, type Exercise } from "@openphysio/catalog";
import type { PlanItem, ProposalItem, WorkoutType } from "@openphysio/core";
import { doseOf, restFor } from "../lib/log";

/** One row of a routine, as stored in routine.items (JSON). */
export type RoutineItem = { exerciseId: string; sets: number; amount: number; unit: Exercise["unit"]; restSec: number };

const FALLBACK_AMOUNT = { reps: 10, seconds: 30, minutes: 5, meters: 100 } as const;

/** A new row: the dose record's low end (what usually works) when there is one, else a plain default. */
export function defaultItem(exerciseId: string): RoutineItem | undefined {
  const e = getExercise(exerciseId);
  if (!e) return undefined;
  const d = doseOf(e);
  return { exerciseId, sets: d?.sets.min ?? 3, amount: d?.amount.min ?? FALLBACK_AMOUNT[e.unit], unit: e.unit, restSec: restFor(e) };
}

/** Rows for the given exercise ids, skipping ids that are not in the catalogue. */
export const itemsFor = (ids: readonly string[]) => ids.flatMap((id) => defaultItem(id) ?? []);

/** Move row `i` by `by` places (clamped); returns a new list. */
export function move<T>(list: readonly T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** What the session player plays: the routine rows as plan items. */
export function toPlanItems(items: readonly RoutineItem[]): PlanItem[] {
  return items.flatMap((r) => {
    const e = getExercise(r.exerciseId);
    return e ? [{ exerciseId: r.exerciseId, block: "routine", sets: r.sets, amount: r.amount, unit: r.unit, restSec: r.restSec, notes: "", muscles: e.primaryMuscles }] : [];
  });
}

/** The workout type a routine logs as: all mobility is mobility; kit beyond body weight and bands is gym; the rest is home. */
export function typeOf(items: readonly RoutineItem[]): WorkoutType {
  const es = items.flatMap((r) => getExercise(r.exerciseId) ?? []);
  if (es.length && es.every((e) => e.sessionTypes.every((t) => t === "mobility" || t === "warmup"))) return "mobility";
  return es.some((e) => !e.equipment.some((q) => q === "bodyweight" || q === "band")) ? "gym" : "home";
}

/** The same rows as validator input (routine mode). */
export const toProposalItems = (items: readonly RoutineItem[]): ProposalItem[] =>
  items.map((r) => ({ exerciseId: r.exerciseId, sets: r.sets, amount: r.amount, unit: r.unit, restSec: r.restSec, notes: null, reason: { text: "routine", recordIds: [], findingIds: [] } }));

/** The planned_session fields for running a routine today: the session player runs and logs it like any plan session. */
export const sessionFields = (r: { id: string; name: string; items: readonly RoutineItem[] }, date: string) => ({
  date,
  type: typeOf(r.items),
  title: r.name,
  warmup: [] as PlanItem[],
  items: toPlanItems(r.items),
  status: "planned" as const,
  source: "routine" as const,
  reasons: [] as never[],
  routineId: r.id,
  outlineId: null,
});
