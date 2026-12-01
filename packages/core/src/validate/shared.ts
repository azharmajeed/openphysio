import { METERS_PER_KM, SECONDS_PER_MINUTE } from "../units.ts";
import { metersRange, modalityOf, pick, secondsRange } from "./scope.ts";
import type { DoseRecord, ExerciseFacts, RangeLike, RehabStageRecord, ScopeLike, ValidationContext, ValidatorRecords } from "./types.ts";

// Pure helpers the validator and the composer (packages/core/src/compose) both use, so the two cannot disagree.

type Injured = ValidationContext["injuries"][number];

/** Every record whose scope fits the query, most specific first, ties by id (the order `pick` would take them in). */
export function pickAll<T extends { id: string; scope: ScopeLike }>(list: readonly T[], query: ScopeLike): T[] {
  const out: T[] = [];
  for (let rest = [...list], r = pick(rest, query); r; r = pick(rest, query)) {
    out.push(r);
    rest = rest.filter((x) => x !== r);
  }
  return out;
}

/** The range for an item's amount in its own unit, from a dose guideline's work block. */
export function amountRange(work: DoseRecord["work"] | undefined, unit: string): RangeLike | undefined {
  if (!work) return undefined;
  if (unit === "reps") return work.reps;
  if (unit === "meters") return work.distance && metersRange(work.distance);
  if (unit === "seconds" || unit === "minutes") {
    const t = work.time && secondsRange(work.time);
    return t && (unit === "seconds" ? t : { min: t.min / SECONDS_PER_MINUTE, max: t.max / SECONDS_PER_MINUTE });
  }
}

/** Minutes an item takes: work plus rest between sets. */
export function itemMinutes(
  i: { sets: number; amount: number; unit: string; restSec: number },
  timing: ValidationContext["timing"],
): number {
  const work =
    i.unit === "reps" ? i.amount * timing.secondsPerRep
    : i.unit === "seconds" ? i.amount
    : i.unit === "minutes" ? i.amount * SECONDS_PER_MINUTE
    : (i.amount * timing.minutesPerKm * SECONDS_PER_MINUTE) / METERS_PER_KM;
  return (i.sets * (work + i.restSec)) / SECONDS_PER_MINUTE;
}

/** A stage `include` names pattern, load type or muscle group; the exercise must fit every key it names. */
export function includeMatches(inc: RehabStageRecord["include"][number], ex: ExerciseFacts): boolean {
  return (
    (inc.pattern === undefined || inc.pattern === ex.pattern) &&
    (inc.loadType === undefined || inc.loadType === ex.loadType) &&
    (inc.muscleGroupId === undefined || ex.muscleGroupIds.includes(inc.muscleGroupId)) &&
    (inc.pattern !== undefined || inc.loadType !== undefined || inc.muscleGroupId !== undefined)
  );
}

/** The id of the stage or injury that rules the exercise out for an active injury, if any. */
export function injuryConflict(
  ex: ExerciseFacts,
  injured: readonly Injured[],
  stageOfInjury: (i: Injured) => RehabStageRecord | undefined,
): string | undefined {
  for (const inj of injured) {
    const stage = stageOfInjury(inj);
    const touches = ex.loads.includes(inj.bodyArea) || ex.avoidIf.includes(inj.bodyArea);
    const byStage =
      stage &&
      touches &&
      (stage.exclude.loadTypes.includes(ex.loadType) || stage.exclude.impacts.includes(ex.impact) || stage.exclude.patterns.includes(ex.pattern));
    if (byStage || ex.avoidIf.some((a) => inj.avoidAreas.includes(a))) return stage?.id ?? `injury:${inj.id}`;
  }
}

/** The first protected stage include (of any active injury) that fits the exercise, with its first known dose. */
export function stageDoseOf(
  ex: ExerciseFacts,
  injured: readonly Injured[],
  stageOfInjury: (i: Injured) => RehabStageRecord | undefined,
  doseById: ReadonlyMap<string, DoseRecord>,
): DoseRecord | undefined {
  for (const inj of injured)
    for (const inc of stageOfInjury(inj)?.include ?? [])
      if (inc.protected && includeMatches(inc, ex)) {
        const g = inc.doseGuidelineIds.map((d) => doseById.get(d)).find(Boolean);
        if (g) return g;
      }
}

/** Whether a record's scope fits the exercise: its muscle group is one of the exercise's, its modality is the exercise's. */
export const appliesTo = (scope: ScopeLike, ex: ExerciseFacts): boolean =>
  (scope.muscleGroupId === undefined || ex.muscleGroupIds.includes(String(scope.muscleGroupId))) &&
  (scope.modality === undefined || scope.modality === modalityOf(ex));

/**
 * The pace and rep time the length estimate uses, read from records: seconds per rep from the session rule that
 * applies, minutes per kilometre from the run-distance load limit. Undefined when a record lacks them.
 */
export function timingFromRecords(records: Pick<ValidatorRecords, "loadLimits" | "sessionRules">, scope: ScopeLike = {}): ValidationContext["timing"] | undefined {
  const secondsPerRep = pick(records.sessionRules, scope)?.secondsPerRep;
  const minutesPerKm = pick(records.loadLimits.filter((l) => l.metric === "run-distance"), { ...scope, modality: "run" })?.assumedPace?.minutesPerKilometer;
  return secondsPerRep && minutesPerKm ? { secondsPerRep, minutesPerKm } : undefined;
}

export interface ResolvedDose {
  /** Sets and rest come from the first record (the stage dose when there is one: the validator clamps to it). */
  sets: RangeLike;
  amount: RangeLike;
  restSec?: RangeLike;
  /** Sessions a week the first record asks for. */
  perWeek?: RangeLike;
  /** The first record's effort guide, as text for the item's note. */
  intensity?: string;
  /** Records the numbers came from, first is the one that sets the sets. */
  ids: string[];
}

const effort = (i: DoseRecord["intensity"]): string | undefined =>
  !i ? undefined
  : i.kind === "rpe" && i.range ? `Effort ${i.range.min} to ${i.range.max} out of 10`
  : i.kind === "percent-1rm" && i.range ? `${i.range.min} to ${i.range.max} percent of your one-rep max`
  : i.kind === "talk-test" && i.level ? `Talk test: ${i.level}`
  : undefined;

/**
 * A dose for an exercise from records. `preferred` doses (a protected stage dose first: the validator clamps to it)
 * come before the records matching `queries`. The first record sets sets and rest; the amount comes from the first
 * that has work in the exercise's own unit (a stage dose written in reps cannot time a hold in seconds; a dose in
 * foot contacts gives reps through the exercise's contacts per rep). Queries read `modality` from the exercise
 * unless they name one (undefined excludes modality-scoped records). Undefined when no record gives a usable amount.
 */
export function resolveDose(
  ex: ExerciseFacts,
  records: Pick<ValidatorRecords, "doseGuidelines">,
  queries: readonly ScopeLike[],
  preferred: readonly (DoseRecord | undefined)[] = [],
): ResolvedDose | undefined {
  const seen = new Set<string>();
  const ordered = [
    ...preferred.filter((r): r is DoseRecord => !!r),
    ...queries.flatMap((q) => pickAll(records.doseGuidelines, { modality: modalityOf(ex), ...q })),
  ].filter((r) => !seen.has(r.id) && !!seen.add(r.id));
  const amountOf = (r: DoseRecord): RangeLike | undefined => {
    const direct = amountRange(r.work, ex.unit);
    if (direct || ex.unit !== "reps" || !r.work.contacts || !ex.footContactsPerRep) return direct;
    const range = { min: Math.ceil(r.work.contacts.min / ex.footContactsPerRep), max: Math.floor(r.work.contacts.max / ex.footContactsPerRep) };
    return range.min <= range.max ? range : undefined;
  };
  const first = ordered[0];
  const withAmount = ordered.find((r) => amountOf(r));
  const amount = withAmount && amountOf(withAmount);
  if (!first || !withAmount || !amount) return undefined;
  const restOf = first.restBetweenSets ?? withAmount.restBetweenSets;
  return {
    sets: first.sets,
    amount,
    restSec: restOf && secondsRange(restOf),
    perWeek: first.sessionsPerWeek,
    intensity: effort(first.intensity),
    ids: [...new Set([first.id, withAmount.id])],
  };
}
