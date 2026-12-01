import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { migrate } from "drizzle-orm/sqlite-proxy/migrator";

/** Test helper: node:sqlite behind drizzle's sqlite-proxy (same SQL as expo-sqlite), no native build. */
export function memDb() {
  const sqlite = new DatabaseSync(":memory:");
  const db = drizzle(
    async (sql, params, method) => {
      const stmt = sqlite.prepare(sql);
      stmt.setReturnArrays(true);
      const rows = (method === "run"
        ? (stmt.run(...params), [])
        : stmt.all(...params)) as unknown as unknown[][];
      return { rows: method === "get" ? (rows[0] ?? []) : rows };
    },
  );
  const applyMigrations = async () =>
    migrate(
      db,
      async (queries) => {
        sqlite.exec("BEGIN");
        for (const q of queries) sqlite.exec(q);
        sqlite.exec("COMMIT");
      },
      { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) },
    );
  return { db, sqlite, applyMigrations };
}
