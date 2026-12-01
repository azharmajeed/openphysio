import type { PlanHistory, PlannedSessionRow } from "../plan/types.ts";
import { sessionOfRow } from "../plan/convert.ts";
import { DAYS_PER_WEEK } from "../units.ts";
import { timingFromRecords } from "../validate/shared.ts";
import type { ExerciseFacts, ValidationContext, ValidatorRecords } from "../validate/types.ts";

/** The rows the planner and the validator read, as the phone and the server hold them. */
export interface PlanningRows {
  profile?: { experience: string | null; trainingDays: readonly number[]; poolDays: readonly number[]; sessionMinutes: number | null; equipment: readonly string[] };
  injuries: ValidationContext["injuries"];
  /** Stored sessions; deleted ones are ignored. */
  planned: readonly (Pick<PlannedSessionRow, "id" | "date" | "type" | "title" | "warmup" | "items"> & { deletedAt?: number | null })[];
  history: PlanHistory;
  exercises: readonly ExerciseFacts[];
}

/**
 * The validation context for rows from the database. With no profile row, any day and any session length are open.
 * Timing (seconds per rep, pace) comes from the records; without them the length estimate has no basis, so this throws.
 */
export function planningContext(rows: PlanningRows, records: Pick<ValidatorRecords, "loadLimits" | "sessionRules">, now: number, weekAnchor: string): ValidationContext {
  const timing = timingFromRecords(records);
  if (!timing) throw new Error("Knowledge missing: seconds per rep (session rule) and assumed run pace (load limit)");
  const p = rows.profile;
  const hist = <T,>(xs: readonly T[], at: (x: T) => number, value: (x: T) => number) => xs.map((x) => ({ at: at(x), value: value(x) }));
  return {
    now,
    weekAnchor,
    profile: {
      experience: p?.experience ?? null,
      availableWeekdays: p?.trainingDays.length ? p.trainingDays : Array.from({ length: DAYS_PER_WEEK }, (_, i) => i),
      poolWeekdays: p?.poolDays ?? [],
      sessionMinutes: p?.sessionMinutes ?? Infinity,
      equipment: [...(p?.equipment ?? []), ...(p?.poolDays.length ? ["pool"] : [])],
    },
    injuries: rows.injuries,
    openRedFlagIds: [],
    exercises: rows.exercises,
    findingIds: [],
    history: {
      runs: hist(rows.history.runs, (r) => r.at, (r) => r.distanceM),
      contacts: hist(rows.history.plyoContacts, (r) => r.at, (r) => r.contacts),
      hardSets: Object.fromEntries(Object.entries(rows.history.hardSetsByMuscle).map(([m, xs]) => [m, hist(xs, (r) => r.at, (r) => r.sets)])),
    },
    plan: rows.planned.filter((r) => r.deletedAt == null).map(sessionOfRow),
    timing,
  };
}
