import { composeWeek } from "@openphysio/core";
import { composeRecords } from "@openphysio/knowledge";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../src/db.ts";
import { buildPlanInput } from "../src/plan/context.ts";
import { GOLDEN, WEEK, seed } from "./profiles.ts";
import { report } from "./report.ts";
import { problems, runRecorded } from "./run.ts";

// The recorded AI eval suite (TP-005 13.2 layer 4): golden profiles through /api/plan/propose, no network.
describe("recorded eval suite", async () => {
  const results = await runRecorded();
  test.each(GOLDEN.map((g) => [g.id, g] as const))("%s meets its expectations", (id, g) => {
    expect(problems(g, results.find((r) => r.id === id)!)).toEqual([]);
  });
  test("the fixtures show an unsafe answer repaired and fabricated citations stripped", () => {
    expect(results.find((r) => r.id === "knee-early")).toMatchObject({ repairTurn: true, ok: true });
    expect(results.find((r) => r.id === "ankle-recovering")!.citations.stripped).toHaveLength(1);
  });
  test("report covers every profile", () => {
    const md = report(results, "recorded");
    for (const g of GOLDEN) expect(md).toContain(`| ${g.id} |`);
  });
  // C25: retrieval sends every dose record the composer picks, so the model sees and can cite them.
  test.each(GOLDEN.map((g) => [g.id, g] as const))("%s: the records sent include the composer's dose records", async (_id, g) => {
    const db = openDb(mkdtempSync(join(tmpdir(), "eval-")));
    await seed(db, g);
    const built = await buildPlanInput(db, { scope: "week", weekStart: WEEK }, Date.now());
    const draft = composeWeek({ weekStart: WEEK, ctx: built.ctx, goalIds: g.goals, records: composeRecords(), recordVersion: built.recordVersion }).proposal;
    const dose = draft.changes.flatMap((c) => (c.after ? c.after.items.flatMap((i) => i.reason.recordIds) : [])).filter((id) => id.startsWith("dose-"));
    expect(dose.length).toBeGreaterThan(0);
    expect(dose.filter((id) => !built.recordIds.includes(id))).toEqual([]);
  });
});
