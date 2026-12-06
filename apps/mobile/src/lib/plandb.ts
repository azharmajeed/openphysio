import { exerciseFacts, historyLookup } from "@openphysio/catalog";
import {
  buildHistory,
  composeWeek,
  hardSetMinRpeOf,
  injury,
  newRow,
  planningContext,
  plannedSession,
  profile,
  rowsOfProposal,
  setLog,
  workout,
  type Parked,
  type PlanItem,
  type PlannedSessionRow,
} from "@openphysio/core";
import { and, eq, gte, inArray, isNull } from "drizzle-orm";
import Storage from "expo-sqlite/kv-store";
import { db } from "../db";
import { records } from "./goals";
import { markPlannedDone } from "./logdb";
import { assertPlanningOpen, assertShortCheckSeen } from "./planlockdb";
import { addDays, ymd } from "./plan";

const WARN_KEY = "plan.warnings";
const HISTORY_DAYS = 60;
const CHUNK = 10;
const DAY_MS = 86_400_000;
const facts = exerciseFacts();
const warmupIds = new Set(records.validator.sessionRules.flatMap((r) => r.warmup?.exerciseIds ?? []));
const minutesPerKm = records.validator.loadLimits.find((l) => l.metric === "run-distance")?.assumedPace?.minutesPerKilometer ?? 1;

export type Planned = Omit<typeof plannedSession.$inferSelect, "warmup" | "items"> & { warmup: PlanItem[]; items: PlanItem[] };
const live = isNull(plannedSession.deletedAt);

export const allPlanned = (): Promise<Planned[]> =>
  db.select().from(plannedSession).where(live).orderBy(plannedSession.date, plannedSession.updatedAt) as unknown as Promise<Planned[]>;

export const getPlanned = async (id: string) => (await allPlanned()).find((p) => p.id === id);

/** What did not fit in the last generation, kept so it stays visible. */
export const savedWarnings = (): Parked[] => {
  try {
    return JSON.parse(Storage.getItemSync(WARN_KEY) ?? "[]") as Parked[];
  } catch {
    return [];
  }
};

/** The next block (the periodisation record's weeks) from profile, injuries, records and logged history with the rule composer (TP-005 5.3), each week through the validator. Writes nothing. */
async function composeBlock(now: Date): Promise<{ startDate: string; sessions: PlannedSessionRow[]; warnings: Parked[] }> {
  await assertPlanningOpen();
  await assertShortCheckSeen();
  const [p] = await db.select().from(profile).limit(1);
  if (!p) throw new Error("Complete your profile first");
  const injuries = await db.select().from(injury).where(isNull(injury.deletedAt));
  const since = now.getTime() - HISTORY_DAYS * DAY_MS;
  const ws = (await db.select().from(workout).where(and(isNull(workout.deletedAt), gte(workout.startedAt, since)))).filter((w) => w.endedAt != null);
  const sets = ws.length ? await db.select().from(setLog).where(and(inArray(setLog.workoutId, ws.map((w) => w.id)), isNull(setLog.deletedAt))) : [];
  const today = ymd(now);
  // A session already done today stays; the new block starts tomorrow.
  const doneToday = (await allPlanned()).some((s) => s.date === today && s.status === "done");
  const startDate = doneToday ? addDays(today, 1) : today;

  const ctx = planningContext(
    { profile: p, injuries, planned: [], history: buildHistory(ws, sets, historyLookup, hardSetMinRpeOf(records.validator.loadLimits)), exercises: facts },
    records.validator,
    now.getTime(),
    startDate,
  );
  const weeks = records.periodisation?.blockWeeks ?? 1;
  const sessions: PlannedSessionRow[] = [];
  const warnings: Parked[] = [];
  for (let w = 0; w < weeks; w++) {
    const r = composeWeek({ weekStart: addDays(startDate, w * 7), ctx: { ...ctx, plan: [] }, goalIds: p.goals, records, recordVersion: "draft" });
    if (r.verdict === "blocked") throw new Error(r.issues[0]?.message ?? "The plan checks blocked this week");
    sessions.push(...rowsOfProposal(r.proposal, facts, { minutesPerKm, warmupIds, now: now.getTime() }));
    warnings.push(...r.parked);
  }
  return { startDate, sessions, warnings };
}

/** What a new block would do to the open sessions from its start date on; nothing is saved (Profile's "See what changes", M32 shows the proposal). */
export async function previewPlan(now = new Date()) {
  const { startDate, sessions, warnings } = await composeBlock(now);
  const before = (await allPlanned()).filter((s) => s.status === "planned" && s.date >= startDate);
  return { before, after: sessions, warnings };
}

/** Composes the next block, then replaces the open planned sessions from the start date on. */
export async function generatePlan(now = new Date()): Promise<{ count: number; warnings: Parked[] }> {
  const { startDate, sessions, warnings } = await composeBlock(now);
  if (!sessions.length) return { count: 0, warnings };

  await db.transaction(async (tx) => {
    await tx
      .update(plannedSession)
      .set({ deletedAt: now.getTime(), updatedAt: now.getTime() })
      .where(and(live, eq(plannedSession.status, "planned"), gte(plannedSession.date, startDate)));
    for (let i = 0; i < sessions.length; i += CHUNK) await tx.insert(plannedSession).values(sessions.slice(i, i + CHUNK) as PlannedSessionRow[] as never);
  });
  try {
    Storage.setItemSync(WARN_KEY, JSON.stringify(warnings));
  } catch {
    // warnings are still returned to the caller
  }
  return { count: sessions.length, warnings };
}

/** The unfinished workout linked to a planned session, created on first open. */
export async function workoutFor(planned: Planned) {
  const [w] = await db
    .select()
    .from(workout)
    .where(and(eq(workout.plannedSessionId, planned.id), isNull(workout.deletedAt), isNull(workout.endedAt)))
    .limit(1);
  if (w) return w;
  const row = { ...newRow(), type: planned.type, startedAt: Date.now(), source: "manual" as const, plannedSessionId: planned.id };
  await db.insert(workout).values(row);
  return row;
}

/** Run (without GPS) or swim logged by hand, planned or not. Saves a finished workout and marks the plan done. */
export async function logQuick(type: "run" | "swim", planned: Planned | undefined, v: { durationS: number; distanceM: number | null; notes: string }) {
  const now = Date.now();
  await db.insert(workout).values({
    ...newRow(),
    type,
    startedAt: now - v.durationS * 1000,
    endedAt: now,
    durationS: v.durationS,
    distanceM: v.distanceM,
    notes: v.notes.trim() || null,
    source: "manual",
    plannedSessionId: planned?.id ?? null,
  });
  if (planned) await markPlannedDone(planned.id);
}
