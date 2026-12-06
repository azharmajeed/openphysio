import { getExercise, libraryExercises, type Equipment, type Exercise } from "@openphysio/catalog";
import { filterForInjuries } from "@openphysio/core";
import { allRecords, type SuggestionRule } from "@openphysio/knowledge";
import { exercisesFor } from "../library/model";
import type { Injury } from "../profile/db";
import type { RoutineItem } from "./model";

const DAY_MS = 86_400_000;
const UPPER = new Set(["chest", "shoulders", "upper_back", "lats", "biceps", "triceps", "forearms"]);
const LOWER = new Set(["quads", "hamstrings", "glutes", "calves", "abductors", "adductors", "tibialis", "hip_flexors"]);
const FRONT = new Set(["quads", "chest", "abdominals", "hip_flexors", "tibialis", "biceps"]);
const BACK = new Set(["hamstrings", "glutes", "upper_back", "lats", "lower_back", "calves", "triceps"]);
const touches = (set: Set<string>) => (e: Exercise) => e.primaryMuscles.some((m) => set.has(m));
/** Sides of each balance axis. ponytail: left-right has no per-side data in a routine, so that rule is not evaluated. */
const AXES: Record<string, [(e: Exercise) => boolean, (e: Exercise) => boolean] | undefined> = {
  "push-pull": [(e) => e.pattern === "push", (e) => e.pattern === "pull"],
  "upper-lower": [touches(UPPER), touches(LOWER)],
  "front-back": [touches(FRONT), touches(BACK)],
};

export type Suggestion = {
  /** Stable per rule and target, used to remember a dismissal. */
  id: string;
  reason: string;
  grade: string;
  review: string;
  /** What accepting adds to the routine. */
  add: string;
};

export type SuggestCtx = {
  now: number;
  /** Last time each muscle group was logged (ms). Empty when nothing is logged yet. */
  lastTrained: Record<string, number>;
  equipment: readonly Equipment[];
  injuries: readonly Injury[];
  dismissed: ReadonlySet<string>;
};

const rules = allRecords.suggestionRules as SuggestionRule[];
export const maxShown = (rules.find((r) => r.rule.kind === "limit")?.rule as { maxShown: number } | undefined)?.maxShown ?? 3;

/** Starting points that this person's equipment can do in full. */
export function starters(equipment: readonly Equipment[]) {
  const have = new Set<string>(["bodyweight", ...equipment]);
  return rules.flatMap((r) => {
    if (r.rule.kind !== "starter") return [];
    const ok = r.rule.exerciseIds.every((id) => getExercise(id)?.equipment.some((q) => have.has(q)));
    return ok ? [{ id: r.id, label: r.rule.label, minutes: r.rule.durationMinutes, reason: r.reason, exerciseIds: r.rule.exerciseIds }] : [];
  });
}

/**
 * Suggestions for a routine from the K28 records, the routine itself and recent logs: balance, "not trained in N days" and "pairs well with".
 * Each is one exercise to add, with the record's reason. Never an exercise an injury conflicts with. At most the limit record's number.
 */
export function suggest(items: readonly RoutineItem[], c: SuggestCtx): Suggestion[] {
  if (items.length === 0) return [];
  const have = new Set<string>(["bodyweight", ...c.equipment]);
  const inRoutine = new Set(items.map((i) => i.exerciseId));
  const rows = items.flatMap((i) => {
    const e = getExercise(i.exerciseId);
    return e ? [{ e, sets: i.sets }] : [];
  });
  const groups = new Set(rows.flatMap((r) => r.e.primaryMuscles));
  const okPool = filterForInjuries(
    libraryExercises.filter((e) => !inRoutine.has(e.id) && e.equipment.some((q) => have.has(q)) && (e.unit === "reps" || e.unit === "seconds")),
    c.injuries,
  ).allowed;
  const pick = (pool: Exercise[]) => [...pool].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))[0];
  const forGroup = (g: string) =>
    pick(
      exercisesFor(g)
        .filter((x) => x.role === "primary" && okPool.includes(x.exercise))
        .map((x) => x.exercise),
    );
  const out: (Suggestion & { weight: number })[] = [];
  const push = (r: SuggestionRule, target: string, ex: Exercise | undefined) => {
    const id = `${r.id}:${target}`;
    if (ex && !c.dismissed.has(id)) out.push({ id, reason: r.reason, grade: r.grade, review: r.review.state, add: ex.id, weight: r.weight });
  };

  for (const r of rules) {
    const k = r.rule;
    if (k.kind === "balance") {
      const axis = AXES[k.axis];
      if (!axis) continue;
      const [a, b] = axis.map((side) => rows.filter((x) => side(x.e)).reduce((n, x) => n + x.sets, 0)) as [number, number];
      const hi = Math.max(a, b);
      if (hi === 0 || hi / Math.max(Math.min(a, b), 1e-9) <= k.maxRatio) continue;
      push(r, k.axis, pick(okPool.filter(a < b ? axis[0] : axis[1])));
    } else if (k.kind === "gap") {
      const last = c.lastTrained[k.muscleGroupId];
      // no logs at all: nothing to compare against, so no "you have not trained X"
      if (Object.keys(c.lastTrained).length === 0 || groups.has(k.muscleGroupId) || (last !== undefined && c.now - last < k.afterDays * DAY_MS)) continue;
      push(r, k.muscleGroupId, forGroup(k.muscleGroupId));
    } else if (k.kind === "pairs-with") {
      if (groups.has(k.muscleGroupId) && !groups.has(k.withMuscleGroupId)) push(r, k.withMuscleGroupId, forGroup(k.withMuscleGroupId));
    }
  }
  const seen = new Set<string>();
  return out
    .sort((x, y) => y.weight - x.weight || x.id.localeCompare(y.id))
    .filter((s) => !seen.has(s.add) && !!seen.add(s.add))
    .slice(0, maxShown)
    .map((s) => ({ id: s.id, reason: s.reason, grade: s.grade, review: s.review, add: s.add }));
}
