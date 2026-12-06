import type { PainKind } from "../types/index.ts";

// Coaching convention, evidence grade C (not a validated clinical threshold). The numbers are in the PainModel record.
export const PAIN_MONITOR_GRADE = "C";
export const PAIN_MONITOR_SOURCE_IDS = ["src-ioc-load-2016"] as const;

export type PainAdvice = "continue" | "easier_variant" | "stop_see_physio";

/** The PainModel knowledge record, structurally (core does not import @openphysio/knowledge). */
export interface PainModelRecord {
  id: string;
  /** First band that matches the reported pain and kind wins. */
  bands: { pain: { min: number; max: number }; kinds?: readonly string[]; advice: "continue" | "easier-variant" | "stop" }[];
  nextMorning: {
    askAfterHours: { min: number; max: number };
    /** Pain at or below this, with no rise, is settled. */
    settledMaxPain: number;
    worseRise: number;
    flareRise: number;
  };
  /** stepBackSets: sets off the last planned level of work on the area, back to the last tolerated level. */
  flare: { stepBackSets: number; protectedOnly: boolean; retest: boolean };
  sourceIds: readonly string[];
  grade: string;
}

const ADVICE = { continue: "continue", "easier-variant": "easier_variant", stop: "stop_see_physio" } as const;

/** Advice for a pain report. A report no band covers stops the exercise: unknown pain is not waved through. */
export function painAdvice(
  p: { score: number; kind: PainKind; settledNextMorning?: boolean; worsening?: boolean },
  model: Pick<PainModelRecord, "bands">,
): PainAdvice {
  const band = model.bands.find((b) => p.score >= b.pain.min && p.score <= b.pain.max && (!b.kinds || b.kinds.includes(p.kind)));
  if (!band) return "stop_see_physio";
  const advice = ADVICE[band.advice];
  if (advice === "continue" && (p.worsening || p.settledNextMorning === false)) return "easier_variant";
  return advice;
}

export type MorningOutcome = "settled" | "same" | "worse" | "flare";

/** How the area feels the next morning against the level before the session. */
export function morningOutcome(
  p: { before: number; now: number },
  model: Pick<PainModelRecord, "nextMorning">,
): MorningOutcome {
  const rise = p.now - p.before;
  if (rise >= model.nextMorning.flareRise) return "flare";
  if (rise >= model.nextMorning.worseRise) return "worse";
  if (p.now <= model.nextMorning.settledMaxPain && rise <= 0) return "settled";
  return "same";
}
