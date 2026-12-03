import { injury, newRow, profile, type BodyArea, type ProfilePath, type Side } from "@openphysio/core";
import { db } from "../../db";
import { saveProfile } from "../../profile/db";
import { today } from "../../profile/model";

/** Saves the chosen path (creates the profile row if there is none yet); nothing else about the profile changes. */
export const setPath = (path: ProfilePath) => saveProfile({ path });

/** One optional injury record from "Anything hurting?". The 0-10 score goes into the description (the table has no score column). */
export async function saveHurting(area: BodyArea, side: Side | null, pain: number | null) {
  await db.insert(injury).values({
    ...newRow(),
    bodyArea: area,
    side,
    description: pain === null ? "" : `Pain now ${pain}/10`,
    avoidAreas: [area],
    status: "active",
    startedOn: today(),
    source: "manual",
  });
}

export async function getPath(): Promise<ProfilePath> {
  const [p] = await db.select({ path: profile.path }).from(profile).limit(1);
  return p?.path ?? "plan";
}
