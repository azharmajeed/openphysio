import { expect, test } from "vitest";
import { buildWeek } from "./weekDays.ts";

test("buildWeek gives 7 days, marks today and groups sessions", () => {
  const w = buildWeek("2026-11-23", "2026-11-25", [
    { date: "2026-11-23", type: "gym", status: "done" },
    { date: "2026-11-23", type: "run", status: "planned" },
    { date: "2026-12-01", type: "gym", status: "planned" },
  ]);
  expect(w.map((d) => d.date)).toEqual(["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"]);
  expect(w.filter((d) => d.isToday).map((d) => d.date)).toEqual(["2026-11-25"]);
  expect(w[0]!.sessions.length).toBe(2);
  expect(w[0]!.label).toBe("M");
  expect(w.flatMap((d) => d.sessions).length).toBe(2);
});
