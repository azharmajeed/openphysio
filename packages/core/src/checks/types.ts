// Knowledge records, structurally (core does not import @openphysio/knowledge; callers read and pass them in).
export interface ProgressionRuleRecord {
  id: string;
  progress: { rpeMax: number; completionMin: number; minSessions: number; minSets: number };
  regress: { rpeMin: number };
  readinessWindow: { sleepDays: number; hrRollingDays: number; hrSustainDays: number; hrBaselineMinDays: number; lookbackDays: number };
  weeklyReview: { offerDaysLeft: number };
  steps: { addSets?: number; removeSets?: number; loadPercent?: number; runTimeRatio?: number };
  readiness: {
    metric: string;
    direction: "below" | "at-or-below" | "above" | "at-or-above";
    threshold: number;
    /** Resting heart rate: also fires past this many standard deviations of the person's baseline. */
    thresholdSd?: number;
    /** nudge: a prompt to go easier only; the plan is never changed or blocked for it. */
    action: "hold" | "regress" | "nudge";
  }[];
  sourceIds: readonly string[];
  grade: string;
}

export interface RetestRuleRecord {
  id: string;
  cadenceWeeks: { min: number; max: number };
  onFlare: boolean;
  /** A new injury since the last assessment asks for the full assessment. */
  onNewInjury: boolean;
  /** The short re-test. */
  testIds: readonly string[];
}
