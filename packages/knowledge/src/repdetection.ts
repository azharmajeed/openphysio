import type { MovementPattern } from "@openphysio/core";
import type { RepDetection } from "./types.ts";

/**
 * The record that says how to count reps for an exercise: a record naming the exercise id wins, else the record for
 * its movement pattern unless it excludes that exercise. Undefined means no record, so the app logs reps by hand.
 * Pass `published().repDetections` in the app; adding a record needs no code change.
 */
export function repDetectionFor(records: readonly RepDetection[], exercise: { id: string; pattern?: MovementPattern }): RepDetection | undefined {
  return (
    records.find((r) => r.target.exerciseIds?.includes(exercise.id)) ??
    records.find((r) => !!exercise.pattern && r.target.pattern === exercise.pattern && !r.target.excludeExerciseIds?.includes(exercise.id))
  );
}
