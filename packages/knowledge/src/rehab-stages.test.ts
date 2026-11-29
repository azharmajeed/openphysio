import { expect, test } from "vitest";
import { allRecords } from "./index.ts";

// AC-6: during an active injury the plan keeps the strengthening the stage calls for.
test("every rehab stage protects at least one include", () => {
  const bare = allRecords.rehabStages.filter((r) => !r.include.some((i) => i.protected)).map((r) => r.id);
  expect(bare).toEqual([]);
});
