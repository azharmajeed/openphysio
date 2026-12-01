import type { WeightPoint } from "@openphysio/core";
import { addDays } from "./plan";

type GoalLike = { id: string; modalities: readonly string[]; needs: readonly { quality: string; muscleGroupId?: string }[] };
const WEEK_MS = 7 * 86_400_000;

export type Metric =
  | { kind: "run" }
  | { kind: "swim" }
  | { kind: "plyo" }
  | { kind: "strength"; muscles: string[] };

/** Quality names whose work is hard sets of a muscle group (the others are cardio or mobility). */
const SET_QUALITIES = new Set(["strength", "hypertrophy", "muscular-endurance", "power", "tissue-capacity"]);

/**
 * Which trend cards the profile's goals call for, read from the goals' modalities and needs: run, swim and plyometric
 * modalities give those cards; strength modality gives hard sets for the muscle groups the needs name (all groups when
 * a goal asks for strength in general).
 */
export function metricsFor(goals: readonly GoalLike[], profileGoalIds: readonly string[], allGroups: readonly string[] = []): Metric[] {
  const mine = goals.filter((g) => profileGoalIds.includes(g.id));
  const has = (m: string) => mine.some((g) => g.modalities.includes(m));
  const out: Metric[] = [];
  if (has("run")) out.push({ kind: "run" });
  if (has("swim")) out.push({ kind: "swim" });
  if (has("plyometric")) out.push({ kind: "plyo" });
  const needs = mine.filter((g) => g.modalities.includes("strength")).flatMap((g) => g.needs.filter((n) => SET_QUALITIES.has(n.quality)));
  const named = needs.flatMap((n) => (n.muscleGroupId ? [n.muscleGroupId] : []));
  const muscles = [...new Set(needs.some((n) => !n.muscleGroupId) ? [...named, ...allGroups] : named)];
  if (muscles.length) out.push({ kind: "strength", muscles });
  return out;
}

/** Totals for `weeks` rolling 7-day windows ending at `now`, oldest first. */
export function weeklyTotals(items: { at: number; value: number }[], now: number, weeks = 8): number[] {
  const out = new Array<number>(weeks).fill(0);
  for (const { at, value } of items) {
    const ago = Math.floor((now - at) / WEEK_MS);
    if (at <= now && ago < weeks) out[weeks - 1 - ago]! += value;
  }
  return out;
}

/** Fastest average pace (s/km) over runs of at least `minM`. Whole-run average: workouts keep no 5 km split. */
export function bestPace(runs: { distanceM: number | null; durationS: number | null }[], minM = 5000): number | null {
  const paces = runs.flatMap((r) => (r.distanceM && r.durationS && r.distanceM >= minM ? [r.durationS / (r.distanceM / 1000)] : []));
  return paces.length ? Math.min(...paces) : null;
}

/** One kg per day (the latest entry that day) for the last `days` days, oldest first. */
export function weightSeries(entries: { date: string; kg: number; updatedAt: number }[], today: string, days = 14): WeightPoint[] {
  const from = addDays(today, 1 - days);
  const byDate = new Map<string, { kg: number; updatedAt: number }>();
  for (const e of entries) {
    if (e.date < from || e.date > today) continue;
    const prev = byDate.get(e.date);
    if (!prev || e.updatedAt >= prev.updatedAt) byDate.set(e.date, e);
  }
  return [...byDate].map(([date, v]) => ({ date, kg: v.kg })).sort((a, b) => a.date.localeCompare(b.date));
}
