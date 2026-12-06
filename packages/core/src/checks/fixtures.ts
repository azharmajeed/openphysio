import type { PainModelRecord } from "../safety/pain-monitor.ts";
import type { ProgressionRuleRecord, RetestRuleRecord } from "./types.ts";

// Same shapes and values as the shipped K24, K27 and K29b records; one test checks them against the real files.
export const painModel: PainModelRecord = {
  id: "pain-model-general",
  bands: [
    { pain: { min: 0, max: 10 }, kinds: ["sharp", "swelling", "giving_way"], advice: "stop" },
    { pain: { min: 0, max: 5 }, kinds: ["ache"], advice: "continue" },
    { pain: { min: 6, max: 10 }, kinds: ["ache"], advice: "easier-variant" },
  ],
  nextMorning: { askAfterHours: { min: 10, max: 14 }, settledMaxPain: 2, worseRise: 2, flareRise: 3 },
  flare: { stepBackSets: 1, protectedOnly: true, retest: true },
  sourceIds: ["src-silbernagel-2007-pain-monitoring"],
  grade: "C",
};

export const progression: ProgressionRuleRecord = {
  id: "progression-general",
  progress: { rpeMax: 8, completionMin: 0.75, minSessions: 2, minSets: 2 },
  regress: { rpeMin: 9 },
  readinessWindow: { sleepDays: 3, hrRollingDays: 7, hrSustainDays: 2, hrBaselineMinDays: 5, lookbackDays: 28 },
  weeklyReview: { offerDaysLeft: 2 },
  steps: { addSets: 1, removeSets: 1, runTimeRatio: 1.05 },
  readiness: [
    { metric: "sleep-hours", direction: "at-or-below", threshold: 6, action: "regress" },
    { metric: "resting-hr-above-baseline-bpm", direction: "above", threshold: 5, thresholdSd: 1, action: "nudge" },
  ],
  sourceIds: ["src-ioc-load-2016"],
  grade: "C",
};

export const retestRule: RetestRuleRecord = {
  id: "retest-strength-capacity",
  cadenceWeeks: { min: 4, max: 6 },
  onFlare: true,
  onNewInjury: true,
  testIds: ["test-bodyweight-squat"],
};
