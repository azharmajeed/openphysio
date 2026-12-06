import { libraryExercises, type Equipment, type LibraryExercise } from "@openphysio/catalog";
import { filterForInjuries } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { humanizeId } from "../profile/model";

export type Role = "primary" | "secondary";
export type Filters = { query: string; equipment: Equipment | null; goal: string | null };
export const NO_FILTERS: Filters = { query: "", equipment: null, goal: null };

/** A goal's weight below this does not make an exercise a "goal" exercise (K24 goal records, weights 0 to 1). */
const GOAL_NEED_MIN = 0.25;

export const equipmentList = [...new Set(libraryExercises.flatMap((e) => e.equipment))] as Equipment[];
export const goalList = allRecords.goals.map((g) => ({ id: g.id, label: g.label }));
const goalQualities = new Map(allRecords.goals.map((g) => [g.id, new Set<string>(g.needs.filter((n) => n.weight >= GOAL_NEED_MIN).map((n) => n.quality))]));

export const hasFilter = (f: Filters) => !!(f.equipment || f.goal);

export function matches(e: LibraryExercise, f: Filters) {
  const q = f.query.trim().toLowerCase();
  if (q && !e.name.toLowerCase().includes(q)) return false;
  if (f.equipment && !e.equipment.includes(f.equipment)) return false;
  if (f.goal && !e.qualities.some((x) => goalQualities.get(f.goal!)?.has(x))) return false;
  return true;
}

/** Knowledge records say which muscles an exercise trains; a catalogue primary muscle counts as primary too. */
const rolesByGroup = new Map<string, Map<string, Role>>(
  allRecords.muscleGroups.map((g) => {
    const roles = new Map<string, Role>();
    for (const r of allRecords.exerciseMuscles) {
      if (!g.muscleIds.includes(r.muscleId) || r.role === "stabiliser") continue;
      if (r.role === "primary" || !roles.has(r.exerciseId)) roles.set(r.exerciseId, r.role);
    }
    for (const e of libraryExercises) if (e.primaryMuscles.includes(g.id)) roles.set(e.id, "primary");
    return [g.id, roles];
  }),
);

export type Entry = { exercise: LibraryExercise; role: Role };

/** Exercises that train a muscle group, primary first, then by name. */
export function exercisesFor(groupId: string, f: Filters = NO_FILTERS): Entry[] {
  const roles = rolesByGroup.get(groupId) ?? new Map<string, Role>();
  return libraryExercises
    .filter((e) => roles.has(e.id) && matches(e, f))
    .map((exercise) => ({ exercise, role: roles.get(exercise.id)! }))
    .sort((a, b) => Number(b.role === "primary") - Number(a.role === "primary") || a.exercise.name.localeCompare(b.exercise.name));
}

export const search = (f: Filters) => libraryExercises.filter((e) => matches(e, f)).sort((a, b) => a.name.localeCompare(b.name));

export const muscleList = allRecords.muscleGroups.map((g) => ({ id: g.id, name: g.name }));

/** Name and "what it does in daily life" (from the muscle records in the group). */
export function muscleInfo(groupId: string) {
  const g = allRecords.muscleGroups.find((x) => x.id === groupId);
  const roles = [...new Set(allRecords.muscles.filter((m) => g?.muscleIds.includes(m.id)).map((m) => m.dailyLifeRole))];
  return { name: g?.name ?? humanizeId(groupId), dailyLife: roles };
}

/** Body areas of exercises the person should treat with caution: shown, never hidden. */
export const cautionAreas = (e: LibraryExercise, injuries: Parameters<typeof filterForInjuries>[1]) =>
  filterForInjuries([e], injuries).excluded[0]?.areas ?? [];

/** Muscle group ids an exercise works, for the body map: primary, then secondary (stabilisers left out). */
export function rolesOf(exerciseId: string) {
  const ids = (role: Role) => [...rolesByGroup].filter(([, r]) => r.get(exerciseId) === role).map(([g]) => g);
  return { primary: ids("primary"), secondary: ids("secondary") };
}
