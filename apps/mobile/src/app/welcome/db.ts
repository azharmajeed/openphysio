import { injury, newRow, profile, type BodyArea, type ProfilePath, type Side } from "@openphysio/core";
import { db } from "../../db";
import { emptyForm, formToRows, today } from "../../lib/intake";

/** Saves the chosen path (creates the profile row if there is none yet); nothing else about the profile changes. */
export async function setPath(path: ProfilePath) {
  const row = { ...formToRows(emptyForm()).profileRow, path };
  await db.insert(profile).values(row).onConflictDoUpdate({ target: profile.id, set: { path } });
}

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
