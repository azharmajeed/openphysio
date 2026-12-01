// Knowledge records, structurally (core does not import @openphysio/knowledge; callers read and pass them in).
export interface ProgressionRuleRecord {
  id: string;
  progress: { rpeMax: number; completionMin: number; minSessions: number; minSets: number };
  regress: { rpeMin: number };
  readinessWindow: { sleepDays: number; hrDays: number; hrBaselineMinDays: number; lookbackDays: number };
  weeklyReview: { offerDaysLeft: number };
  steps: { addSets?: number; removeSets?: number; loadPercent?: number; runTimeRatio?: number };
  readiness: { metric: string; direction: "below" | "above"; threshold: number; action: "hold" | "regress" }[];
  sourceIds: readonly string[];
  grade: string;
}

export interface RetestRuleRecord {
  id: string;
  cadenceWeeks: { min: number; max: number };
  onFlare: boolean;
  /** The short re-test. */
  testIds: readonly string[];
}
