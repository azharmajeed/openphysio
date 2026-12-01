import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import * as s from "./schema.ts";
import { memDb } from "./testdb.ts";

const dir = fileURLToPath(new URL("../../drizzle/", import.meta.url));

/** A phone database exactly as v0.2 left it: migration 0000 applied and recorded, with user data. */
function v2Fixture() {
  const m = memDb();
  const journal = JSON.parse(readFileSync(`${dir}meta/_journal.json`, "utf8")) as {
    entries: { tag: string; when: number }[];
  };
  const first = journal.entries[0]!;
  for (const q of readFileSync(`${dir}${first.tag}.sql`, "utf8").split("--> statement-breakpoint"))
    m.sqlite.exec(q);
  m.sqlite.exec(
    `CREATE TABLE "__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)`,
  );
  m.sqlite.exec(
    `INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES ('v2', ${first.when})`,
  );
  m.sqlite.exec(`
    INSERT INTO profile (id, updated_at, name, goals) VALUES ('me', 5, 'A', '["jump","run"]');
    INSERT INTO injury (id, updated_at, body_area, description) VALUES ('i1', 5, 'knee', 'ouch');
    INSERT INTO planned_session (id, updated_at, date, type, title, items, status)
      VALUES ('p1', 5, '2026-01-01', 'gym', 'Lower', '[{"exerciseId":"x"}]', 'done'),
             ('p2', 6, '2026-01-02', 'run', 'Run', '[]', 'planned');
    INSERT INTO workout (id, updated_at, type, started_at) VALUES ('w1', 5, 'run', 1);
  `);
  return m;
}

test("v2 -> v3 keeps every row and marks existing sessions legacy", async () => {
  const { db, applyMigrations } = v2Fixture();
  await applyMigrations();

  const [me] = await db.select().from(s.profile);
  expect(me).toMatchObject({
    id: "me",
    goals: ["jump", "run"],
    path: "plan",
    aiDrafts: "rules",
    trainingDays: [],
  });
  const [inj] = await db.select().from(s.injury);
  expect(inj).toMatchObject({ id: "i1", description: "ouch", behaviour: [], stageId: null });
  const sessions = await db.select().from(s.plannedSession);
  expect(sessions.map((r) => [r.id, r.source, r.status, r.updatedAt]).sort()).toEqual([
    ["p1", "legacy", "done", 5],
    ["p2", "legacy", "planned", 6],
  ]);
  expect(sessions[0]!.reasons).toEqual([]);
  expect(await db.select().from(s.workout)).toHaveLength(1);
  console.log("v2 fixture migrated: 1 profile, 1 injury, 2 planned sessions, 1 workout kept");
});
