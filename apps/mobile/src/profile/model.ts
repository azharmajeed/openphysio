import type { BodyArea, PlannedSessionRow } from "@openphysio/core";
import { exercises } from "@openphysio/catalog";
import { allRecords, type ProgressCriterion, type RehabStage } from "@openphysio/knowledge";

export const humanizeId = (id: string) => (id.charAt(0).toUpperCase() + id.slice(1)).replace(/[_-]/g, " ");
export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

/** Options come from catalogue data, never literals. */
export const equipmentOptions = [...new Set(exercises.flatMap((e) => e.equipment))].map((id) => ({ id, label: humanizeId(id) }));
/** Date.getDay() numbers 0..6 with locale short names (2023-01-01 is a Sunday). */
export const weekdayOptions = [0, 1, 2, 3, 4, 5, 6].map((n) => ({
  id: n,
  label: new Date(2023, 0, 1 + n).toLocaleDateString(undefined, { weekday: "short" }),
}));

/** Moves item i by dir (-1 up, 1 down) in a ranked list; out of range returns the list unchanged. */
export function move<T>(list: readonly T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** Toggles a value in a multi-select list. */
export const toggle = <T,>(list: readonly T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** The stages the person can choose from: the injury type's own stages if the records have any, else the area's general ones. */
export function stagesFor(area: BodyArea, injuryType: string | null, stages: readonly RehabStage[] = allRecords.rehabStages): RehabStage[] {
  const inArea = stages.filter((s) => s.scope.bodyArea === area);
  const typed = injuryType ? inArea.filter((s) => s.scope.injuryType === injuryType) : [];
  return (typed.length ? typed : inArea.filter((s) => !s.scope.injuryType)).sort((a, b) => a.order - b.order);
}

/** One line per progress criterion, for the stage the person is looking at. */
export function criterionText(c: ProgressCriterion, tests = allRecords.assessmentTests): string {
  if (c.kind === "pain") return `Pain ${c.maxPain} out of 10 or less`;
  if (c.kind === "time") return `At least ${c.minDays} days in this stage`;
  const name = tests.find((t) => t.id === c.testId)?.name ?? humanizeId(c.testId);
  return `${name}${c.min != null ? `: ${c.min} ${c.unit} or more` : ""}${c.symmetryMinPercent != null ? `, within ${100 - c.symmetryMinPercent}% of the other side` : ""}`;
}

type Slim = Pick<PlannedSessionRow, "date" | "type" | "title" | "items">;
export type PlanDiff = { added: Slim[]; removed: Slim[]; moved: { from: Slim; to: Slim }[]; changed: Slim[] };

/** Before and after for open sessions: same title and type on another day is moved, same day with other exercises is changed. */
export function diffPlans(before: readonly Slim[], after: readonly Slim[]): PlanDiff {
  const key = (s: Slim) => `${s.type}|${s.title}`;
  const left = [...before];
  const d: PlanDiff = { added: [], removed: [], moved: [], changed: [] };
  const take = (pred: (s: Slim) => boolean) => {
    const i = left.findIndex(pred);
    return i < 0 ? undefined : left.splice(i, 1)[0];
  };
  const rest: Slim[] = [];
  for (const n of after) {
    const same = take((o) => o.date === n.date && key(o) === key(n));
    if (!same) rest.push(n);
    else if (JSON.stringify(same.items) !== JSON.stringify(n.items)) d.changed.push(n);
  }
  for (const n of rest) {
    const o = take((x) => key(x) === key(n));
    if (o) d.moved.push({ from: o, to: n });
    else d.added.push(n);
  }
  d.removed = left;
  return d;
}

export const noChange = (d: PlanDiff) => !d.added.length && !d.removed.length && !d.moved.length && !d.changed.length;
