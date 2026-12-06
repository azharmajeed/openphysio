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
      (stage.exclude.loadTypes.includes(ex.loadType) ||
        stage.exclude.impacts.includes(ex.impact) ||
        stage.exclude.patterns.includes(ex.pattern) ||
        (!!stage.exclude.equipment?.length && ex.equipment.every((q) => stage.exclude.equipment!.includes(q))));
    // The stage's own include list names the work it asks for around the injured area; the catalogue's blanket avoid flag on that area does not rule it out (C26).
    const named = !byStage && !!stage?.include.some((i) => includeMatches(i, ex));
    if (byStage || ex.avoidIf.some((a) => inj.avoidAreas.includes(a) && !(named && a === inj.bodyArea))) return stage?.id ?? `injury:${inj.id}`;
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
  /** Sets and rest come from the first record, the amount from the first record in the exercise's unit. */
  sets: RangeLike;
  amount: RangeLike;
  restSec?: RangeLike;
  /** Sessions a week the first record asks for. */
  perWeek?: RangeLike;
  /** The first record's effort guide, as text for the item's note. */
  intensity?: string;
  /** Records the numbers came from, the sets' record first. */
  ids: string[];
  /** The record that gives the amount. */
  record: DoseRecord;
}

const effort = (i: DoseRecord["intensity"]): string | undefined =>
  !i ? undefined
  : i.kind === "rpe" && i.range ? `Effort ${i.range.min} to ${i.range.max} out of 10`
  : i.kind === "percent-1rm" && i.range ? `${i.range.min} to ${i.range.max} percent of your one-rep max`
  : i.kind === "talk-test" && i.level ? `Talk test: ${i.level}`
  : undefined;

/**
 * A dose for an exercise from records. `preferred` doses (a protected stage dose first: the validator clamps to it)
 * come before the records matching `queries`. The combination rule, defined here once: sets and rest come from the
 * first record (the most specific match; the stage dose when there is one), and the amount (reps, hold time,
 * distance or minutes) from the first record with work in the exercise's own unit (a dose in foot contacts gives
 * reps through the exercise's contacts per rep). So an isometric hold takes its sets from the quality and muscle
 * group dose (a rep-based record when that is the best match) and its hold time from the first time-based record.
 * Both records are returned and cited, and the validator checks the item against this same result. Queries read `modality` from the exercise unless they name one (undefined excludes modality-scoped
 * records). Undefined when no record gives a usable amount. Build queries with `doseQueries`; `selectDose` does both.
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
  const timed = ordered.find((r) => amountOf(r));
  const amount = timed && amountOf(timed);
  const sets = ordered[0];
  if (!sets || !timed || !amount) return undefined;
  const restOf = sets.restBetweenSets ?? timed.restBetweenSets;
  return {
    sets: sets.sets,
    amount,
    restSec: restOf && secondsRange(restOf),
    perWeek: sets.sessionsPerWeek,
    intensity: effort(sets.intensity),
    ids: [...new Set([sets.id, timed.id])],
    record: timed,
  };
}

export interface DoseOptions {
  /** Qualities the dose serves (strength, aerobic...); none means records without a quality. */
  quality?: string | readonly string[];
  /** The muscle group being trained; none means any of the exercise's groups, then none. */
  groupId?: string;
  /** What is true of the person: `injured`, `experience` (normalised), `ageBand`. */
  base?: ScopeLike;
  /** Extra scope keys, such as the warm-up record's session type. */
  scope?: ScopeLike;
  /** Doses that come first, a protected stage dose first. */
  preferred?: readonly (DoseRecord | undefined)[];
}

/** The queries for an exercise's dose, most specific first. The one place dose queries are built. */
export function doseQueries(ex: ExerciseFacts, o: DoseOptions = {}): ScopeLike[] {
  const qualities = o.quality === undefined ? [undefined] : typeof o.quality === "string" ? [o.quality] : o.quality;
  const groups = o.groupId ? [o.groupId] : [undefined, ...ex.muscleGroupIds];
  // a machine or pool session has no modality of its own: only the session type scopes it
  const machine: ScopeLike = ex.loadType === "cardio" && !ex.sessionTypes.includes("run") && !ex.sessionTypes.includes("swim") ? { modality: undefined, sessionType: ex.sessionTypes[0] } : {};
  return qualities
    .flatMap((quality) => groups.map((g) => ({ ...o.base, ...machine, ...o.scope, ...(quality ? { quality } : {}), ...(g ? { muscleGroupId: g } : {}) })))
    .sort((a, b) => Object.keys(b).length - Object.keys(a).length);
}

/** The dose for an exercise, from records: the one selection the composer, validator, chat tools and AI retrieval share. */
export const selectDose = (ex: ExerciseFacts, records: Pick<ValidatorRecords, "doseGuidelines">, o: DoseOptions = {}) =>
  resolveDose(ex, records, doseQueries(ex, o), o.preferred);
