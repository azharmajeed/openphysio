import { historyEntry, newRow, screeningAnswer, type JsonObject } from "@openphysio/core";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { lockedNow } from "../lib/planlockdb";
import { resumeAt, type HistoryStep } from "./steps";

/** Each answer is a new row, so the history of answers stays; the latest one counts. */
export const saveAnswer = (itemId: string, answer: unknown) => db.insert(screeningAnswer).values({ ...newRow(), itemId, answer, at: Date.now() });

const live = (kind: string) => and(isNull(historyEntry.deletedAt), eq(historyEntry.kind, kind));

export async function loadHistory(kind: string): Promise<JsonObject> {
  const [r] = await db.select().from(historyEntry).where(live(kind)).orderBy(desc(historyEntry.at)).limit(1);
  return r?.answers ?? {};
}

/** One row per kind, replaced on every answer so a half-finished step is saved. */
export async function saveHistory(kind: string, answers: JsonObject) {
  const now = Date.now();
  const [r] = await db.select({ id: historyEntry.id }).from(historyEntry).where(live(kind)).limit(1);
  if (r) await db.update(historyEntry).set({ answers, at: now, updatedAt: now }).where(eq(historyEntry.id, r.id));
  else await db.insert(historyEntry).values({ ...newRow(now), kind, answers, at: now });
}

export async function markDone(step: HistoryStep) {
  const done = ((await loadHistory("progress")).done as string[] | undefined) ?? [];
  if (!done.includes(step)) await saveHistory("progress", { done: [...done, step] });
}

/** The clearance record (P8): the triggering question was re-answered with a non-stop answer, then date, who and an optional note. */
export async function saveClearance(itemId: string, reAnswer: unknown, by: string, date: string, note: string) {
  const now = Date.now();
  await saveAnswer(itemId, reAnswer);
  await db.insert(historyEntry).values({ ...newRow(now + 1), kind: "clearance", answers: { itemId, reAnswer: reAnswer as string, by: by.trim(), date, note: note.trim() }, at: now + 1 });
}

export const answeredIds = async () =>
  new Set((await db.select({ itemId: screeningAnswer.itemId }).from(screeningAnswer).where(isNull(screeningAnswer.deletedAt))).map((a) => a.itemId));

export async function whereNext() {
  const progress = await loadHistory("progress");
  return resumeAt({
    lockedIds: (await lockedNow()).map((i) => i.id),
    answered: await answeredIds(),
    done: (progress.done as string[] | undefined) ?? [],
  });
}

export const hasStarted = async () => (await db.select({ id: screeningAnswer.id }).from(screeningAnswer).limit(1)).length > 0;

/** A red-flag note is a "yes" to that record's question, so the stop and the lock work exactly as for a tapped answer. */
export const flagFromText = (itemId: string) => saveAnswer(itemId, "yes");
