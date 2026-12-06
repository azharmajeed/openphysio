import { describe, expect, test } from "vitest";
import { applyMorningCheck } from "../checks/index.ts";
import { painModel } from "../checks/fixtures.ts";
import { validate, type ValidatorMode } from "./index.ts";
import { ankle, context, day, item, proposal, records, session } from "./fixtures.ts";

const morning = (painBefore: number, painNow: number) => [applyMorningCheck({ check: { injuryId: ankle.id }, painBefore, painNow, now: 1 }, painModel).context];
const flare = () => morning(1, 5);
const worse = () => morning(1, 3);
const settled = () => morning(2, 1);
/** Last week's plan: 3 sets of the protected isometric calf hold and 3 of the calf raise. */
const lastWeek = [session(day(-7), [item("isocalf", { sets: 3, amount: 30 }), item("calfraise", { sets: 3, amount: 10 })])];
const next = () => proposal([session(day(0), [item("warm"), item("isocalf", { sets: 3, amount: 30 }), item("goblet"), item("calfraise", { sets: 3, amount: 10 })])]);
const run = (m: ReturnType<typeof flare>, mode: ValidatorMode = "auto", p = next()) =>
  validate(p, context({ injuries: [ankle], plan: lastWeek, morning: m }), records(), mode);
const items = (v: ReturnType<typeof run>) => v.proposal.changes.flatMap((c) => c.after?.items ?? []);

describe("3b next-morning answers", () => {
  test("a flare keeps only protected work on the area, stepped back to the last tolerated level", () => {
    const v = run(flare());
    expect(v.verdict).toBe("repaired");
    const ids = items(v).map((i) => i.exerciseId);
    expect(ids).not.toContain("calfraise"); // loads the ankle, not protected
    expect(ids).toContain("goblet"); // other areas go on
    const iso = items(v).find((i) => i.exerciseId === "isocalf")!;
    expect(iso.sets).toBe(3 - painModel.flare.stepBackSets);
    expect(iso.amount).toBe(30);
    // validating the repaired proposal again changes nothing
    const again = validate(v.proposal, context({ injuries: [ankle], plan: lastWeek, morning: flare() }), records(), "auto");
    expect(again).toMatchObject({ verdict: "passed", repairs: [] });
  });

  test("the record's step-back sets the level (D-28 row 1: a mutation of the record changes the outcome)", () => {
    const deeper = { ...painModel, flare: { ...painModel.flare, stepBackSets: 2 } };
    const m = [applyMorningCheck({ check: { injuryId: ankle.id }, painBefore: 1, painNow: 5, now: 1 }, deeper).context];
    const iso = items(run(m)).find((i) => i.exerciseId === "isocalf")!;
    expect(iso.sets).toBe(1);
    expect(iso.sets).not.toBe(items(run(flare())).find((i) => i.exerciseId === "isocalf")!.sets);
  });

  test("worse holds progress but keeps the load", () => {
    const grown = proposal([session(day(0), [item("warm"), item("isocalf", { sets: 3, amount: 40 }), item("calfraise", { sets: 4, amount: 10 })])]);
    const v = run(worse(), "auto", grown);
    expect(v.verdict).toBe("repaired");
    expect(items(v).find((i) => i.exerciseId === "isocalf")).toMatchObject({ sets: 3, amount: 30 });
    expect(items(v).find((i) => i.exerciseId === "calfraise")).toMatchObject({ sets: 3, amount: 10 });
  });

  test("worse leaves an unchanged proposal alone", () => expect(run(worse()).verdict).toBe("passed"));

  test("settled changes nothing", () => {
    expect(run(settled())).toMatchObject({ verdict: "passed", repairs: [] });
    expect(run([])).toMatchObject({ verdict: "passed", repairs: [] });
  });

  test("an answer for an injury that is not active is ignored", () => {
    const at = (morning: ReturnType<typeof flare>) => validate(next(), context({ injuries: [], plan: lastWeek, morning }), records(), "auto");
    expect(at(flare())).toEqual(at([]));
  });

  test("a session left empty by a flare is dropped, not blocked", () => {
    const only = proposal([session(day(0), [item("calfraise", { sets: 3, amount: 10 })])]);
    const v = run(flare(), "auto", only);
    expect(v.verdict).not.toBe("blocked");
    expect(v.proposal.changes.flatMap((c) => c.after?.items ?? [])).toEqual([]);
  });

  test("manual mode blocks, routine mode only cautions", () => {
    expect(run(flare(), "manual").verdict).toBe("blocked");
    expect(run(flare(), "routine").verdict).toBe("passed");
  });

  test("the issue cites the stage record", () => {
    expect(run(flare()).repairs.some((r) => r.recordId === "stage-ankle-1")).toBe(true);
  });
});
