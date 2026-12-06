import type { ScreeningItem } from "@openphysio/knowledge";

/** Shown wherever the app would make or change a plan while a stop is open. */
export const PLANNING_PAUSED = "Planning is paused until a doctor or physio has cleared you. Logging and your own routines still work. Open Get a plan to record the clearance.";

/** Thrown by anything that composes or changes a plan while a stop is open. */
export class PlanningPausedError extends Error {
  constructor() {
    super(PLANNING_PAUSED);
  }
}

/** `answer` is "yes"/"no" or a number; a stop raised from typed text is `{ answer: "yes", from: "text" }`, a short-check answer `{ answer, from: "short" }`. */
export type AnswerRow = { itemId: string; answer: unknown; at: number };
/** A clearance counts only with the re-answer of the triggering question, and only if that re-answer is not a stop. */
export type ClearanceRow = { itemId: string; at: number; reAnswer?: unknown };

const valueOf = (a: unknown) => (typeof a === "object" && a !== null && "answer" in a ? (a as { answer: unknown }).answer : a);
const fromOf = (a: unknown) => (typeof a === "object" && a !== null ? (a as { from?: unknown }).from : undefined);
const viaText = (a: unknown) => fromOf(a) === "text";

/** Does this answer stop self-guided planning (the record's own rule)? */
export const isStop = (item: ScreeningItem, answer: unknown): boolean => {
  const v = valueOf(answer);
  return "answer" in item.stopWhen ? v === item.stopWhen.answer : typeof v === "number" && v >= item.stopWhen.atLeast;
};

const mineOf = (item: ScreeningItem, answers: readonly AnswerRow[]) => answers.filter((a) => a.itemId === item.id);

/** A stop raised from typed text is lifted by any later non-stop answer to that question ("No, I didn't mean that"). */
function textStopOpen(item: ScreeningItem, mine: readonly AnswerRow[]): boolean {
  const at = mine.filter((a) => isStop(item, a.answer) && viaText(a.answer)).map((a) => a.at);
  return at.length > 0 && !mine.some((a) => a.at > Math.max(...at) && !isStop(item, a.answer));
}

/** Records whose stop was raised by typed text and is still open. */
export const textLockedIds = (items: readonly ScreeningItem[], answers: readonly AnswerRow[]) =>
  new Set(items.filter((i) => textStopOpen(i, mineOf(i, answers))).map((i) => i.id));

/**
 * Records whose stop is still open. A tapped stop stays until a valid clearance is newer than the last stop (a tie counts as cleared):
 * a later "no" alone does not lift it (P8). A text-raised stop is lifted by a later non-stop answer. Mode (rules or AI) plays no part.
 */
export function lockedItems(items: readonly ScreeningItem[], answers: readonly AnswerRow[], clearances: readonly ClearanceRow[]): ScreeningItem[] {
  return items.filter((item) => {
    const mine = mineOf(item, answers);
    if (textStopOpen(item, mine)) return true;
    const stops = mine.filter((a) => isStop(item, a.answer) && !viaText(a.answer)).map((a) => a.at);
    if (!stops.length) return false;
    const cleared = clearances.filter((c) => c.itemId === item.id && c.reAnswer !== undefined && !isStop(item, c.reAnswer)).map((c) => c.at);
    return !cleared.length || Math.max(...cleared) < Math.max(...stops);
  });
}

/** When this record's stop was last answered (ms), or undefined. */
export const latestStopAt = (item: ScreeningItem, answers: readonly AnswerRow[]): number | undefined => {
  const at = mineOf(item, answers).filter((a) => isStop(item, a.answer)).map((a) => a.at);
  return at.length ? Math.max(...at) : undefined;
};

const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Clearance form check: a real calendar date, not in the future, not before the stop answer, and who cleared you. */
export function clearanceProblem(date: string, by: string, now = Date.now(), stopAt?: number): string | null {
  const d = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) return "Enter the date as YYYY-MM-DD.";
  if (d.getTime() > now) return "The date can't be in the future.";
  if (stopAt !== undefined && date < ymd(stopAt)) return `The date can't be before you answered the safety question (${ymd(stopAt)}).`;
  if (!by.trim()) return "Say who cleared you, for example your physio's name.";
  return null;
}

/** Thrown before the first app-made plan when the short check (D-27) has not been seen yet; the caller opens it. Never blocks a plan: Continue always works. */
export class ShortCheckNeededError extends Error {
  constructor() {
    super("A few quick safety questions first.");
  }
}

/** The short-check questions: the records flagged `shortCheck` in knowledge, never a list of ids here. */
export const shortCheckItems = (items: readonly ScreeningItem[]) => items.filter((i) => i.shortCheck);

/** Every screening question has an answer (the unscreened label goes away). */
export const screeningComplete = (items: readonly ScreeningItem[], answered: ReadonlySet<string>) => items.every((i) => answered.has(i.id));

/** Shown once, before the first app-made plan, and not at all once the full screening is done. */
export const needsShortCheck = (s: { seen: boolean; screened: boolean; hadPlan: boolean }) => !s.seen && !s.screened && !s.hadPlan;

export type ShortAnswer = "yes" | "no" | "skip";
/** What Continue saves (a skip saves nothing) and the first question whose answer stops, if any. */
export function shortCheckResult(items: readonly ScreeningItem[], picked: Readonly<Record<string, ShortAnswer>>) {
  const given = items.filter((i) => picked[i.id] === "yes" || picked[i.id] === "no");
  return { save: given.map((i) => ({ itemId: i.id, answer: { answer: picked[i.id]!, from: "short" } })), stopId: given.find((i) => isStop(i, picked[i.id]))?.id };
}

/** Questions answered by a tap in the full screening (or a clearance re-answer). Short-check and typed-text answers alone do not count. */
export const confirmedIds = (answers: readonly AnswerRow[]) => new Set(answers.filter((a) => fromOf(a.answer) === undefined).map((a) => a.itemId));

/** Short-check answers the full screening shows pre-filled: the latest answer per question, when that latest one came from the short check. */
export function shortPrefill(answers: readonly AnswerRow[]): Map<string, unknown> {
  const latest = new Map<string, AnswerRow>();
  for (const a of answers) if ((latest.get(a.itemId)?.at ?? -Infinity) <= a.at) latest.set(a.itemId, a);
  return new Map([...latest].filter(([, a]) => fromOf(a.answer) === "short").map(([id, a]) => [id, valueOf(a.answer)]));
}
