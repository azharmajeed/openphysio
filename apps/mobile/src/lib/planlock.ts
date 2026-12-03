import type { ScreeningItem } from "@openphysio/knowledge";

/** What the person sees wherever the app would make or change a plan while a stop is open. */
export const PLANNING_PAUSED = "Planning is paused until a doctor or physio has cleared you. Logging and your own routines still work. Open Get a plan to record the clearance.";

/** Thrown by anything that composes while planning is locked. */
export class PlanningPausedError extends Error {
  constructor() {
    super(PLANNING_PAUSED);
  }
}

export type AnswerRow = { itemId: string; answer: unknown; at: number };
/** A clearance counts only with the re-answer of the triggering question, and only if that re-answer is not a stop. */
export type ClearanceRow = { itemId: string; at: number; reAnswer?: unknown };

/** Does this answer stop self-guided planning (the record's own rule)? */
export const isStop = (item: ScreeningItem, answer: unknown): boolean =>
  "answer" in item.stopWhen ? answer === item.stopWhen.answer : typeof answer === "number" && answer >= item.stopWhen.atLeast;

/**
 * Records whose stop is still open: the last stop answer is newer than the last valid clearance (a tie counts as cleared).
 * A later "no" does not lift a stop by itself; only a clearance record does (P8). Mode (rules or AI) plays no part.
 */
export function lockedItems(items: readonly ScreeningItem[], answers: readonly AnswerRow[], clearances: readonly ClearanceRow[]): ScreeningItem[] {
  return items.filter((item) => {
    const stops = answers.filter((a) => a.itemId === item.id && isStop(item, a.answer)).map((a) => a.at);
    if (!stops.length) return false;
    const cleared = clearances.filter((c) => c.itemId === item.id && c.reAnswer !== undefined && !isStop(item, c.reAnswer)).map((c) => c.at);
    return !cleared.length || Math.max(...cleared) < Math.max(...stops);
  });
}

/** Clearance form check: a real calendar date that is not in the future, and who cleared him. */
export function clearanceProblem(date: string, by: string, now = Date.now()): string | null {
  const d = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) return "Enter the date as YYYY-MM-DD.";
  if (d.getTime() > now) return "The date can't be in the future.";
  if (!by.trim()) return "Say who cleared you, for example your physio's name.";
  return null;
}
