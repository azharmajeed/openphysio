import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { sql } from "drizzle-orm";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Migrations come from @openphysio/core (T02). No-op until that folder exists.
const coreMigrations = fileURLToPath(new URL("../../../packages/core/drizzle", import.meta.url));

// Server-only tables (TP-005 section 11). Not in core's schema, so they never reach the phone:
// they are not in syncedTables and the sync routes only know syncedTables.
export const aiUsage = sqliteTable("ai_usage", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  at: integer("at").notNull(),
  feature: text("feature").notNull(),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  tokensIn: integer("tokens_in").notNull().default(0),
  tokensOut: integer("tokens_out").notNull().default(0),
  costUsd: real("cost_usd").notNull().default(0),
  minutes: real("minutes"),
});

export const providerKey = sqliteTable("provider_key", {
  provider: text("provider").primaryKey(),
  baseUrl: text("base_url"),
  /** Encrypted with PROVIDER_KEY_SECRET (S27); never returned by any route. */
  encryptedKey: text("encrypted_key").notNull(),
  lastFour: text("last_four").notNull(),
  models: text("models", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
  priceOverrides: text("price_overrides", { mode: "json" })
    .$type<Record<string, number>>()
    .notNull()
    .default({}),
});

export function ensureServerTables(db: BetterSQLite3Database) {
  db.run(sql`create table if not exists ai_usage (
    id integer primary key autoincrement, at integer not null, feature text not null,
    provider text not null, model text not null, tokens_in integer not null default 0,
    tokens_out integer not null default 0, cost_usd real not null default 0, minutes real)`);
  db.run(sql`create table if not exists provider_key (
    provider text primary key, base_url text, encrypted_key text not null, last_four text not null,
    models text not null default '{}', price_overrides text not null default '{}')`);
}

export function openDb(dataDir: string, migrationsFolder = coreMigrations) {
  mkdirSync(dataDir, { recursive: true });
  const sqlite = new Database(join(dataDir, "openphysio.sqlite"));
  sqlite.pragma("journal_mode = WAL");
  const db = drizzle(sqlite);
  if (existsSync(join(migrationsFolder, "meta", "_journal.json")))
    migrate(db, { migrationsFolder });
  ensureServerTables(db);
  return db;
}
