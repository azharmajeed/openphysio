import { historyEntry, newRow, screeningAnswer, type JsonObject } from "@openphysio/core";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { answeredIds, historyDone, whereNext } from "../lib/planlockdb";
import type { HistoryStep } from "./steps";

/** Each answer is a new row, so the history of answers stays; the latest one counts. */
export const saveAnswer = (itemId: string, answer: unknown) => db.insert(screeningAnswer).values({ ...newRow(), itemId, answer, at: Date.now() });

const live = (kind: string) => and(isNull(historyEntry.deletedAt), eq(historyEntry.kind, kind));

export async function loadHistory(kind: string): Promise<JsonObject> {
  const [r] = await db.select().from(historyEntry).where(live(kind)).orderBy(desc(historyEntry.at)).limit(1);
  return r?.answers ?? {};
}

/** One row per kind (fixed id), written in one statement: inserted the first time, replaced after. */
export async function saveHistory(kind: string, answers: JsonObject) {
  const now = Date.now();
  const id = `history-${kind}`;
  await db
    .insert(historyEntry)
    .values({ id, updatedAt: now, deletedAt: null, kind, answers, at: now })
    .onConflictDoUpdate({ target: historyEntry.id, set: { answers, at: now, updatedAt: now, deletedAt: null } });
}

export async function markDone(step: HistoryStep) {
  const done = await historyDone();
  if (!done.includes(step)) await saveHistory("progress", { done: [...done, step] });
}

/** The clearance record (P8): the triggering question was re-answered with a non-stop answer, then date, who and an optional note. */
export async function saveClearance(itemId: string, reAnswer: unknown, by: string, date: string, note: string) {
  const now = Date.now();
  await saveAnswer(itemId, reAnswer);
  await db.insert(historyEntry).values({ ...newRow(now + 1), kind: "clearance", answers: { itemId, reAnswer: reAnswer as string, by: by.trim(), date, note: note.trim() }, at: now + 1 });
}

export { answeredIds, whereNext };

export const hasStarted = async () => (await db.select({ id: screeningAnswer.id }).from(screeningAnswer).limit(1)).length > 0;

/** A red-flag phrase in typed text is a "yes" to that record's question, marked as from text so "No, I didn't mean that" can lift it. */
export const flagFromText = (itemId: string) => saveAnswer(itemId, { answer: "yes", from: "text" });
