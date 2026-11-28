import { describe, expect, it } from "vitest";
import { changesLabel, isMissed } from "./planView";

describe("planView", () => {
  it("flags only past days with a planned session", () => {
    expect(isMissed("2026-11-01", "2026-11-05", [{ status: "planned" }])).toBe(true);
    expect(isMissed("2026-11-01", "2026-11-05", [{ status: "done" }])).toBe(false);
    expect(isMissed("2026-11-05", "2026-11-05", [{ status: "planned" }])).toBe(false);
    expect(isMissed("2026-11-01", "2026-11-05", [])).toBe(false);
  });
  it("pluralises the changes label", () => {
    expect(changesLabel(1)).toBe("1 change to your goals");
    expect(changesLabel(3)).toBe("3 changes to your goals");
  });
});
