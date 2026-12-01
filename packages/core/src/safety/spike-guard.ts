import { FLOAT_EPSILON, MS_PER_DAY } from "../units.ts";

export const SPIKE_GUARD_SOURCE_IDS = ["src-frandsen-2025-bjsm", "src-ioc-load-2016"] as const;

export type SpikeMetric = "run_distance_m" | "foot_contacts" | "hard_sets";

export interface SpikeGuardInput {
  metric: SpikeMetric;
  planned: number;
  /** Past sessions of this metric (for hard_sets: of one muscle group). `at` in ms. */
  history: readonly { at: number; value: number }[];
  now: number;
  /** Conservative value used when there is no history in the window. From the LoadLimit record. */
  starter: number;
  /** From the LoadLimit record: cap = maxRatio x the largest value in the last windowDays. */
  maxRatio: number;
  windowDays: number;
}

export interface SpikeGuardResult {
  value: number;
  capped: boolean;
  reason: string;
  sourceIds: typeof SPIKE_GUARD_SOURCE_IDS;
}

/** Cap planned value at maxRatio x the largest value in the window (edges inclusive); starter if none. Limits come from records. */
export function spikeGuard({ metric, planned, history, now, starter, maxRatio, windowDays }: SpikeGuardInput): SpikeGuardResult {
  const windowMs = windowDays * MS_PER_DAY;
  const recent = history.filter((h) => h.at <= now && now - h.at <= windowMs).map((h) => h.value);
  const max = Math.max(0, ...recent);
  const basis = max > 0 ? `${maxRatio} x ${max} in last ${windowDays} days` : `starter value, no history in last ${windowDays} days`;
  let cap = max > 0 ? max * maxRatio : starter;
  // counts are whole numbers; epsilon guards float error (e.g. 1.1 * 30)
  if (metric !== "run_distance_m") cap = Math.floor(cap + FLOAT_EPSILON);
  const capped = planned > cap;
  return {
    value: capped ? cap : planned,
    capped,
    reason: capped ? `${metric} capped at ${cap} (${basis})` : `${metric} within cap ${cap} (${basis})`,
    sourceIds: SPIKE_GUARD_SOURCE_IDS,
  };
}
