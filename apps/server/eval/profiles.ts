// Golden profiles for the AI eval suite (TP-005 13.2 layer 4). The same people as the C22 scenario tests, seeded into
// the server's database so they go through the real context builder and `/api/plan/propose`.
import { injury, newRow, profile, setSetting } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import type { openDb } from "../src/db.ts";

export const WEEK = "2030-01-07";
export const MODEL = "anthropic/claude-sonnet-5.5";

export type Injury = { id: string; bodyArea: string; status: "active" | "recovering"; stageId: string };
export type Golden = {
  id: string;
  label: string;
  goals: string[];
  days: number[];
  minutes: number;
  injuries: Injury[];
  /** What the recorded run must show. `repairTurn`: the first answer was unusable and the loop asked again. */
  expect: { verdict: "passed" | "repaired"; repairTurn?: boolean; stripped?: number };
};

const knee: Injury = { id: "inj-knee", bodyArea: "knee", status: "active", stageId: "rehab-knee-1" };
const ankle: Injury = { id: "inj-ankle", bodyArea: "ankle", status: "recovering", stageId: "rehab-ankle-3" };
const back: Injury = { id: "inj-back", bodyArea: "lower_back", status: "active", stageId: "rehab-lower-back-1" };
const RUN_STRENGTH = ["run_faster_longer", "general_strength"];
const FIVE_DAYS = [1, 2, 4, 5, 6];
const base = { days: FIVE_DAYS, minutes: 60, injuries: [] as Injury[], expect: { verdict: "passed" as const } };

/** Goals whose recorded plan (a composer draft citing only sent records) still gets dose repairs on isometric holds. Pinned so a change shows. */
const REPAIRED_ALONE = new Set(["gain_weight", "general_strength", "mobility_flexibility", "fat_loss"]);

export const GOLDEN: Golden[] = [
  { ...base, id: "no-injury", label: "No injury: runs and strength", goals: RUN_STRENGTH, expect: { verdict: "repaired" } },
  { ...base, id: "knee-early", label: "Knee, active, early stage (first answer unsafe)", goals: RUN_STRENGTH, injuries: [knee], expect: { verdict: "repaired", repairTurn: true } },
  { ...base, id: "ankle-recovering", label: "Ankle, recovering (model cites records it was never given)", goals: RUN_STRENGTH, injuries: [ankle], expect: { verdict: "passed", stripped: 3 } },
  { ...base, id: "low-back", label: "Low back, active (an over-dosed item)", goals: ["stronger_back", "general_strength"], injuries: [back], expect: { verdict: "repaired" } },
  { ...base, id: "two-injuries", label: "Knee and ankle together", goals: RUN_STRENGTH, injuries: [knee, ankle] },
  { ...base, id: "two-days-30", label: "Two days a week, 30 minutes", goals: RUN_STRENGTH, days: [2, 5], minutes: 30 },
  ...allRecords.goals.map((g): Golden => ({ ...base, id: `goal-${g.id}`, label: `Goal alone: ${g.id}`, goals: [g.id], expect: { verdict: REPAIRED_ALONE.has(g.id) ? "repaired" : "passed" } })),
];

/** Fills an empty database with the profile, AI switched on and consent given (stubbed or approved-live, never both). */
export async function seed(db: ReturnType<typeof openDb>, g: Golden) {
  const now = Date.now();
  await setSetting(db, "ai.enabled" as never, true as never);
  await setSetting(db, "ai.consent.openrouter" as never, true as never);
  db.insert(profile)
    .values({
      ...newRow(now),
      id: "me",
      name: "Eval",
      birthYear: 1990,
      goals: g.goals,
      equipment: ["dumbbell", "band", "pool"],
      trainingDays: g.days,
      poolDays: [2, 6],
      sessionMinutes: g.minutes,
      experience: "some",
    })
    .run();
  for (const i of g.injuries)
    db.insert(injury).values({ ...newRow(now), id: i.id, bodyArea: i.bodyArea as never, side: "left", avoidAreas: [i.bodyArea] as never, status: i.status, stageId: i.stageId, irritability: "moderate" }).run();
}
