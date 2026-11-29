import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  collectChanges,
  injury,
  newRow,
  plannedSession,
  syncedTables,
  syncOnce,
  weightEntry,
  type SyncCursor,
} from "@openphysio/core";
import { v3Rows } from "../../../packages/core/src/sync/v3rows.ts";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { expect, test } from "vitest";
import { createApp } from "./app.ts";
import { aiUsage, ensureServerTables, providerKey } from "./db.ts";

const migrationsFolder = fileURLToPath(new URL("../../../packages/core/drizzle", import.meta.url));
const mem = () => {
  const db = drizzle(new Database(":memory:"));
  migrate(db, { migrationsFolder });
  return db;
};

function setup() {
  const server = mem();
  const app = createApp({ token: "t", db: server });
  const f = ((url: string, init?: RequestInit) =>
    app.request(url, init)) as unknown as typeof fetch;
  const device = () => {
    const db = mem();
    let cursor: SyncCursor | undefined;
    return {
      db,
      sync: async (token = "t") => {
        cursor = await syncOnce({ db, baseUrl: "", token, fetch: f, cursor });
      },
    };
  };
  return { server, device };
}

const weight = (id: string, kg: number, updatedAt: number, deletedAt: number | null = null) => ({
  id,
  date: "2026-01-01",
  kg,
  updatedAt,
  deletedAt,
});
const kgOf = async (db: ReturnType<typeof mem>, id: string) =>
  (await db.select().from(weightEntry).where(eq(weightEntry.id, id)))[0];

test("offline edits on both sides converge and reach a third device", async () => {
  const { device } = setup();
  const a = device();
  const b = device();
  const inj = { ...newRow(100), bodyArea: "knee" as const, description: "x" };
  await a.db.insert(injury).values(inj);
  await a.db.insert(weightEntry).values(weight("w1", 80, 100));
  await b.db.insert(weightEntry).values(weight("w2", 81, 50)); // older than a's cursor
  await a.sync();
  await b.sync();
  await a.sync();
  for (const d of [a, b]) {
    expect((await d.db.select().from(weightEntry)).map((r) => r.id).sort()).toEqual(["w1", "w2"]);
    expect((await d.db.select().from(injury))[0]).toMatchObject({ id: inj.id, bodyArea: "knee" });
  }
});

test("deletes propagate as tombstones", async () => {
  const { device } = setup();
  const a = device();
  const b = device();
  await a.db.insert(weightEntry).values(weight("w", 80, 100));
  await a.sync();
  await b.sync();
  await b.db
    .update(weightEntry)
    .set({ deletedAt: 200, updatedAt: 200 })
    .where(eq(weightEntry.id, "w"));
  await b.sync();
  await a.sync();
  expect((await kgOf(a.db, "w"))?.deletedAt).toBe(200);
});

test("same-row conflict resolves to newest updatedAt regardless of sync order", async () => {
  const { device } = setup();
  const a = device();
  const b = device();
  await a.db.insert(weightEntry).values(weight("w", 80, 100));
  await a.sync();
  await b.sync();
  await a.db.update(weightEntry).set({ kg: 70, updatedAt: 300 }).where(eq(weightEntry.id, "w"));
  await b.db.update(weightEntry).set({ kg: 90, updatedAt: 200 }).where(eq(weightEntry.id, "w"));
  await a.sync(); // newer pushed first
  await b.sync(); // older must lose
  await a.sync();
  expect((await kgOf(a.db, "w"))?.kg).toBe(70);
  expect((await kgOf(b.db, "w"))?.kg).toBe(70);
});

test("sync_state is never collected; api needs auth", async () => {
  const { device } = setup();
  const a = device();
  expect(Object.keys(await collectChanges(a.db, 0))).toEqual([]);
  await expect(a.sync("wrong")).rejects.toThrow(/401/);
});

test("every v3 table round-trips phone -> server -> second phone; server-only tables stay home", async () => {
  const { server, device } = setup();
  ensureServerTables(server);
  const a = device();
  const b = device();
  for (const [name, row] of Object.entries(v3Rows))
    await a.db.insert(syncedTables[name as keyof typeof syncedTables]).values(row as never);
  const SECRET = "sk-secret-0123456789";
  server
    .insert(providerKey)
    .values({ provider: "openai", encryptedKey: SECRET, lastFour: "6789" })
    .run();
  server
    .insert(aiUsage)
    .values({ at: 1, feature: "plan", provider: "openai", model: "m", costUsd: 0.1 })
    .run();

  const payloads: string[] = [];
  const app = createApp({ token: "t", db: server });
  const spy = (async (url: string, init?: RequestInit) => {
    const res = await app.request(url, init);
    payloads.push(await res.clone().text(), String(init?.body ?? ""));
    return res;
  }) as unknown as typeof fetch;
  await syncOnce({ db: a.db, baseUrl: "", token: "t", fetch: spy });
  const cur = await syncOnce({ db: b.db, baseUrl: "", token: "t", fetch: spy });
  expect(cur.pull).toBeGreaterThan(0);

  for (const [name, row] of Object.entries(v3Rows)) {
    const t = syncedTables[name as keyof typeof syncedTables];
    for (const db of [server, b.db]) {
      const [got] = (await db
        .select()
        .from(t)
        .where(eq(t.id, row.id as string))) as Record<string, unknown>[];
      expect(got, `${name} on ${db === server ? "server" : "phone b"}`).toMatchObject(row);
    }
  }
  expect(Object.keys(syncedTables)).not.toContain("provider_key");
  expect(Object.keys(syncedTables)).not.toContain("ai_usage");
  expect(payloads.join("\n")).not.toContain(SECRET);
  expect(JSON.stringify(await collectChanges(b.db, 0))).not.toContain(SECRET);
  // a phone cannot push into server-only tables either
  const res = await app.request("/api/sync/push", {
    method: "POST",
    headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
    body: JSON.stringify({ provider_key: [{ id: "x", updatedAt: 1 }] }),
  });
  expect(res.status).toBe(400);
});

test("server upgrades a v2 database in place and keeps its rows", () => {
  const sqlite = new Database(":memory:");
  const dir = migrationsFolder + "/";
  const journal = JSON.parse(readFileSync(`${dir}meta/_journal.json`, "utf8")) as {
    entries: { tag: string; when: number }[];
  };
  const first = journal.entries[0]!;
  for (const q of readFileSync(`${dir}${first.tag}.sql`, "utf8").split("--> statement-breakpoint"))
    sqlite.exec(q);
  sqlite.exec(
    `CREATE TABLE "__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)`,
  );
  sqlite.exec(`INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES ('v2', ${first.when})`);
  sqlite.exec(
    `INSERT INTO planned_session (id, updated_at, date, type, title) VALUES ('p1', 5, '2026-01-01', 'gym', 'L')`,
  );
  sqlite.exec(
    `INSERT INTO weight_entry (id, updated_at, date, kg) VALUES ('w1', 5, '2026-01-01', 80)`,
  );
  const db = drizzle(sqlite);
  migrate(db, { migrationsFolder });
  expect(db.select().from(plannedSession).all()).toMatchObject([{ id: "p1", source: "legacy" }]);
  expect(db.select().from(weightEntry).all()).toHaveLength(1);
});
