import { newRow } from "../db/row.ts";
import type { PlanProposal, ProposalItem, ProposalSession } from "../proposal/index.ts";
import { METERS_PER_KM } from "../units.ts";
import type { ExerciseFacts } from "../validate/types.ts";
import type { PlanItem, PlannedSessionRow } from "./types.ts";

// The composer and the validator speak PlanProposal; the app stores PlannedSessionRow. These two functions are the bridge.

/** The stored item for a proposal item. `minutesPerKm` is the run-distance record's assumed pace. */
export function itemOfProposal(i: ProposalItem, ex: ExerciseFacts | undefined, minutesPerKm: number, warmup = false): PlanItem {
  const run = !!ex && ex.loadType === "cardio" && ex.sessionTypes.includes("run");
  return {
    exerciseId: i.exerciseId,
    block: warmup ? "warmup" : (ex?.sessionTypes.find((t) => t !== "warmup") ?? ex?.sessionTypes[0] ?? ""),
    sets: i.sets,
    amount: i.amount,
    unit: i.unit,
    restSec: i.restSec,
    notes: "",
    muscles: [...(ex?.muscleGroupIds ?? [])],
    ...(ex?.footContactsPerRep ? { footContacts: ex.footContactsPerRep * i.sets * i.amount } : {}),
    ...(run && i.unit === "minutes" ? { distanceM: (i.sets * i.amount * METERS_PER_KM) / minutesPerKm } : {}),
    ...(i.notes ? { intensity: i.notes } : {}),
  };
}

/** A stored item as a proposal item (no reason: stored rows keep reasons beside the items). */
export const proposalItemOfRow = (i: PlanItem): ProposalItem => ({
  exerciseId: i.exerciseId,
  sets: i.sets,
  amount: i.amount,
  unit: i.unit,
  restSec: i.restSec,
  notes: i.intensity ?? null,
  reason: { text: "", recordIds: [], findingIds: [] },
});

/** A stored session as a proposal session, warm-up items first. */
export const sessionOfRow = (r: Pick<PlannedSessionRow, "id" | "date" | "type" | "title" | "warmup" | "items">): ProposalSession => ({
  sessionId: r.id,
  date: r.date,
  type: r.type,
  title: r.title,
  items: [...r.warmup, ...r.items].map(proposalItemOfRow),
  reason: { text: "", recordIds: [], findingIds: [] },
});

/**
 * New planned_session rows for the sessions a proposal adds or changes. Items whose exercise is in `warmupIds` become
 * the warm-up. The reasons (session first, then each item) are stored with the row.
 */
export function rowsOfProposal(
  p: PlanProposal,
  exercises: readonly ExerciseFacts[],
  opts: { minutesPerKm: number; warmupIds: ReadonlySet<string>; now?: number; outlineId?: string | null },
): PlannedSessionRow[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  return p.changes.flatMap((c) => (c.after ? [c.after] : [])).map((s) => {
    const warm = s.items.filter((i) => opts.warmupIds.has(i.exerciseId));
    const work = s.items.filter((i) => !opts.warmupIds.has(i.exerciseId));
    return {
      ...newRow(opts.now),
      date: s.date,
      type: s.type,
      title: s.title,
      warmup: warm.map((i) => itemOfProposal(i, byId.get(i.exerciseId), opts.minutesPerKm, true)),
      items: work.map((i) => itemOfProposal(i, byId.get(i.exerciseId), opts.minutesPerKm)),
      status: "planned" as const,
      source: p.source,
      reasons: [{ scope: "session", ...s.reason }, ...s.items.map((i) => ({ scope: "item", exerciseId: i.exerciseId, ...i.reason }))],
      routineId: null,
      outlineId: opts.outlineId ?? null,
    };
  });
}
