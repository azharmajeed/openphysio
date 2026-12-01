// Helpers for the composer's scenario tests: the real records and the real catalogue, a person, and a plan printout.
// Not shipped logic.
import { exerciseFacts } from "@openphysio/catalog";
import { composeWeek, timingFromRecords, type ComposeWeekResult, type ValidationContext } from "@openphysio/core";
import { composeRecords } from "./planning.ts";

export const MONDAY = "2026-11-30";
const DAY_MS = 86_400_000;
export const day = (n: number) => new Date(Date.parse(MONDAY) + n * DAY_MS).toISOString().split("T")[0]!;

export { composeRecords };

export const exercises = exerciseFacts();

export interface Person {
  weekdays?: number[];
  pool?: number[];
  minutes?: number;
  equipment?: string[];
  experience?: string | null;
  injuries?: { id: string; status: string; bodyArea: string; avoidAreas: string[]; stageId: string | null }[];
}

export const context = (p: Person = {}): ValidationContext => ({
  now: Date.parse(MONDAY),
  weekAnchor: MONDAY,
  profile: {
    experience: p.experience === undefined ? "beginner" : p.experience,
    availableWeekdays: p.weekdays ?? [0, 1, 2, 3, 4, 5, 6],
    poolWeekdays: p.pool ?? [2, 6],
    sessionMinutes: p.minutes ?? 60,
    equipment: p.equipment ?? ["dumbbell", "band", "pool"],
  },
  injuries: p.injuries ?? [],
  openRedFlagIds: [],
  exercises,
  findingIds: [],
  history: { runs: [], contacts: [], hardSets: {} },
  plan: [],
  timing: timingFromRecords(composeRecords().validator)!,
});

export const knee = { id: "inj-knee", status: "active", bodyArea: "knee", avoidAreas: ["knee"], stageId: "rehab-knee-1" };
export const ankle = { id: "inj-ankle", status: "recovering", bodyArea: "ankle", avoidAreas: ["ankle"], stageId: "rehab-ankle-3" };
export const back = { id: "inj-back", status: "active", bodyArea: "lower_back", avoidAreas: ["lower_back"], stageId: "rehab-lower-back-1" };

export const compose = (goalIds: string[], p: Person = {}, week = 0): ComposeWeekResult =>
  composeWeek({ weekStart: day(week * 7), ctx: context(p), goalIds, records: composeRecords(), recordVersion: "test" });

export const factsOf = (id: string) => exercises.find((e) => e.id === id)!;
export const sessionsOf = (r: ComposeWeekResult) => r.proposal.changes.flatMap((c) => (c.after ? [c.after] : []));
export const itemsOf = (r: ComposeWeekResult) => sessionsOf(r).flatMap((s) => s.items.map((i) => ({ s, i, e: factsOf(i.exerciseId) })));

export const print = (r: ComposeWeekResult) =>
  [
    r.verdict,
    ...sessionsOf(r).map((s) => `${s.date} ${s.type} ${s.title}\n` + s.items.map((i) => `    ${i.exerciseId} ${i.sets}x${i.amount}${i.unit} rest ${i.restSec} [${i.reason.recordIds.join(",")}]`).join("\n")),
    ...r.parked.map((p) => `parked ${p.label}: ${p.reason}`),
    ...r.gaps.map((g) => `gap ${g}`),
    ...r.issues.map((g) => `issue ${g.recordId}: ${g.message}`),
    ...r.repairs.map((g) => `repair ${g.recordId}: ${g.message}`),
  ].join("\n");
