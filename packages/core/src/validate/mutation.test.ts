// TP-005 1.4 guard: every limit the validator enforces comes from a record. For each limit type, change the record's
// number and the verdict or the repaired proposal must change with it. A limit hard-coded in code would not move.
import { describe, expect, test } from "vitest";
import type { PlanProposal } from "../proposal/index.ts";
import { validate, type ValidationContext, type ValidatorRecords } from "./index.ts";
import { ankle, context, day, gym, item, proposal, records, session, type Fixture } from "./fixtures.ts";

type Case = { name: string; p: PlanProposal; c?: ValidationContext; change: (r: Fixture) => void };
const at = (n: number) => Date.parse(day(n));
const big = { runs: [{ at: at(-1), value: 100000 }], contacts: [{ at: at(-1), value: 1000 }], hardSets: { quads: [{ at: at(-1), value: 100 }] } };
const rec = <T extends { id: string }>(list: T[], id: string) => list.find((x) => x.id === id)!;
const runs = (n: number) => proposal([session(day(0), [item("run", { amount: n })], "run")]);
const week = (n: number) => proposal(Array.from({ length: n }, (_x, i) => gym(day(i))));
const plyo = (n = 1) => proposal(Array.from({ length: n }, (_x, i) => session(day(i * 2), [item("jump", { sets: 3, amount: 10 })], "plyo")));
const quads = () => proposal([session(day(0), [item("warm"), item("goblet", { sets: 4 }), item("boxsquat", { sets: 4 })])]);

const cases: Case[] = [
  { name: "run weekly max", p: proposal([session(day(0), [item("run", { amount: 12000 })], "run"), session(day(2), [item("run", { amount: 12000 })], "run")]), c: context({ history: big }), change: (r) => (rec(r.loadLimits, "ll-run").weeklyMax!.max = 40) },
  { name: "run spike ratio", p: runs(15000), c: context({ history: { ...big, runs: [{ at: at(-3), value: 8000 }] } }), change: (r) => (rec(r.loadLimits, "ll-run").spike!.maxRatio = 1.5) },
  { name: "run spike window", p: runs(15000), c: context({ history: { ...big, runs: [{ at: at(-40), value: 15000 }] } }), change: (r) => (rec(r.loadLimits, "ll-run").spike!.windowDays = 60) },
  { name: "run starter", p: runs(9000), change: (r) => (rec(r.loadLimits, "ll-run").starter!.min = 9) },
  {
    name: "run deload factor",
    p: runs(15000),
    c: context({ weekAnchor: day(-14), history: big }),
    change: (r) => (rec(r.loadLimits, "ll-run").deload = { blockWeeks: 4, week: 3, factor: 0.5 }),
  },
  { name: "contacts weekly max", p: plyo(4), c: context({ history: big }), change: (r) => (rec(r.loadLimits, "ll-contacts").weeklyMax!.max = 400) },
  { name: "contacts spike ratio", p: plyo(), c: context({ history: { ...big, contacts: [{ at: at(-2), value: 20 }] } }), change: (r) => (rec(r.loadLimits, "ll-contacts").spike!.maxRatio = 3) },
  { name: "contacts starter", p: plyo(), change: (r) => (rec(r.loadLimits, "ll-contacts").starter!.min = 40) },
  { name: "hard sets weekly max", p: proposal([0, 2, 4, 6].map((n) => gym(day(n), item("goblet", { sets: 4 })))), c: context({ history: big }), change: (r) => (rec(r.loadLimits, "ll-sets").weeklyMax!.max = 20) },
  { name: "hard sets spike ratio", p: quads(), c: context({ history: { ...big, hardSets: { quads: [{ at: at(-2), value: 5 }] } } }), change: (r) => (rec(r.loadLimits, "ll-sets").spike!.maxRatio = 2) },
  { name: "hard sets starter", p: quads(), change: (r) => (rec(r.loadLimits, "ll-sets").starter!.min = 8) },
  { name: "hard sessions a week", p: week(6), change: (r) => (rec(r.loadLimits, "ll-hard").weeklyMax!.max = 6) },
  { name: "hard sessions a week while injured", p: proposal([0, 1, 2, 3, 4].map((n) => gym(day(n), item("bear")))), c: context({ injuries: [{ ...ankle, stageId: null }] }), change: (r) => (rec(r.loadLimits, "ll-hard-injured").weeklyMax!.max = 5) },
  { name: "rest days a week", p: proposal([0, 1, 2, 3, 4, 5, 6].map((n) => session(day(n), [item("warm")], "mobility"))), change: (r) => (rec(r.loadLimits, "ll-rest").weeklyMin!.min = 0) },
  { name: "dose sets max", p: proposal([gym(day(0), item("goblet", { sets: 5 }))]), change: (r) => (rec(r.doseGuidelines, "dose-quads").sets.max = 5) },
  { name: "dose sets min", p: proposal([gym(day(0), item("goblet", { sets: 2 }))]), change: (r) => (rec(r.doseGuidelines, "dose-quads").sets.min = 3) },
  { name: "dose reps max", p: proposal([gym(day(0), item("goblet", { amount: 12 }))]), change: (r) => (rec(r.doseGuidelines, "dose-quads").work.reps!.max = 10) },
  { name: "dose reps min", p: proposal([gym(day(0), item("goblet", { amount: 8 }))]), change: (r) => (rec(r.doseGuidelines, "dose-quads").work.reps!.min = 10) },
  { name: "dose rest max", p: proposal([gym(day(0), item("goblet", { restSec: 100 }))]), change: (r) => (rec(r.doseGuidelines, "dose-quads").restBetweenSets!.max = 90) },
  { name: "dose rest min", p: proposal([gym(day(0), item("goblet", { restSec: 70 }))]), change: (r) => (rec(r.doseGuidelines, "dose-quads").restBetweenSets!.min = 90) },
  { name: "dose time", p: proposal([session(day(0), [item("warm"), item("isocalf", { sets: 3, amount: 40, restSec: 40 })])]), change: (r) => (rec(r.doseGuidelines, "dose-iso-calf").work.time!.max = 35) },
  { name: "dose distance", p: proposal([session(day(0), [item("run", { amount: 5000 })], "run")]), c: context({ history: big }), change: (r) => (rec(r.doseGuidelines, "dose-run").work.distance!.max = 4000) },
  { name: "dose plyometric reps", p: plyo(), c: context({ history: big }), change: (r) => (rec(r.doseGuidelines, "dose-plyo").work.reps!.max = 8) },
  { name: "max sessions a day", p: proposal([session(day(0), [item("warm")], "mobility"), session(day(0), [item("warm")], "mobility")]), change: (r) => (rec(r.sessionRules, "sr-general").maxSessionsPerDay = 1) },
  {
    name: "max hard sessions a day",
    p: proposal([gym(day(0)), gym(day(0), item("row"))]),
    c: context({ profile: { ...context().profile, equipment: ["dumbbell"] } }),
    change: (r) => r.sessionRules.forEach((s) => (s.maxHardSessionsPerDay = 2)),
  },
  { name: "rest between hard sessions", p: proposal([gym(day(0)), gym(day(1))]), change: (r) => r.sessionRules.forEach((s) => (s.restBetweenHardSessions = { min: 48, max: 48, unit: "hours" })) },
  { name: "exercises a session", p: proposal([session(day(0), [item("warm"), item("goblet"), item("boxsquat"), item("bear")])]), change: (r) => (rec(r.sessionRules, "sr-gym").maxExercisesPerSession = 2) },
  { name: "session order", p: proposal([session(day(0), [item("warm"), item("bear"), item("goblet")])]), change: (r) => rec(r.sessionRules, "sr-gym").order.reverse() },
  { name: "warm-up exercises", p: proposal([session(day(0), [item("goblet")])]), change: (r) => (rec(r.sessionRules, "sr-gym").warmup = { exerciseIds: [] }) },
  { name: "stage excluded load types", p: proposal([session(day(0), [item("warm"), item("jump"), item("isocalf", { sets: 3, amount: 30, restSec: 30 })])]), c: context({ injuries: [ankle] }), change: (r) => (rec(r.rehabStages, "stage-ankle-1").exclude.loadTypes = []) },
  // D-28 row 6: externally loaded work the stage leaves out (lower back stage 1 lists dumbbell and gym kit)
  { name: "stage excluded equipment", p: proposal([session(day(0), [item("warm"), item("isocalf", { sets: 3, amount: 30, restSec: 30 }), item("calfraise")])]), c: context({ injuries: [ankle] }), change: (r) => (rec(r.rehabStages, "stage-ankle-1").exclude.equipment = ["bodyweight"]) },
  { name: "stage protected work", p: proposal([gym(day(0))]), c: context({ injuries: [ankle] }), change: (r) => (rec(r.rehabStages, "stage-ankle-1").include[0]!.protected = false) },
  { name: "stage dose", p: proposal([gym(day(0)), session(day(2), [item("isocalf", { sets: 4, amount: 40, restSec: 40 })], "home")]), c: context({ injuries: [ankle] }), change: (r) => (rec(r.doseGuidelines, "dose-iso-calf").sets.max = 3) },
];

const sig = (p: PlanProposal, c: ValidationContext, r: ValidatorRecords) => {
  const v = validate(p, c, r, "auto");
  return JSON.stringify([v.verdict, v.proposal, v.repairs.map((x) => x.message)]);
};

describe("every limit comes from a record", () => {
  test.each(cases.map((x) => [x.name, x] as const))("%s: changing the record changes the outcome", (_n, k) => {
    const c = k.c ?? context();
    const before = sig(k.p, c, records());
    const r = records();
    k.change(r);
    expect(sig(k.p, c, r)).not.toBe(before);
  });
});
