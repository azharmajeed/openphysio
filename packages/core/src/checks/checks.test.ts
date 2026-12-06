import { describe, expect, test } from "vitest";
import realPain from "../../../knowledge/data/pain-models/all.json" with { type: "json" };
import realProgression from "../../../knowledge/data/progression-rules/all.json" with { type: "json" };
import realRetest from "../../../knowledge/data/retest-rules/strength-capacity.json" with { type: "json" };
import { adaptNextWeek } from "../plan/adapt.ts";
import { applyMorningCheck, dueMorningChecks, morningContextFromOutcome, injuriesInFlare, retestDue, scheduleMorningChecks, type MorningCheckLike } from "./index.ts";
import { painModel, progression, retestRule } from "./fixtures.ts";

const H = 3_600_000;
const D = 24 * H;
const NOW = Date.parse("2026-11-17T08:00:00Z");
const knee = { id: "i1", status: "active", bodyArea: "knee" };
const session = (id: string, hoursAgo: number, areas = ["knee"]) => ({ id, endedAt: NOW - hoursAgo * H, areas });
const check = (o: Partial<MorningCheckLike> = {}): MorningCheckLike => ({ injuryId: "i1", sessionId: "s0", dueAt: NOW - H, answer: null, at: null, ...o });
const sched = (o: Partial<Parameters<typeof scheduleMorningChecks>[0]> = {}) =>
  scheduleMorningChecks({ now: NOW, injuries: [knee], sessions: [], checks: [], model: painModel, ...o });

describe("scheduleMorningChecks", () => {
  test("never without an active injury", () => {
    const sessions = [session("s1", 11), session("s2", 12, ["ankle"])];
    expect(sched({ injuries: [], sessions })).toEqual([]);
    for (const status of ["recovering", "resolved"]) expect(sched({ injuries: [{ ...knee, status }], sessions })).toEqual([]);
    expect(sched({ injuries: [{ ...knee, deletedAt: 1 }], sessions })).toEqual([]);
    // flare history does not matter once the injury is not active
    const flare = [check({ answer: "flare", at: NOW - D })];
    expect(sched({ injuries: [{ ...knee, status: "resolved" }], checks: flare })).toEqual([]);
    expect(dueMorningChecks([check()], [], NOW, painModel)).toEqual([]);
  });

  test("one check after a session that loaded the injured area, at the record's hours", () => {
    const out = sched({ sessions: [session("s1", 11), session("s2", 11, ["ankle"])] });
    expect(out).toEqual([{ injuryId: "i1", sessionId: "s1", dueAt: NOW - 11 * H + 10 * H }]);
  });

  test("not twice, and not once the window has closed", () => {
    expect(sched({ sessions: [session("s1", 11)], checks: [check({ sessionId: "s1" })] })).toEqual([]);
    expect(sched({ sessions: [session("s1", 15)] })).toEqual([]);
  });

  test("daily in a flare, once at a time", () => {
    const flare = check({ answer: "flare", at: NOW - 20 * H, dueAt: NOW - 20 * H });
    expect(injuriesInFlare([flare], [knee])).toEqual(["i1"]);
    expect(sched({ checks: [flare] })).toEqual([{ injuryId: "i1", sessionId: null, dueAt: NOW - 20 * H + D }]);
    expect(sched({ checks: [flare, check({ sessionId: null, dueAt: NOW + 4 * H })] })).toEqual([]);
    expect(injuriesInFlare([flare, check({ answer: "settled", at: NOW - H })], [knee])).toEqual([]);
  });
});

describe("dueMorningChecks", () => {
  test("only unanswered, past due, inside the window", () => {
    const cs = [check({ sessionId: "a" }), check({ sessionId: "b", dueAt: NOW + H }), check({ sessionId: "c", dueAt: NOW - 5 * H }), check({ sessionId: "d", answer: "settled", at: NOW })];
    expect(dueMorningChecks(cs, [knee], NOW, painModel).map((c) => c.sessionId)).toEqual(["a"]);
  });
});

describe("morningContextFromOutcome", () => {
  test("agrees with applyMorningCheck for every outcome", () => {
    const reading = { settled: [1, 0], same: [10, 10], worse: [1, 3], flare: [0, 9] } as const;
    for (const [outcome, [painBefore, painNow]] of Object.entries(reading))
      expect(morningContextFromOutcome(outcome as never, knee, painModel)).toEqual(applyMorningCheck({ check: check(), painBefore: painBefore!, painNow: painNow!, now: NOW }, painModel).context);
  });
  test("takes factors from the record, not the outcome alone", () => {
    expect(morningContextFromOutcome("flare", knee, { ...painModel, flare: { ...painModel.flare, stepBackSets: 2 } })).toMatchObject({ injuryId: "i1", outcome: "flare", stepBackSets: 2, protectedOnly: true, holdProgress: true });
    expect(morningContextFromOutcome("same", knee, painModel)).toMatchObject({ stepBackSets: 0, holdProgress: false, protectedOnly: false, retestAfterSettling: false });
  });
});

describe("applyMorningCheck", () => {
  const apply = (painBefore: number, painNow: number) => applyMorningCheck({ check: check(), painBefore, painNow, now: NOW }, painModel);
  test("settled changes nothing", () => expect(apply(2, 1).context).toMatchObject({ outcome: "settled", stepBackSets: 0, holdProgress: false }));
  test("worse holds progress", () => expect(apply(1, 3).context).toMatchObject({ outcome: "worse", stepBackSets: 0, holdProgress: true }));
  test("flare takes the record's load factor and asks for a re-test", () => {
    const r = apply(1, 5);
    expect(r.patch).toEqual({ answer: "flare", at: NOW });
    expect(r.context).toMatchObject({ outcome: "flare", stepBackSets: painModel.flare.stepBackSets, protectedOnly: true, retestAfterSettling: true });
  });
});

describe("retestDue", () => {
  const done = NOW - 5 * 7 * D;
  const r = (o: Partial<Parameters<typeof retestDue>[0]> = {}) =>
    retestDue({ now: NOW, rule: retestRule, assessments: [{ completedAt: done }], checks: [], injuries: [knee], ...o });
  test("never before an assessment", () => expect(r({ assessments: [] }).due).toBe(false));
  test("not before the cadence, due after it", () => {
    expect(r({ assessments: [{ completedAt: NOW - 3 * 7 * D }] }).due).toBe(false);
    expect(r()).toMatchObject({ due: true, reason: "cadence" });
  });
  test("a settled flare since the last assessment offers it early", () => {
    const recent = [{ completedAt: NOW - 2 * 7 * D }];
    const flare = check({ answer: "flare", at: NOW - 3 * D });
    expect(r({ assessments: recent, checks: [flare] }).due).toBe(false);
    expect(r({ assessments: recent, checks: [flare, check({ answer: "settled", at: NOW - D })] })).toMatchObject({ due: true, reason: "flare" });
    expect(r({ assessments: recent, checks: [flare, check({ answer: "same", at: NOW - D })] }).due).toBe(false);
  });
  test("a new injury since the last assessment offers the full assessment, before the cadence (record onNewInjury)", () => {
    const recent = [{ completedAt: NOW - 2 * 7 * D }];
    const fresh = { ...knee, id: "i2", reportedAt: NOW - D };
    expect(r({ assessments: recent, injuries: [knee, fresh] })).toEqual({ due: true, scope: "full", reason: "new-injury", injuryIds: ["i2"] });
    // past the cadence too: the full assessment covers the short re-test
    expect(r({ injuries: [fresh] })).toMatchObject({ scope: "full", reason: "new-injury" });
    // an injury reported before the last assessment, or a deleted one, does not count
    expect(r({ assessments: recent, injuries: [{ ...fresh, reportedAt: NOW - 3 * 7 * D }] }).due).toBe(false);
    expect(r({ assessments: recent, injuries: [{ ...fresh, deletedAt: NOW }] }).due).toBe(false);
    // the record switches it off
    expect(r({ assessments: recent, injuries: [fresh], rule: { ...retestRule, onNewInjury: false } }).due).toBe(false);
  });
  test("a flare before the last assessment does not count", () => {
    const flare = check({ answer: "flare", at: NOW - 20 * D });
    expect(r({ assessments: [{ completedAt: NOW - 2 * D }], checks: [flare, check({ answer: "settled", at: NOW - 19 * D })] }).due).toBe(false);
  });
});

describe("shipped records", () => {
  test("fixtures match the real K24, K27 and K29b records", () => {
    const pick = <T extends object>(real: T, keys: (keyof T)[]) => Object.fromEntries(keys.map((k) => [k, real[k]]));
    expect(pick(realPain[0]!, ["bands", "nextMorning", "flare"])).toEqual({ bands: painModel.bands, nextMorning: painModel.nextMorning, flare: painModel.flare });
    expect(pick(realProgression[0]!, ["progress", "regress", "steps", "readiness", "readinessWindow", "weeklyReview"])).toEqual({ progress: progression.progress, regress: progression.regress, steps: progression.steps, readiness: progression.readiness, readinessWindow: progression.readinessWindow, weeklyReview: progression.weeklyReview });
    expect(pick(realRetest[0]!, ["cadenceWeeks", "onFlare", "onNewInjury"])).toEqual({ cadenceWeeks: retestRule.cadenceWeeks, onFlare: retestRule.onFlare, onNewInjury: retestRule.onNewInjury });
  });

  test("adaptation runs on the real records", () => {
    const row = (id: string, date: string, status: string, sets = 3) =>
      ({ id, date, status, type: "gym", title: id, warmup: [], items: [{ exerciseId: "goblet_squat", block: "b", sets, amount: 10, unit: "reps", restSec: 60, notes: "", muscles: ["quads"] }], updatedAt: 1, deletedAt: null }) as never;
    const r = adaptNextWeek({
      block: [row("a", "2026-11-09", "done"), row("b", "2026-11-11", "done"), row("n", "2026-11-16", "planned")],
      logs: Array.from({ length: 3 }, () => ({ exerciseId: "goblet_squat", rpe: 9.5, at: NOW })),
      pain: [], recovery: [], exercises: [{ id: "goblet_squat", loads: [], regressionId: undefined, primaryMuscles: ["quads"], unit: "reps" } as never],
      history: { runs: [], plyoContacts: [], hardSetsByMuscle: {} },
      now: Date.parse("2026-11-15T12:00:00Z"),
      rules: { progression: realProgression[0] as never, painModel: realPain[0] as never, loadLimits: [] },
    });
    expect(r.changes.find((c) => c.kind === "lower_intensity")).toMatchObject({ grade: "C" });
    expect(r.sessions[0]!.items[0]!.sets).toBe(2);
  });
});
