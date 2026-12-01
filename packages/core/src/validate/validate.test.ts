import { describe, expect, test } from "vitest";
import type { PlanProposal } from "../proposal/index.ts";
import { validate, type ValidationContext, type ValidatorMode, type ValidatorRecords } from "./index.ts";
import { ankle, context, day, gym, item, proposal, records, session } from "./fixtures.ts";

const run = (p: PlanProposal, c: ValidationContext = context(), r: ValidatorRecords = records(), mode: ValidatorMode = "auto") =>
  validate(p, c, r, mode);
const items = (p: PlanProposal) => p.changes.flatMap((c) => c.after?.items ?? []);
const cited = (v: ReturnType<typeof run>, id: string) => [...v.issues, ...v.repairs].some((n) => n.recordId === id);
/** A repaired proposal must pass untouched when validated again. */
const stable = (v: ReturnType<typeof run>, c: ValidationContext = context(), r: ValidatorRecords = records()) => {
  const again = run(v.proposal, c, r);
  expect(again.verdict).toBe("passed");
  expect(again.repairs).toEqual([]);
  expect(again.proposal).toEqual(v.proposal);
};

describe("a clean proposal", () => {
  test("passes with no repairs", () => {
    const v = run(proposal([gym(day(0)), gym(day(2))]));
    expect(v).toMatchObject({ verdict: "passed", repairs: [] });
  });
});

describe("1 red flags", () => {
  test.each(["auto", "chat", "review", "manual", "routine"] as ValidatorMode[])("%s: blocked and cites the item", (mode) => {
    const v = run(proposal([gym(day(0))]), context({ openRedFlagIds: ["screen-chest-pain"] }), records(), mode);
    expect(v.verdict).toBe("blocked");
    expect(cited(v, "screen-chest-pain")).toBe(true);
  });
});

describe("2 injury exclusions", () => {
  const jumpDay = () => proposal([session(day(0), [item("warm"), item("jump"), item("goblet")])]);
  test("auto swaps to the regression and names the stage record", () => {
    const c = context({ injuries: [ankle] });
    const v = run(jumpDay(), c);
    expect(v.verdict).toBe("repaired");
    expect(items(v.proposal).map((i) => i.exerciseId)).toContain("calfraise");
    expect(items(v.proposal).map((i) => i.exerciseId)).not.toContain("jump");
    expect(v.repairs[0]?.recordId).toBe("stage-ankle-1");
    stable(v, c);
  });
  test("manual blocks, routine cautions with the swap", () => {
    const c = context({ injuries: [ankle] });
    expect(run(jumpDay(), c, records(), "manual").verdict).toBe("blocked");
    const r = run(jumpDay(), c, records(), "routine");
    expect(r.verdict).toBe("passed");
    expect(r.issues.some((n) => n.message.includes("Safer swap: calfraise"))).toBe(true);
    expect(items(r.proposal).map((i) => i.exerciseId)).toContain("jump");
  });
  test("avoidIf against the injury's avoid areas, with no stage record", () => {
    const c = context({ injuries: [{ ...ankle, bodyArea: "lower_back", avoidAreas: ["lower_back"], stageId: null }] });
    const v = run(proposal([session(day(0), [item("warm"), item("deadlift")])]), c);
    expect(v.verdict).toBe("repaired");
    expect(items(v.proposal).map((i) => i.exerciseId)).toEqual(["warm"]);
  });
  test("nothing safe left in the session blocks", () => {
    const c = context({ injuries: [{ ...ankle, bodyArea: "lower_back", avoidAreas: ["lower_back"], stageId: null }] });
    expect(run(proposal([session(day(0), [item("deadlift")])]), c).verdict).toBe("blocked");
  });
  test("resolved and deleted injuries are ignored", () => {
    const c = context({ injuries: [{ ...ankle, status: "resolved" }, { ...ankle, id: "x", deletedAt: 1 }] });
    expect(run(jumpDay(), c).verdict).toBe("passed");
  });
});

describe("3 injury inclusions (protected work)", () => {
  const c = () => context({ injuries: [ankle] });
  test("missing protected work is added at the stage dose", () => {
    const v = run(proposal([gym(day(0))]), c());
    expect(v.verdict).toBe("repaired");
    const added = items(v.proposal).find((i) => i.exerciseId === "isocalf")!;
    expect(added).toMatchObject({ sets: 3, amount: 30, restSec: 30 });
    expect(added.reason.recordIds).toEqual(["stage-ankle-1", "dose-iso-calf"]);
    stable(v, c());
  });
  test("present but off-dose is clamped to the stage dose", () => {
    const p = proposal([gym(day(0)), session(day(2), [item("isocalf", { sets: 1, amount: 10, restSec: 5 })], "home")]);
    const v = run(p, c());
    expect(items(v.proposal).find((i) => i.exerciseId === "isocalf" && i.sets !== 3)).toBeUndefined();
    expect(cited(v, "dose-iso-calf")).toBe(true);
    stable(v, c());
  });
  test("manual only warns; day scope is not checked", () => {
    const m = run(proposal([gym(day(0))]), c(), records(), "manual");
    expect(m.verdict).toBe("passed");
    expect(cited(m, "stage-ankle-1")).toBe(true);
    expect(run(proposal([gym(day(0))], "day"), c()).verdict).toBe("passed");
  });
  test("nothing to add it to blocks", () => {
    expect(run(proposal([session(day(0), [item("run")], "run")]), c()).verdict).toBe("blocked");
  });
});

describe("4 load limits", () => {
  test("run distance capped at 1.1 x the 30-day max, citing the record", () => {
    const c = context({ history: { runs: [{ at: Date.parse(day(-3)), value: 8000 }], contacts: [], hardSets: {} } });
    const v = run(proposal([session(day(0), [item("run", { amount: 15000 })], "run")]), c);
    expect(items(v.proposal)[0]?.amount).toBe(8800);
    expect(v.repairs[0]?.recordId).toBe("ll-run");
    stable(v, c);
  });
  test("no history: starter value", () => {
    const v = run(proposal([session(day(0), [item("run", { amount: 9000 })], "run")]));
    expect(items(v.proposal)[0]?.amount).toBe(6000);
  });
  test("weekly ceiling across sessions", () => {
    const c = context({ history: { runs: [{ at: Date.parse(day(-1)), value: 100000 }], contacts: [], hardSets: {} } });
    const v = run(proposal([session(day(0), [item("run", { amount: 12000 })], "run"), session(day(2), [item("run", { amount: 12000 })], "run")]), c);
    expect(items(v.proposal).reduce((n, i) => n + i.amount, 0)).toBeLessThanOrEqual(20000);
    expect(v.verdict).toBe("repaired");
    stable(v, c);
  });
  test("untouched plan sessions count towards the week", () => {
    const c = context({
      history: { runs: [{ at: Date.parse(day(-1)), value: 100000 }], contacts: [], hardSets: {} },
      plan: [{ ...session(day(0), [item("run", { amount: 15000 })], "run"), sessionId: "keep" }],
    });
    const v = run(proposal([session(day(2), [item("run", { amount: 12000 })], "run")], "day"), c);
    expect(items(v.proposal)[0]?.amount).toBe(5000);
  });
  test("foot contacts capped from history", () => {
    const c = context({ history: { runs: [], contacts: [{ at: Date.parse(day(-2)), value: 20 }], hardSets: {} } });
    const v = run(proposal([session(day(0), [item("jump", { sets: 3, amount: 10 })], "plyo")]), c);
    const i = items(v.proposal)[0]!;
    expect(i.sets * i.amount * 2).toBeLessThanOrEqual(22);
    expect(cited(v, "ll-contacts")).toBe(true);
    stable(v, c);
  });
  test("hard sets per muscle group", () => {
    const c = context({ history: { runs: [], contacts: [], hardSets: { quads: [{ at: Date.parse(day(-2)), value: 10 }] } } });
    const p = proposal([session(day(0), [item("warm"), item("goblet", { sets: 4 }), item("boxsquat", { sets: 4 }), item("goblet", { sets: 4 })])]);
    const v = run(p, c);
    expect(items(v.proposal).filter((i) => i.exerciseId !== "warm").reduce((n, i) => n + i.sets, 0)).toBe(11);
    expect(cited(v, "ll-sets")).toBe(true);
    stable(v, c);
  });
  test("hard sessions a week, latest dropped", () => {
    const week = [0, 1, 2, 3, 4, 5].map((n) => gym(day(n)));
    const v = run(proposal(week));
    expect(v.proposal.changes.filter((c) => c.after).length).toBe(5);
    expect(cited(v, "ll-hard")).toBe(true);
  });
  test("the injured hard-session limit applies while injured", () => {
    const week = [0, 1, 2, 3, 4].map((n) => gym(day(n), item("bear")));
    const v = run(proposal(week), context({ injuries: [{ ...ankle, stageId: null, bodyArea: "ankle" }] }));
    expect(v.proposal.changes.filter((c) => c.after).length).toBe(3);
    expect(cited(v, "ll-hard-injured")).toBe(true);
  });
  test("rest days a week", () => {
    const week = [0, 1, 2, 3, 4, 5, 6].map((n) => session(day(n), [item("warm")], "mobility"));
    const v = run(proposal(week));
    expect(new Set(v.proposal.changes.flatMap((c) => (c.after ? [c.after.date] : []))).size).toBeLessThanOrEqual(6);
    expect(cited(v, "ll-rest")).toBe(true);
  });
  test("a missing limit is flagged as a gap", () => {
    const r = records();
    r.loadLimits = r.loadLimits.filter((l) => l.metric !== "run-distance");
    const v = run(proposal([session(day(0), [item("run")], "run")]), context(), r);
    expect(v.issues.some((n) => n.recordId === "gap:load-limit:run distance")).toBe(true);
  });
});

describe("5 dose ranges", () => {
  test.each([
    ["sets above", { sets: 6 }, "sets", 4],
    ["reps below", { amount: 2 }, "amount", 6],
    ["rest above", { restSec: 600 }, "restSec", 120],
  ] as const)("%s the record's range is clamped", (_n, over, field, to) => {
    const v = run(proposal([gym(day(0), item("goblet", over))]));
    expect(items(v.proposal).find((i) => i.exerciseId === "goblet")?.[field]).toBe(to);
    expect(cited(v, "dose-quads")).toBe(true);
    stable(v);
  });
  test("a time dose in minutes is converted", () => {
    const r = records();
    r.doseGuidelines = r.doseGuidelines.filter((d) => d.id !== "dose-iso-calf");
    r.doseGuidelines.push({ id: "dose-time", scope: { modality: "isometric" }, sets: { min: 1, max: 3 }, work: { time: { min: 1, max: 2, unit: "minutes" } } });
    const v = run(proposal([session(day(0), [item("warm"), item("isocalf", { sets: 3, amount: 600 })])]), context(), r);
    expect(items(v.proposal).find((i) => i.exerciseId === "isocalf")?.amount).toBe(120);
  });
  test("the most specific guideline wins", () => {
    const v = run(proposal([gym(day(0), item("goblet", { sets: 5 }))]));
    expect(v.repairs.some((n) => n.recordId === "dose-quads")).toBe(true);
    const row = run(proposal([gym(day(0), item("bear", { sets: 5 }))]));
    expect(row.verdict).toBe("passed"); // generic strength allows 5
  });
});

describe("6 session rules", () => {
  test("no warm-up: one is added", () => {
    const v = run(proposal([session(day(0), [item("goblet")])]));
    expect(items(v.proposal)[0]?.exerciseId).toBe("warm");
    expect(cited(v, "sr-gym")).toBe(true);
    stable(v);
  });
  test("out of order: sorted by the rule's stage order", () => {
    const v = run(proposal([session(day(0), [item("warm"), item("bear"), item("jump"), item("goblet")])]));
    expect(items(v.proposal).map((i) => i.exerciseId)).toEqual(["warm", "jump", "goblet", "bear"]);
    stable(v);
  });
  test("a third session on a day moves to a free day", () => {
    const p = proposal([session(day(0), [item("warm")], "mobility"), session(day(0), [item("warm")], "mobility"), session(day(0), [item("warm")], "mobility")]);
    const v = run(p);
    const dates = v.proposal.changes.map((c) => c.after!.date);
    expect(dates.filter((d) => d === day(0)).length).toBeLessThanOrEqual(2);
    expect(cited(v, "sr-general")).toBe(true);
    stable(v);
  });
  test("two hard sessions on one day: the second moves", () => {
    const v = run(proposal([gym(day(0)), gym(day(0), item("row"))]));
    expect(new Set(v.proposal.changes.map((c) => c.after!.date)).size).toBe(2);
  });
  test("hard sessions too close for the rest period move", () => {
    const r = records();
    for (const s of r.sessionRules) s.restBetweenHardSessions = { min: 48, max: 48, unit: "hours" };
    const v = run(proposal([gym(day(0)), gym(day(1))]), context(), r);
    const [a, b] = v.proposal.changes.map((c) => dayNumber(c.after!.date));
    expect(Math.abs(a! - b!)).toBeGreaterThanOrEqual(2);
    stable(v, context(), r);
  });
});
const dayNumber = (d: string) => Math.floor(Date.parse(d) / 86_400_000);

describe("7 fit", () => {
  test("a session on an unavailable day moves to an available one", () => {
    const c = context({ profile: { ...context().profile, availableWeekdays: [2, 4] } }); // Tue, Thu
    const v = run(proposal([gym(day(0))]), c);
    expect([2, 4]).toContain(new Date(v.proposal.changes[0]!.after!.date).getUTCDay());
    expect(cited(v, "profile:days")).toBe(true);
    stable(v, c);
  });
  test("no available day left blocks", () => {
    expect(run(proposal([gym(day(0))]), context({ profile: { ...context().profile, availableWeekdays: [] } })).verdict).toBe("blocked");
  });
  test("equipment the profile lacks: swap or remove", () => {
    const v = run(proposal([gym(day(0), item("row"))]));
    expect(items(v.proposal).map((i) => i.exerciseId)).not.toContain("row");
    const owned = run(proposal([gym(day(0), item("row"))]), context({ profile: { ...context().profile, equipment: ["dumbbell"] } }));
    expect(owned.verdict).toBe("passed");
  });
  test("pool exercises only on pool days", () => {
    const poolDay = day(1); // Tue is weekday 2
    expect(run(proposal([session(poolDay, [item("laps")], "swim")]), context({ profile: { ...context().profile, equipment: ["pool"] } })).verdict).toBe("passed");
    const off = run(proposal([session(day(0), [item("laps")], "swim")]), context({ profile: { ...context().profile, equipment: ["pool"] } }));
    expect(off.verdict).toBe("blocked");
  });
  test("session length is respected", () => {
    const long = () => item("warm", { sets: 1, amount: 600 });
    const c = context({ profile: { ...context().profile, sessionMinutes: 25 } });
    const v = run(proposal([session(day(0), [long(), long(), long()], "mobility")]), c);
    expect(cited(v, "profile:session-minutes")).toBe(true);
    expect(items(v.proposal).length).toBeLessThan(3);
    stable(v, c);
  });
});

describe("8 integrity", () => {
  test("unknown exercise removed", () => {
    const v = run(proposal([session(day(0), [item("warm"), item("goblet"), { ...item("goblet"), exerciseId: "ghost" }])]));
    expect(items(v.proposal).map((i) => i.exerciseId)).not.toContain("ghost");
    expect(cited(v, "ghost")).toBe(true);
  });
  test("unknown and irrelevant citations are removed and flagged", () => {
    const g = item("goblet");
    g.reason.recordIds = ["dose-quads", "nope", "dose-iso-calf", "claim-1"];
    const v = run(proposal([gym(day(0), g)]));
    expect(items(v.proposal).find((i) => i.exerciseId === "goblet")?.reason.recordIds).toEqual(["dose-quads", "claim-1"]);
    expect(cited(v, "nope")).toBe(true);
    expect(cited(v, "dose-iso-calf")).toBe(true);
  });
  test("unknown finding ids removed", () => {
    const p = proposal([gym(day(0))]);
    p.findingIds = ["finding-1", "finding-x"];
    p.recordIds = ["claim-1", "claim-x"];
    const v = run(p);
    expect(v.proposal.findingIds).toEqual(["finding-1"]);
    expect(v.proposal.recordIds).toEqual(["claim-1"]);
  });
  test("an item with no source is flagged, not blocked", () => {
    const v = run(proposal([gym(day(0))]));
    expect(v.issues.some((n) => n.message.includes("no source"))).toBe(true);
    expect(v.verdict).toBe("passed");
  });
});

describe("modes", () => {
  const over = () => proposal([gym(day(0), item("goblet", { sets: 9 }))]);
  test.each(["auto", "chat", "review"] as ValidatorMode[])("%s repairs", (mode) => {
    expect(run(over(), context(), records(), mode).verdict).toBe("repaired");
  });
  test("manual warns and leaves the proposal as written", () => {
    const v = run(over(), context(), records(), "manual");
    expect(v.verdict).toBe("passed");
    expect(v.issues.length).toBeGreaterThan(0);
    expect(items(v.proposal).find((i) => i.exerciseId === "goblet")?.sets).toBe(9);
  });
  test("routine cautions and never blocks apart from red flags", () => {
    const c = context({ injuries: [ankle] });
    const p = proposal([session(day(0), [item("jump", { sets: 9 })])]);
    expect(run(p, c, records(), "routine").verdict).toBe("passed");
  });
  test("the input proposal is not mutated", () => {
    const p = over();
    const before = JSON.stringify(p);
    run(p);
    expect(JSON.stringify(p)).toBe(before);
  });
});
