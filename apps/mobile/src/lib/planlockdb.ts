import { historyEntry, screeningAnswer } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { lockedItems, PlanningPausedError } from "./planlock";

/** Screening records whose stop is open right now. */
export async function lockedNow() {
  const [answers, cleared] = await Promise.all([
    db.select().from(screeningAnswer).where(isNull(screeningAnswer.deletedAt)),
    db.select().from(historyEntry).where(and(isNull(historyEntry.deletedAt), eq(historyEntry.kind, "clearance"))),
  ]);
  return lockedItems(
    allRecords.screeningItems,
    answers.map((a) => ({ itemId: a.itemId, answer: a.answer, at: a.at })),
    cleared.map((c) => ({ itemId: String(c.answers.itemId), at: c.at, reAnswer: c.answers.reAnswer })),
  );
}

/** The one gate for anything that composes or changes a plan (Plan, Profile "See what changes", weekly review, coach apply). */
export async function assertPlanningOpen() {
  if ((await lockedNow()).length) throw new PlanningPausedError();
}
