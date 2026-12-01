import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import tokens from "../tokens.json" with { type: "json" };
import { contrast } from "./color.ts";
import { build, semantic } from "./gen.ts";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

describe("generated files", () => {
  it("match tokens.json (run pnpm --filter @openphysio/ui-tokens gen)", () => {
    const { css, ts } = build();
    expect(read("../../../apps/mobile/global.css")).toBe(css);
    expect(read("./tokens.ts")).toBe(ts);
  });
});

const TEXT_PAIRS = [
  ["ink", "chalk"],
  ["ink", "surface"],
  ["ink", "surface-2"],
  ["ink-2", "chalk"],
  ["ink-2", "surface"],
  ["on-tape", "tape"],
  ["stop", "chalk"],
  ["stop", "surface"],
  ["watch", "chalk"],
  ["watch", "surface"],
  ["good", "chalk"],
  ["good", "surface"],
] as const;

describe("WCAG AA contrast", () => {
  for (const mode of ["light", "dark"] as const) {
    const p = tokens.palette[mode];
    const c = semantic(mode) as Record<string, string>;
    it.each(TEXT_PAIRS)(`${mode}: %s on %s is at least 4.5:1`, (fg, bg) => {
      expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: every foreground variable reaches 4.5:1 on its surface`, () => {
      for (const k of ["foreground", "card-foreground", "popover-foreground", "primary-foreground", "secondary-foreground", "accent-foreground"]) {
        const bg = k === "foreground" ? "background" : k.replace("-foreground", "");
        expect(contrast(c[k]!, c[bg]!)).toBeGreaterThanOrEqual(4.5);
      }
    });
    it(`${mode}: rehab badge text (light ink) on skin is at least 4.5:1`, () => {
      expect(contrast(tokens.palette.light.ink, p.skin)).toBeGreaterThanOrEqual(4.5);
    });
    // Session-type colours are dots and bars, not text: 3:1 non-text rule (WCAG 1.4.11).
    it(`${mode}: session-type colours are at least 3:1 on background and card`, () => {
      for (const col of tokens.sessionType[mode]) {
        expect(contrast(col, c.background!)).toBeGreaterThanOrEqual(3);
        expect(contrast(col, c.card!)).toBeGreaterThanOrEqual(3);
      }
    });
  }
});
