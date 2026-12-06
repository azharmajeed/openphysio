import { historyEntry, newRow, plannedSession, screeningAnswer } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { resumeAt } from "../onboarding/steps";
import { confirmedIds, lockedItems, needsShortCheck, PlanningPausedError, screeningComplete, ShortCheckNeededError, textLockedIds, type AnswerRow } from "./planlock";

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

/** Questions the full screening counts as done (short-check and typed-text answers alone do not). */
export const answeredIds = async () => confirmedIds(await screeningAnswers());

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
 * Closed while any stop is open, whatever the planning mode. Screening and history are never required (D-27).
 */
export async function assertPlanningOpen() {
  if ((await lockedNow()).length) throw new PlanningPausedError();
}

/** Every screening question answered (D-27: until then Plan says the plan was made without the full health check). */
export const screenedNow = async () => screeningComplete(allRecords.screeningItems, await answeredIds());

const SHORT_CHECK = "shortcheck";
/** True before the first app-made plan if the short check was never seen and the full screening is not done (D-27). */
export async function shortCheckNeeded() {
  const [seen] = await db.select({ id: historyEntry.id }).from(historyEntry).where(and(isNull(historyEntry.deletedAt), eq(historyEntry.kind, SHORT_CHECK))).limit(1);
  const [plan] = await db.select({ id: plannedSession.id }).from(plannedSession).limit(1); // deleted rows count: a plan was made once
  return needsShortCheck({ seen: !!seen, screened: await screenedNow(), hadPlan: !!plan });
}

/** Composing the first plan opens the short check once; after that (answered or skipped) nothing stands in the way but an open stop. */
export async function assertShortCheckSeen() {
  if (await shortCheckNeeded()) throw new ShortCheckNeededError();
}

export const markShortCheckSeen = () => db.insert(historyEntry).values({ ...newRow(), kind: SHORT_CHECK, answers: {}, at: Date.now() });
