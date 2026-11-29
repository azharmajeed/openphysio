import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { appSetting } from "../db/schema.ts";
import defaults from "./defaults.json" with { type: "json" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = BaseSQLiteDatabase<any, any>;

export type SettingKey = keyof typeof defaults;
export type SettingValue<K extends SettingKey> = (typeof defaults)[K];

/** The user's value from app_setting, else the default from defaults.json (D-25). */
export async function getSetting<K extends SettingKey>(db: Db, key: K): Promise<SettingValue<K>> {
  const [row] = await db.select().from(appSetting).where(eq(appSetting.id, key));
  return row && row.deletedAt === null ? (row.value as SettingValue<K>) : defaults[key];
}

/** Upsert with id = key. */
export async function setSetting<K extends SettingKey>(
  db: Db,
  key: K,
  value: SettingValue<K>,
  now = Date.now(),
): Promise<void> {
  const row = { id: key, key, value, updatedAt: now, deletedAt: null };
  await db.insert(appSetting).values(row).onConflictDoUpdate({ target: appSetting.id, set: row });
}
