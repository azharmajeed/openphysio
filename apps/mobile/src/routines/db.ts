import { getExercise } from "@openphysio/catalog";
import { newRow, plannedSession, routine, setLog, workout } from "@openphysio/core";
import { and, eq, inArray, isNull } from "drizzle-orm";
import Storage from "expo-sqlite/kv-store";
import { db } from "../db";
import { ymd } from "../lib/plan";
import { sessionFields, type RoutineItem } from "./model";

export type Routine = { id: string; name: string; items: RoutineItem[]; updatedAt: number };
const live = isNull(routine.deletedAt);
const asRoutine = (r: typeof routine.$inferSelect): Routine => ({ id: r.id, name: r.name, items: r.items as unknown as RoutineItem[], updatedAt: r.updatedAt });

export async function listRoutines(): Promise<Routine[]> {
  return (await db.select().from(routine).where(live).orderBy(routine.updatedAt)).map(asRoutine).reverse();
}

export async function getRoutine(id: string): Promise<Routine | undefined> {
  const [r] = await db.select().from(routine).where(and(live, eq(routine.id, id))).limit(1);
  return r && asRoutine(r);
}

export async function createRoutine(name: string, items: RoutineItem[] = []): Promise<string> {
  const row = { ...newRow(), name: name.trim() || "My routine", items: items as never };
  await db.insert(routine).values(row);
  return row.id;
}

export const saveRoutine = (id: string, patch: { name?: string; items?: RoutineItem[] }) =>
  db.update(routine).set({ ...(patch.name !== undefined && { name: patch.name.trim() || "My routine" }), ...(patch.items && { items: patch.items as never }), updatedAt: Date.now() }).where(eq(routine.id, id));

/** Add an exercise (already a row) to the end of a routine. */
export async function appendItem(id: string, item: RoutineItem) {
  const r = await getRoutine(id);
  if (r && !r.items.some((i) => i.exerciseId === item.exerciseId)) await saveRoutine(id, { items: [...r.items, item] });
}

export const deleteRoutine = (id: string) => db.update(routine).set({ deletedAt: Date.now(), updatedAt: Date.now() }).where(eq(routine.id, id));

/**
 * Start a routine in the session player: a planned_session with source "routine" for today, which the player runs, logs and marks done like any plan session.
 * A routine started earlier today and not finished is reused (with its current rows), so backing out and starting again resumes.
 */
export async function startRoutine(r: Routine): Promise<string> {
  const f = sessionFields(r, ymd(new Date()));
  const [open] = await db
    .select({ id: plannedSession.id })
    .from(plannedSession)
    .where(and(isNull(plannedSession.deletedAt), eq(plannedSession.routineId, r.id), eq(plannedSession.date, f.date), eq(plannedSession.status, "planned")))
    .limit(1);
  if (open) {
    await db.update(plannedSession).set({ type: f.type, title: f.title, items: f.items as never, updatedAt: Date.now() }).where(eq(plannedSession.id, open.id));
    return open.id;
  }
  const row = { ...newRow(), ...f, warmup: f.warmup as never, items: f.items as never, reasons: f.reasons as never };
  await db.insert(plannedSession).values(row);
  return row.id;
}

const DAY_MS = 86_400_000;
/** Last time each muscle group was logged (ms), from finished workouts of the last 60 days. */
export async function lastTrained(now = Date.now()): Promise<Record<string, number>> {
  const ws = (await db.select().from(workout).where(and(isNull(workout.deletedAt)))).filter((w) => w.endedAt != null && w.startedAt >= now - 60 * DAY_MS);
  if (!ws.length) return {};
  const sets = await db.select().from(setLog).where(and(inArray(setLog.workoutId, ws.map((w) => w.id)), isNull(setLog.deletedAt)));
  const at = new Map(ws.map((w) => [w.id, w.startedAt]));
  const out: Record<string, number> = {};
  for (const s of sets) for (const g of getExercise(s.exerciseId)?.primaryMuscles ?? []) out[g] = Math.max(out[g] ?? 0, at.get(s.workoutId) ?? 0);
  return out;
}

const KEY = (routineId: string) => `routine.dismissed.${routineId}`;
export function dismissedFor(routineId: string): Set<string> {
  try {
    return new Set(JSON.parse(Storage.getItemSync(KEY(routineId)) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
export function dismiss(routineId: string, suggestionId: string) {
  try {
    Storage.setItemSync(KEY(routineId), JSON.stringify([...dismissedFor(routineId), suggestionId]));
  } catch {
    // the suggestion just comes back next time
  }
}
