import { describe, expect, it } from "vitest";
import { criterionText, diffPlans, move, noChange, stagesFor, toggle } from "./model.ts";

const s = (date: string, title: string, items: unknown[] = []) => ({ date, type: "gym" as const, title, items: items as never });

describe("profile model", () => {
  it("moves within bounds and toggles", () => {
    expect(move(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(move(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(toggle([1, 2], 2)).toEqual([1]);
    expect(toggle([1], 3)).toEqual([1, 3]);
  });

  it("offers ordered stages with criteria for a knee", () => {
    const st = stagesFor("knee", null);
    expect(st.length).toBeGreaterThan(1);
    expect(st.map((x) => x.order)).toEqual([...st.map((x) => x.order)].sort((a, b) => a - b));
    expect(st.flatMap((x) => x.progressCriteria).map((c) => criterionText(c)).every((t) => t.length > 0)).toBe(true);
    expect(stagesFor("neck", null).every((x) => x.scope.bodyArea === "neck")).toBe(true);
  });

  it("diffs added, removed, moved and changed", () => {
    const before = [s("2026-01-05", "Legs"), s("2026-01-06", "Upper", ["x"]), s("2026-01-07", "Core")];
    const after = [s("2026-01-05", "Legs"), s("2026-01-06", "Upper", ["y"]), s("2026-01-09", "Core"), s("2026-01-08", "Swim")];
    const d = diffPlans(before, after);
    expect(d.changed.map((x) => x.title)).toEqual(["Upper"]);
    expect(d.moved.map((m) => [m.from.date, m.to.date])).toEqual([["2026-01-07", "2026-01-09"]]);
    expect(d.added.map((x) => x.title)).toEqual(["Swim"]);
    expect(d.removed).toEqual([]);
    expect(noChange(diffPlans(before, before))).toBe(true);
  });
});
