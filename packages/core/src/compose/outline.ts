import type { ComposeInput, OutlineResult } from "./types.ts";

/**
 * TP-005 5.3 step 4. The block's weeks from the periodisation record: name, focus, dose share and the re-test week
 * (marked only when re-test records exist). Every phase works on the user's ranked goals and the findings they have.
 * `weekStart` is not used: the outline is the whole block from the anchor.
 */
export function composeOutline(input: Omit<ComposeInput, "weekStart"> & { weekStart?: string }): OutlineResult {
  const { records, goalIds, findings = [], ctx } = input;
  const per = records.periodisation;
  const gaps = per ? [] : ["periodisation rule: no outline phases"];
  const known = new Set(records.goals.map((g) => g.id));
  const addresses = { goalIds: goalIds.filter((g) => known.has(g)), findingIds: findings.map((f) => f.id).filter((f) => ctx.findingIds.includes(f)) };
  const phases = (per?.phases ?? [])
    .slice()
    .sort((a, b) => a.week - b.week)
    .map((p) => ({
      week: p.week,
      name: p.name,
      focus: p.focus,
      doseFraction: p.doseFraction,
      retest: !!records.retestRuleId && p.week === per!.retestWeek,
      addresses,
    }));
  return {
    phases,
    recordIds: [...new Set([...(per ? [per.id] : []), ...(records.retestRuleId ? [records.retestRuleId] : []), ...addresses.goalIds])],
    gaps,
  };
}
