// What the phone and the server hand to core's composer, validator and nutrition: the shipped records in the
// structural shapes core reads. Core cannot import this package, so the app does it here.
import type { ComposeRecords, NutritionGoal } from "@openphysio/core";
import { all } from "./data.ts";
import { select } from "./select.ts";
import type { Goal, KnowledgeData, SessionRule } from "./types.ts";

type Of<K extends SessionRule["kind"]> = Extract<SessionRule, { kind: K }>;

/** Records the composer and validator read (drafts included while the content is under review, TP-005 15). */
export function composeRecords(d: KnowledgeData = all): ComposeRecords {
  const kind = <K extends SessionRule["kind"]>(k: K) => select("sessionRules", {}, d, { kind: k }).record as Of<K> | undefined;
  return {
    validator: {
      doseGuidelines: d.doseGuidelines,
      loadLimits: d.loadLimits,
      sessionRules: d.sessionRules.filter((r): r is Of<"session"> => r.kind === "session"),
      rehabStages: d.rehabStages,
      otherRecordIds: [],
    },
    goals: d.goals,
    priority: kind("priority"),
    periodisation: kind("periodisation"),
    lightSession: kind("light-session"),
    retestRuleId: d.retestRules[0]?.id,
  };
}

/** A goal's nutrition block in core's shape: magnitudes are positive and `direction` carries the sign. */
export function nutritionGoalOf(g: Goal): NutritionGoal | undefined {
  const n = g.nutrition;
  if (!n) return undefined;
  const sign = (n.weightChangePercentPerWeek ?? n.energyBalance)?.max ?? 0;
  const lose = sign < 0;
  const mag = (r?: { min: number; max: number }) => (r ? (lose ? { min: -r.max, max: -r.min } : r) : undefined);
  return {
    direction: sign > 0 ? "gain" : lose ? "lose" : "maintain",
    ...(n.energyBalance ? { energyPct: mag(n.energyBalance) } : {}),
    ...(n.weightChangePercentPerWeek ? { weightPctPerWeek: mag(n.weightChangePercentPerWeek) } : {}),
    ...(n.proteinGramsPerKg ? { proteinGPerKg: n.proteinGramsPerKg } : {}),
    sourceIds: g.sourceIds,
  };
}
