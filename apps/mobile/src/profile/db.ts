import { injury, newRow, profile, weightEntry, type BodyArea, type Experience, type Irritability, type Sex, type Side } from "@openphysio/core";
import { desc, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { today } from "./model";

export type Profile = typeof profile.$inferSelect;
export type Injury = typeof injury.$inferSelect;

const blank = (): Profile => ({
  id: "me",
  updatedAt: 0,
  deletedAt: null,
  name: "",
  birthYear: null,
  sex: null,
  heightCm: null,
  goals: [],
  equipment: [],
  sports: [],
  poolDays: [],
  units: "metric",
  trainingDays: [],
  sessionMinutes: null,
  experience: null,
  path: "plan",
  aiDrafts: "rules",
});

export async function loadProfile(): Promise<{ profile: Profile; weightKg: number | null; injuries: Injury[] }> {
  const [p] = await db.select().from(profile).limit(1);
  const [w] = await db.select().from(weightEntry).where(isNull(weightEntry.deletedAt)).orderBy(desc(weightEntry.date), desc(weightEntry.updatedAt)).limit(1);
  const injuries = await db.select().from(injury).where(isNull(injury.deletedAt)).orderBy(injury.updatedAt);
  return { profile: p ?? blank(), weightKg: w?.kg ?? null, injuries };
}

export async function profileExists(): Promise<boolean> {
  return (await db.select({ id: profile.id }).from(profile).limit(1)).length > 0;
}

type Patch = Partial<Pick<Profile, "name" | "birthYear" | "sex" | "heightCm" | "goals" | "equipment" | "poolDays" | "trainingDays" | "sessionMinutes" | "experience" | "path">>;

/** Saves the fields changed (creates the single profile row if there is none yet). */
export async function saveProfile(patch: Patch) {
  const [p] = await db.select().from(profile).limit(1);
  const row = { ...(p ?? blank()), ...patch, updatedAt: Date.now() };
  await db.insert(profile).values(row).onConflictDoUpdate({ target: profile.id, set: row });
}

/** A weight entry is added only when the weight changed. */
export async function saveWeight(kg: number, previous: number | null) {
  if (kg !== previous) await db.insert(weightEntry).values({ ...newRow(), date: today(), kg });
}

export type InjuryDraft = {
  id?: string;
  bodyArea: BodyArea;
  side: Side | null;
  injuryType: string | null;
  stageId: string | null;
  irritability: Irritability | null;
  behaviour: string[];
  status: Injury["status"];
};

/** Insert (area chosen then, avoid areas start as that area) or update one injury; the area and avoid areas of an existing one are not touched. */
export async function saveInjury(d: InjuryDraft) {
  const now = Date.now();
  const { id, bodyArea, ...fields } = d;
  if (id) await db.update(injury).set({ ...fields, updatedAt: now }).where(eq(injury.id, id));
  else await db.insert(injury).values({ ...newRow(now), ...fields, bodyArea, avoidAreas: [bodyArea], source: "manual", startedOn: today(now) });
}

export async function removeInjury(id: string) {
  const now = Date.now();
  await db.update(injury).set({ deletedAt: now, updatedAt: now }).where(eq(injury.id, id));
}

export type { Experience, Sex };
