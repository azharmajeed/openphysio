import { describe, expect, test } from "vitest";
import { GOLDEN } from "./profiles.ts";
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
    expect(results.find((r) => r.id === "ankle-recovering")!.citations.stripped).toHaveLength(3);
  });
  test("report covers every profile", () => {
    const md = report(results, "recorded");
    for (const g of GOLDEN) expect(md).toContain(`| ${g.id} |`);
  });
});
