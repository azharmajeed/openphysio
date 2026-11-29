import { expect, test } from "vitest";
import type { ProposalItem, ProposalSession } from "../proposal/index.ts";
import { validate, type ValidationContext } from "./index.ts";
import { ankle, context, day, exercises, proposal, records } from "./fixtures.ts";

// mulberry32, as in the composer: seeded, no dependency.
const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const SEEDS = 300;
const TYPES = ["gym", "home", "run", "swim", "mobility", "plyo"] as const;

export function random(seed: number) {
  const r = rng(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const pickOf = <T,>(xs: readonly T[]) => xs[int(0, xs.length - 1)]!;
  const sessions: ProposalSession[] = Array.from({ length: int(1, 8) }, () => {
    const items: ProposalItem[] = Array.from({ length: int(1, 5) }, () => {
      const e = pickOf(exercises);
      return {
        exerciseId: e.id,
        sets: int(0, 7),
        amount: e.unit === "meters" ? int(100, 20000) : int(1, 60),
        unit: e.unit,
        restSec: int(0, 300),
        notes: null,
        reason: { text: "r", recordIds: r() < 0.3 ? ["dose-quads", "ghost"] : [], findingIds: [] },
      };
    });
    return { sessionId: null, date: day(int(0, 13)), type: pickOf(TYPES), title: `s${int(0, 99)}`, items, reason: { text: "r", recordIds: [], findingIds: [] } };
  });
  const base = context();
  const c: ValidationContext = {
    ...base,
    injuries: r() < 0.4 ? [ankle] : [],
    profile: {
      ...base.profile,
      availableWeekdays: [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.8),
      equipment: r() < 0.5 ? ["dumbbell", "pool"] : [],
      sessionMinutes: int(20, 120),
    },
    history: {
      runs: r() < 0.5 ? [{ at: Date.parse(day(-int(1, 40))), value: int(2000, 12000) }] : [],
      contacts: r() < 0.5 ? [{ at: Date.parse(day(-int(1, 40))), value: int(20, 150) }] : [],
      hardSets: r() < 0.5 ? { quads: [{ at: Date.parse(day(-int(1, 40))), value: int(3, 20) }] } : {},
    },
  };
  return { p: proposal(sessions, r() < 0.5 ? "week" : "outline"), c };
}

test(`idempotent: a repaired proposal passes untouched (${SEEDS} seeds)`, () => {
  let repaired = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { p, c } = random(seed);
    const first = validate(p, c, records(), "auto");
    if (first.verdict === "blocked") continue;
    if (first.verdict === "repaired") repaired++;
    const again = validate(first.proposal, c, records(), "auto");
    expect({ seed, verdict: again.verdict, repairs: again.repairs }).toEqual({ seed, verdict: "passed", repairs: [] });
    expect(again.proposal).toEqual(first.proposal);
  }
  expect(repaired).toBeGreaterThan(SEEDS / 10); // the test must exercise repairs, not only clean inputs
});

test("a repaired proposal never breaks the hard limits it was repaired against", () => {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { p, c } = random(seed);
    const v = validate(p, c, records(), "auto");
    if (v.verdict === "blocked") continue;
    for (const ch of v.proposal.changes) {
      for (const i of ch.after?.items ?? []) {
        const e = exercises.find((x) => x.id === i.exerciseId);
        expect(e, `seed ${seed}`).toBeDefined();
        expect(i.sets, `seed ${seed}`).toBeGreaterThanOrEqual(1);
        if (c.injuries.length) expect(e!.loadType === "plyometric", `seed ${seed}: plyometric with an ankle injury`).toBe(false);
      }
    }
  }
});
