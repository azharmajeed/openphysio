import type { PlanProposal } from "../proposal/index.ts";
import type { RangeLike, ValidationContext, ValidatorRecords } from "../validate/types.ts";

// Knowledge records the composer reads, typed structurally (core must not import @openphysio/knowledge; the real
// record types are assignable, as for the validator). The caller selects the one record of each kind that applies
// (knowledge `select`) and passes it in, so which record applies stays a knowledge question, not code.

/** What a goal or finding asks for, with a relative weight (0 to 1). */
export interface NeedLike {
  quality: string;
  weight: number;
  muscleGroupId?: string;
  bodyArea?: string;
}
export interface GoalLike {
  id: string;
  needs: readonly NeedLike[];
  /** Modalities the goal is trained through (run, swim, strength...). Cardio work prefers these. */
  modalities: readonly string[];
}
/** A finding the person has (from an assessment), with what its rule says it implies. */
export interface FindingNeeds {
  id: string;
  /** The FindingRule record id, cited with the finding. */
  ruleId?: string;
  implies: readonly NeedLike[];
}
export interface PriorityRuleLike {
  id: string;
  rankWeights: readonly number[];
  beyondWeight: number;
  /** Every planned exercise gets this many sessions a week before any gets more (maintenance floor). */
  maintenanceSessionsPerWeek?: number;
}
export interface PhaseLike {
  name: string;
  week: number;
  focus: string;
  doseFraction: number;
}
export interface PeriodisationLike {
  id: string;
  blockWeeks: number;
  phases: readonly PhaseLike[];
  retestWeek: number;
}
export interface LightSessionLike {
  id: string;
  doseFraction: number;
}

export interface ComposeRecords {
  /** What the validator reads: doses, load limits, session rules of kind `session`, rehab stages. */
  validator: ValidatorRecords;
  goals: readonly GoalLike[];
  /** Missing records are reported as gaps; the composer then plans without them rather than invent a number. */
  priority?: PriorityRuleLike;
  periodisation?: PeriodisationLike;
  lightSession?: LightSessionLike;
  /** Present when re-test records exist: the outline marks the periodisation's re-test week. */
  retestRuleId?: string;
}

export interface ComposeInput {
  /** The first day of the week (YYYY-MM-DD); the week is the seven days from here. */
  weekStart: string;
  ctx: ValidationContext;
  /** The user's ranked goal ids, first is most important. */
  goalIds: readonly string[];
  findings?: readonly FindingNeeds[];
  records: ComposeRecords;
  recordVersion: string;
}

/** Work that was left out, and why: shown as "Not everything fit" or "Knowledge missing". */
export interface Parked {
  label: string;
  reason: string;
  recordIds: string[];
}

export interface ComposeWeekResult {
  proposal: PlanProposal;
  verdict: "passed" | "repaired" | "blocked";
  /** Checks that said no, and the changes made. Empty issues and repairs mean the draft was already within every limit. */
  issues: { recordId: string; message: string }[];
  repairs: { recordId: string; message: string }[];
  parked: Parked[];
  /** Knowledge the composer needed and did not find. */
  gaps: string[];
}

export interface OutlinePhase {
  week: number;
  name: string;
  focus: string;
  doseFraction: number;
  retest: boolean;
  /** Goal ids ranked first to last, and finding ids, the phase works on. */
  addresses: { goalIds: string[]; findingIds: string[] };
}
export interface OutlineResult {
  phases: OutlinePhase[];
  recordIds: string[];
  gaps: string[];
}

export type { RangeLike };
