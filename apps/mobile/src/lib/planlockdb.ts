import { historyEntry, screeningAnswer } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { resumeAt } from "../onboarding/steps";
import { lockedItems, PlanningPausedError, textLockedIds, type AnswerRow } from "./planlock";

const clearances = () => db.select().from(historyEntry).where(and(isNull(historyEntry.deletedAt), eq(historyEntry.kind, "clearance")));
export const screeningAnswers = async (): Promise<AnswerRow[]> =>
  (await db.select().from(screeningAnswer).where(isNull(screeningAnswer.deletedAt))).map((a) => ({ itemId: a.itemId, answer: a.answer, at: a.at }));

/** Open stops, which of them came from typed text, and the answers read. */
export async function lockState() {
  const [answers, cleared] = await Promise.all([screeningAnswers(), clearances()]);
  const locked = lockedItems(allRecords.screeningItems, answers, cleared.map((c) => ({ itemId: String(c.answers.itemId), at: c.at, reAnswer: c.answers.reAnswer })));
  return { answers, locked, text: textLockedIds(allRecords.screeningItems, answers) };
}

/** Screening records whose stop is open right now. */
export const lockedNow = async () => (await lockState()).locked;

export const answeredIds = async () => new Set((await screeningAnswers()).map((a) => a.itemId));

export async function historyDone(): Promise<string[]> {
  const [p] = await db.select().from(historyEntry).where(and(isNull(historyEntry.deletedAt), eq(historyEntry.kind, "progress"))).orderBy(desc(historyEntry.at)).limit(1);
  return (p?.answers.done as string[] | undefined) ?? [];
}

/** Where a person should be next in Get a plan: open stop, next question, next history step, or the summary (everything done). */
export async function whereNext() {
  return resumeAt({ lockedIds: (await lockedNow()).map((i) => i.id), answered: await answeredIds(), done: await historyDone() });
}

/**
 * The one gate for anything that composes or changes a plan (Plan, Profile "See what changes", weekly review, coach apply).
 * Closed while any stop is open, whatever the planning mode. Finishing Get a plan is not required (decision pending on AC-12).
 */
export async function assertPlanningOpen() {
  if ((await lockedNow()).length) throw new PlanningPausedError();
}
