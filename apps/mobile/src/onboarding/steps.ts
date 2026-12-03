import { detectRedFlag as detectIn } from "@openphysio/core";
import { SCREENING_KINDS, allRecords, detectRedFlag, type ScreeningItem } from "@openphysio/knowledge";

/** The questions in order: readiness first, then red flags (journey J1 steps 3 and 4). */
export const QUESTIONS: ScreeningItem[] = [...allRecords.screeningItems].sort((a, b) => SCREENING_KINDS.indexOf(a.kind) - SCREENING_KINDS.indexOf(b.kind));

export const HISTORY_STEPS = ["goals", "injuries", "training", "daily", "timekit"] as const;
export type HistoryStep = (typeof HISTORY_STEPS)[number];

export type Where = { to: "stop"; itemId: string } | { to: "screening" } | { to: "history" } | { to: "summary" };

/** Where a person who comes back should land: an open stop first, then the first unanswered question, then the first step not finished. */
export function resumeAt(s: { lockedIds: readonly string[]; answered: ReadonlySet<string>; done: readonly string[] }): Where {
  if (s.lockedIds[0]) return { to: "stop", itemId: s.lockedIds[0] };
  if (QUESTIONS.some((q) => !s.answered.has(q.id))) return { to: "screening" };
  if (HISTORY_STEPS.some((h) => !s.done.includes(h))) return { to: "history" };
  return { to: "summary" };
}

/** Emergency line shown with these stops: every red-flag record, and the two readiness records about chest pain and fainting. */
export const needsEmergencyLine = (q: ScreeningItem) => q.kind === "red-flag" || q.id === "screen-ready-chest-activity" || q.id === "screen-ready-dizzy";

const negation = allRecords.negationLists.flatMap((n) => n.words);
/**
 * The red-flag record a typed note matches, if any (journey J1 step 8: stop before saving). The check is knowledge's own; the record is found with
 * core's per-record match. 4 is knowledge's negation window.
 */
export const redFlagRecordOf = (text: string) =>
  detectRedFlag(text) ? allRecords.screeningItems.find((r) => r.phrases?.length && detectIn(text, [r], negation, 4)) : undefined;

