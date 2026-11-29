import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import { legacyMagicNumberFiles, magicNumberRules } from "../eslint.config.js";

const bad = "const LIMIT = 5;\nexport const ratio = (x: number) => x * 1.1;\nexport const days = [0, 1, 2];\n";
const ok = "const ZERO = 0;\nconst ONE = 1;\nexport const f = (x: number) => x + ONE - ZERO + -1;\n";
const RULES = ["no-magic-numbers", "no-restricted-syntax"];
const errors = (r) => r[0].messages.filter((m) => RULES.includes(m.ruleId));
const SLOW = 60_000; // building the ESLint config is slow on a busy machine

describe("D-23 guard: no plan numbers in core logic folders (TP-005 1.4)", () => {
  it("fails named constants, inline numbers and number lists in guarded folders", async () => {
    const e = new ESLint();
    for (const dir of ["validate", "compose", "plan", "safety"]) {
      const r = await e.lintText(bad, { filePath: `packages/core/src/${dir}/fixture.ts` });
      expect(errors(r).map((m) => m.ruleId).sort()).toEqual(["no-magic-numbers", "no-magic-numbers", "no-restricted-syntax"]);
    }
  }, SLOW);

  it("allows 0, 1 and -1, and numbers outside the guarded folders or in tests", async () => {
    const e = new ESLint();
    expect(errors(await e.lintText(ok, { filePath: "packages/core/src/validate/fixture.ts" }))).toHaveLength(0);
    expect(errors(await e.lintText(bad, { filePath: "packages/core/src/units.ts" }))).toHaveLength(0);
    expect(errors(await e.lintText(bad, { filePath: "packages/core/src/validate/x.test.ts" }))).toHaveLength(0);
  }, SLOW);

  // The legacy list can only shrink: a listed file with no violations left must be removed.
  it.each(legacyMagicNumberFiles)("legacy %s still has violations", async (file) => {
    const e = new ESLint({ overrideConfig: [{ files: ["**/*.ts"], rules: magicNumberRules }] });
    expect(errors(await e.lintFiles([file])).length).toBeGreaterThan(0);
  }, SLOW);
});
