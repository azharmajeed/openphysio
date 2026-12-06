// TP-005 13.2 scenario and property tests for the rule composer, on the real records and the real catalogue.
import { applyMorningCheck, composeOutline, composeWeek, includeMatches, selectDose, validate, type ComposeWeekResult } from "@openphysio/core";
import { describe, expect, test } from "vitest";
import { allRecords } from "./index.ts";
import { MONDAY, ankle, back, compose, composeRecords, context, exercises as exercisesOf0, factsOf, itemsOf, knee, sessionsOf, type Person } from "./compose.fixtures.ts";

const RUN_STRENGTH = ["run_faster_longer", "general_strength"];
const have = (r: ComposeWeekResult, f: (e: ReturnType<typeof factsOf>) => boolean) => itemsOf(r).some(({ e }) => f(e));
const cites = (r: ComposeWeekResult, id: string) => itemsOf(r).some(({ i }) => i.reason.recordIds.includes(id));

/** What every plan must satisfy, whatever the person. */
function sound(r: ComposeWeekResult, p: Person = {}) {
  expect(r.verdict).not.toBe("blocked");
  const ctx = context(p);
  const recs = { ...composeRecords().validator, otherRecordIds: allRecords.goals.map((g) => g.id) };
  // the validator finds nothing left to repair
  const again = validate(r.proposal, ctx, recs, "auto");
  expect(again.proposal.changes).toEqual(r.proposal.changes);
  const days = new Set(sessionsOf(r).map((s) => s.date));
  const rules = allRecords.sessionRules.filter((x) => x.kind === "session");
  const warm = new Set(rules.flatMap((x) => (x.kind === "session" ? (x.warmup?.exerciseIds ?? []) : [])));
  const max = Math.min(...rules.map((x) => (x.kind === "session" ? x.maxExercisesPerSession : Infinity)));
  for (const s of sessionsOf(r)) {
    // the session rule's cap on exercises, warm-up apart (protected stage work is never dropped for it, so injured plans may pass it)
    if (!p.injuries?.length) expect(s.items.filter((i) => !warm.has(i.exerciseId)).length).toBeLessThanOrEqual(max);
    expect(ctx.profile.availableWeekdays).toContain(new Date(s.date).getUTCDay());
    expect(s.items.length).toBeGreaterThan(0);
    for (const i of s.items) expect(i.reason.recordIds.length).toBeGreaterThan(0);
  }
  // at least one rest day (load-rest-days-general)
  expect(days.size).toBeLessThanOrEqual(6);
}
/** No planned exercise is excluded by an active injury's stage. */
function respects(r: ComposeWeekResult, injuries: NonNullable<Person["injuries"]>) {
  for (const inj of injuries) {
    const stage = allRecords.rehabStages.find((s) => s.id === inj.stageId)!;
    for (const { e } of itemsOf(r)) {
      if (e.loads.includes(inj.bodyArea as never) || e.avoidIf.includes(inj.bodyArea as never)) {
        expect(stage.exclude.loadTypes).not.toContain(e.loadType);
        expect(stage.exclude.impacts).not.toContain(e.impact);
        expect(stage.exclude.patterns).not.toContain(e.pattern);
        if (stage.exclude.equipment?.length) expect(e.equipment.every((q) => (stage.exclude.equipment as string[]).includes(q))).toBe(false);
      }
      // the catalogue's avoid flag on the injured area gives way only to work the stage itself names (C26)
      const named = stage.include.some((inc) => includeMatches(inc, e));
      expect(e.avoidIf.some((a) => inj.avoidAreas.includes(a) && !(named && a === inj.bodyArea))).toBe(false);
    }
  }
}
/** Every protected include of the stage is planned and the stage is cited. */
function protectedIn(r: ComposeWeekResult, stageId: string) {
  const stage = allRecords.rehabStages.find((s) => s.id === stageId)!;
  for (const inc of stage.include.filter((x) => x.protected))
    expect(have(r, (e) => (!inc.pattern || e.pattern === inc.pattern) && (!inc.loadType || e.loadType === inc.loadType) && (!inc.muscleGroupId || e.muscleGroupIds.includes(inc.muscleGroupId)))).toBe(true);
  expect(cites(r, stageId)).toBe(true);
}

describe("scenarios", () => {
  test("no injury: runs and strength, a rest day", () => {
    const r = compose(RUN_STRENGTH);
    sound(r);
    expect(have(r, (e) => e.sessionTypes.includes("run"))).toBe(true);
    expect(have(r, (e) => e.qualities?.includes("strength") === true && e.loadType === "dynamic")).toBe(true);
    expect(r.proposal.source).toBe("rules");
    // warm-ups are composed from the session rule's list, first in every session, and sessions stay within its cap
    const rule = allRecords.sessionRules.find((x) => x.id === "session-rule-general")!;
    const ids = rule.kind === "session" ? rule.warmup!.exerciseIds : [];
    const cap = rule.kind === "session" ? rule.maxExercisesPerSession : 0;
    for (const s of sessionsOf(r)) {
      expect(ids).toContain(s.items[0]!.exerciseId);
      expect(s.items.filter((i) => !ids.includes(i.exerciseId)).length).toBeLessThanOrEqual(cap);
    }
  });

  test("experience: core's vocabulary plans the same as knowledge's", () => {
    const a = compose(RUN_STRENGTH, { experience: "some" });
    const b = compose(RUN_STRENGTH, { experience: "intermediate" });
    expect(a.proposal.changes).toEqual(b.proposal.changes);
  });

  test("knee active, early stage: protected quads work, lower-body strength kept, no run, jump or lunge", () => {
    const p = { injuries: [knee] };
    const r = compose(RUN_STRENGTH, p);
    sound(r, p);
    respects(r, p.injuries);
    protectedIn(r, "rehab-knee-1");
    const lower = ["quads", "glutes", "hamstrings", "calves", "abductors", "adductors"];
    const strength = itemsOf(r).filter(({ e }) => e.loadType !== "cardio" && !e.qualities?.includes("mobility") && e.muscleGroupIds.some((g) => lower.includes(g)));
    // the old engine dropped every lower-body strength session here
    expect(new Set(strength.map((x) => x.e.id)).size).toBeGreaterThanOrEqual(4);
    expect(have(r, (e) => e.loadType === "isometric" && e.muscleGroupIds.includes("quads"))).toBe(true);
    expect(have(r, (e) => e.sessionTypes.includes("run") || e.loadType === "plyometric" || e.pattern === "lunge")).toBe(false);
    // the aerobic need is met by low-impact work instead
    expect(have(r, (e) => e.loadType === "cardio" && e.impact === "low")).toBe(true);
    // injured limit from records: at least 2 rest days
    expect(new Set(sessionsOf(r).map((s) => s.date)).size).toBeLessThanOrEqual(5);
  });

  test("ankle recovering: protected calf work, no jumps", () => {
    const p = { injuries: [ankle] };
    const r = compose(["run_faster_longer", "jump_higher"], p);
    sound(r, p);
    respects(r, p.injuries);
    protectedIn(r, "rehab-ankle-3");
    expect(have(r, (e) => e.loadType === "plyometric")).toBe(false);
    expect(r.parked.some((x) => x.label.startsWith("power"))).toBe(true);
  });

  test("low back stage 1 (D-28 row 6): protected core endurance, bodyweight hinges allowed, no heavy loading or carry on the back", () => {
    for (const stageId of ["rehab-lower-back-1", "rehab-low-back-pain-1"]) {
      const p = { injuries: [{ ...back, stageId }], equipment: ["dumbbell", "band", "pool", "gym"] };
      const r = compose(["stronger_back"], p);
      sound(r, p);
      respects(r, p.injuries);
      protectedIn(r, stageId);
      const onBack = (e: ReturnType<typeof factsOf>) => e.loads.includes("lower_back") || e.avoidIf.includes("lower_back");
      expect(have(r, (e) => e.pattern === "hinge" && onBack(e) && e.equipment.some((q) => q === "bodyweight" || q === "band"))).toBe(true);
      expect(have(r, (e) => onBack(e) && (e.pattern === "carry" || e.equipment.every((q) => q === "dumbbell" || q === "gym")))).toBe(false);
      // the validator takes a dumbbell hinge and a carry out of the stage-1 week, and keeps the bodyweight hinge
      const added = structuredClone(r.proposal);
      const first = added.changes.find((c) => c.after)!.after!;
      for (const id of ["dumbbell_rdl", "farmer_carry", "glute_bridge"])
        first.items.push({ exerciseId: id, sets: 2, amount: 10, unit: "reps", restSec: 60, notes: null, reason: { text: "test", recordIds: ["stronger_back"], findingIds: [] } });
      const v = validate(added, context(p), { ...composeRecords().validator, otherRecordIds: allRecords.goals.map((g) => g.id) }, "auto");
      const ids = v.proposal.changes.flatMap((c) => c.after?.items.map((i) => i.exerciseId) ?? []);
      expect(ids).not.toContain("dumbbell_rdl");
      expect(ids).not.toContain("farmer_carry");
      expect(ids).toContain("glute_bridge");
      expect(v.repairs.some((x) => x.recordId === stageId)).toBe(true);
    }
    // the stay-active advice is the stage's aim, graded A
    const stage = allRecords.rehabStages.find((s) => s.id === "rehab-low-back-pain-1")!;
    expect(stage.aim).toMatch(/stay active/i);
    expect(stage.fieldGrades).toContainEqual(expect.objectContaining({ path: "aim", grade: "A" }));
  });

  test("two injuries: both stages' protected work", () => {
    const p = { injuries: [knee, back] };
    const r = compose(RUN_STRENGTH, p);
    sound(r, p);
    respects(r, p.injuries);
    protectedIn(r, "rehab-knee-1");
    protectedIn(r, "rehab-lower-back-1");
  });

  test("2 days x 30 minutes: fits, and what does not fit is parked with its reason", () => {
    const p = { weekdays: [1, 4], minutes: 30 };
    const r = compose(RUN_STRENGTH, p);
    sound(r, p);
    expect(new Set(sessionsOf(r).map((s) => s.date)).size).toBeLessThanOrEqual(2);
    expect(r.parked.some((x) => x.reason.startsWith("Not everything fit"))).toBe(true);
    expect(r.parked.every((x) => x.reason.length > 0)).toBe(true);
  });

  test("2 days x 30 minutes with a knee: protected work still planned", () => {
    const p = { weekdays: [1, 4], minutes: 30, injuries: [knee] };
    const r = compose(RUN_STRENGTH, p);
    sound(r, p);
    protectedIn(r, "rehab-knee-1");
  });

  const expectation: Record<string, (r: ComposeWeekResult) => void> = {
    run_faster_longer: (r) => expect(have(r, (e) => e.sessionTypes.includes("run"))).toBe(true),
    swim_more: (r) => expect(have(r, (e) => e.sessionTypes.includes("swim"))).toBe(true),
    jump_higher: (r) => expect(have(r, (e) => e.loadType === "plyometric")).toBe(true),
    stronger_back: (r) => expect(have(r, (e) => e.muscleGroupIds.includes("lower_back") || e.muscleGroupIds.includes("abdominals"))).toBe(true),
    gain_weight: (r) => expect(itemsOf(r).some(({ i }) => i.reason.recordIds.some((id) => id.includes("hypertrophy")))).toBe(true),
    injury_recovery: (r) => expect(cites(r, "dose-quads-tissue-capacity")).toBe(true),
    general_strength: (r) => expect(new Set(itemsOf(r).flatMap(({ e }) => e.muscleGroupIds)).size).toBeGreaterThanOrEqual(5),
    mobility_flexibility: (r) => expect(have(r, (e) => e.qualities?.includes("mobility") === true)).toBe(true),
    fat_loss: (r) => expect(have(r, (e) => e.loadType === "cardio")).toBe(true),
  };
  test.each(allRecords.goals.map((g) => g.id))("goal alone: %s", (id) => {
    const r = compose([id]);
    sound(r);
    expect(cites(r, id)).toBe(true);
    expectation[id]?.(r);
  });
});

describe("the week follows the records", () => {
  test("the ramp comes from the periodisation record: week 3 heavier than week 1", () => {
    const sets = (w: number) => itemsOf(compose(RUN_STRENGTH, {}, w)).reduce((n, { i }) => n + i.sets, 0);
    expect(sets(2)).toBeGreaterThan(sets(0));
  });
  test("goal order changes the plan (priority rule)", () => {
    const a = compose(["swim_more", "jump_higher"]);
    const b = compose(["jump_higher", "swim_more"]);
    expect(JSON.stringify(a.proposal.changes)).not.toBe(JSON.stringify(b.proposal.changes));
  });
  test("a protected stage dose bounds the planned sets", () => {
    const r = compose(RUN_STRENGTH, { injuries: [knee] });
    const spanish = itemsOf(r).find(({ e }) => e.loadType === "isometric" && e.muscleGroupIds.includes("quads"))!;
    const dose = allRecords.doseGuidelines.find((d) => d.id === "dose-quads-tissue-capacity")!;
    expect(spanish.i.sets).toBeGreaterThanOrEqual(dose.sets.min);
    expect(spanish.i.sets).toBeLessThanOrEqual(dose.sets.max);
  });
  // D-28 row 8. Records are cloned so a change never leaks into other tests.
  const withRecords = (goalIds: string[], p: Person, change: (r: ReturnType<typeof composeRecords>) => void = () => {}) => {
    const records = composeRecords(structuredClone(allRecords));
    change(records);
    return composeWeek({ weekStart: MONDAY, ctx: context(p), goalIds, records, recordVersion: "test" });
  };
  test("maintenance floor (priority rule): the lower-ranked goal keeps a session a week", () => {
    const p = { weekdays: [1, 3], minutes: 45 };
    const second = (r: ComposeWeekResult) => itemsOf(r).filter(({ i }) => i.reason.recordIds.includes("jump_higher")).map(({ i }) => i.exerciseId);
    const floor = withRecords(["swim_more", "jump_higher"], p);
    expect(composeRecords().priority!.maintenanceSessionsPerWeek).toBe(1);
    expect(have(floor, (e) => e.loadType === "plyometric")).toBe(true);
    sound(floor, p);
    // without the floor the first goal's extra sessions crowd the jumps out
    const none = withRecords(["swim_more", "jump_higher"], p, (r) => (r.priority!.maintenanceSessionsPerWeek = 0));
    expect(second(none).length).toBeLessThan(second(floor).length);
  });
  test("power and endurance work never share a session (session rule keepApart)", () => {
    const p = { weekdays: [1], minutes: 60 };
    const mixed = (r: ComposeWeekResult) => sessionsOf(r).some((s) => s.items.some((i) => factsOf(i.exerciseId).loadType === "plyometric") && s.items.some((i) => factsOf(i.exerciseId).loadType === "cardio" && !allRecords.sessionRules.some((x) => x.kind === "session" && x.warmup?.exerciseIds.includes(i.exerciseId))));
    expect(mixed(withRecords(["run_faster_longer", "jump_higher"], p))).toBe(false);
    expect(mixed(withRecords(["run_faster_longer", "jump_higher"], p, (r) => r.validator.sessionRules.forEach((x) => delete (x as { keepApart?: unknown }).keepApart)))).toBe(true);
  });
  test("outline: four phases from the record, re-test week marked", () => {
    const o = composeOutline({ ctx: context(), goalIds: RUN_STRENGTH, records: composeRecords(), recordVersion: "t" });
    expect(o.phases.map((p) => p.week)).toEqual([1, 2, 3, 4]);
    expect(o.phases.filter((p) => p.retest).map((p) => p.week)).toEqual([composeRecords().periodisation!.retestWeek]);
    expect(o.phases[0]!.addresses.goalIds).toEqual(RUN_STRENGTH);
  });
});

// seeded random profiles: the composer's output always passes the validator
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
test("property: 60 random profiles always pass the validator", () => {
  const goalIds = allRecords.goals.map((g) => g.id);
  for (let seed = 1; seed <= 60; seed++) {
    const r = rng(seed);
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    const p: Person = {
      weekdays: [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.7),
      minutes: int(20, 90),
      experience: ["beginner", "intermediate", "advanced"][int(0, 2)],
      equipment: r() < 0.5 ? ["dumbbell", "band", "pool", "gym"] : ["band"],
      injuries: [knee, ankle, back].filter(() => r() < 0.3),
    };
    if (p.weekdays!.length === 0) continue;
    const ranked = goalIds.filter(() => r() < 0.4).sort(() => r() - 0.5);
    const res = compose(ranked.length ? ranked : [goalIds[0]!], p, int(0, 7));
    sound(res, p);
    respects(res, p.injuries!);
  }
}, 120_000);

describe("next-morning answers (AC-22)", () => {
  const model = allRecords.painModels[0]!;
  const morning = (painBefore: number, painNow: number) => [applyMorningCheck({ check: { injuryId: ankle.id }, painBefore, painNow, now: 1 }, model).context];
  const build = (m: ReturnType<typeof morning>) => {
    const ctx = { ...context({ injuries: [ankle] }), morning: m };
    return { ctx, r: composeWeek({ weekStart: MONDAY, ctx, goalIds: ["run_faster_longer", "general_strength"], records: composeRecords(), recordVersion: "test" }) };
  };

  test("after a flare the composed week keeps only protected work on the ankle, and already passes the validator", () => {
    const { ctx, r } = build(morning(1, 5));
    expect(r.verdict).not.toBe("blocked");
    const stage = allRecords.rehabStages.find((x) => x.id === ankle.stageId)!;
    const protectedIn = stage.include.filter((x) => x.protected);
    const onAnkle = itemsOf(r).filter(({ e }) => e.loads.includes("ankle"));
    for (const { e } of onAnkle) expect(protectedIn.some((x) => (!x.pattern || x.pattern === e.pattern) && (!x.loadType || x.loadType === e.loadType) && (!x.muscleGroupId || e.muscleGroupIds.includes(x.muscleGroupId)))).toBe(true);
    const again = validate(r.proposal, ctx, { ...composeRecords().validator, otherRecordIds: allRecords.goals.map((g) => g.id) }, "auto");
    expect(again.proposal.changes).toEqual(r.proposal.changes);
  });

  test("a settled answer plans the same week as no answer", () => {
    expect(build(morning(2, 1)).r.proposal.changes).toEqual(build([]).r.proposal.changes);
  });
});

describe("one dose selection (C25)", () => {
  const recs = () => ({ ...composeRecords().validator, otherRecordIds: allRecords.goals.map((g) => g.id) });
  const scenarios: [string, string[], Person][] = [
    ["no injury", RUN_STRENGTH, {}],
    ["knee early", RUN_STRENGTH, { injuries: [knee] }],
    ["ankle recovering", ["run_faster_longer", "jump_higher"], { injuries: [ankle] }],
    ["low back", ["stronger_back"], { injuries: [back] }],
    ["two injuries", RUN_STRENGTH, { injuries: [knee, back] }],
    ["2 days x 30", RUN_STRENGTH, { weekdays: [1, 4], minutes: 30 }],
    ...allRecords.goals.map((g): [string, string[], Person] => [`goal ${g.id}`, [g.id], {}]),
  ];
  test.each(scenarios)("%s: the validator makes no dose repair to the composed week", (_n, goals, p) => {
    const r = compose(goals, p);
    const v = validate(r.proposal, context(p), recs(), "auto");
    expect(v.repairs.filter((x) => /^Set \S+ .* to \d+ \(/.test(x.message))).toEqual([]);
  });
  test("an isometric hold: sets from the quality and group dose, hold time from the first time-based record, both cited", () => {
    const hold = factsOf("hollow_hold");
    const d = selectDose(hold, composeRecords().validator, { quality: "strength", groupId: "abdominals" })!;
    const rep = allRecords.doseGuidelines.find((x) => x.id === "dose-abdominals-strength")!;
    const timed = allRecords.doseGuidelines.find((x) => x.id === "dose-isometric-strength")!;
    expect(d.ids).toEqual([rep.id, timed.id]);
    expect(d.sets).toEqual(rep.sets);
    expect(d.amount).toEqual(timed.work.time && { min: timed.work.time.min, max: timed.work.time.max });
  });
});

// C26: the composed week is never blocked by its own validator, for any rehab stage and any goal.
describe("every rehab stage x every goal (C26)", () => {
  const stages = allRecords.rehabStages;
  const goalSets = [...allRecords.goals.map((g) => [g.id]), RUN_STRENGTH];
  const fullKit = [...new Set(exercisesOf0.flatMap((e) => e.equipment))];
  const injuryOf = (stageId: string) => {
    const bodyArea = stages.find((s) => s.id === stageId)!.scope.bodyArea as string;
    return { id: "inj", status: "active", bodyArea, avoidAreas: [bodyArea], stageId };
  };
  const protectedMissing = (r: ComposeWeekResult, stageId: string) =>
    stages
      .find((s) => s.id === stageId)!
      .include.filter((inc) => inc.protected)
      .filter((inc) => !have(r, (e) => includeMatches(inc, e)));

  // a block's weeks ramp differently (weeks 1 and 4), so both ends are composed
  test.each(stages.map((s) => s.id))("%s: never blocked, protected work present (full kit)", (id) => {
    const p: Person = { equipment: fullKit, injuries: [injuryOf(id)] };
    for (const goals of goalSets)
      for (const week of goals.length > 1 ? [0, 3] : [0]) {
        const r = compose(goals, p, week);
        const at = `${id} ${goals.join("+")} week ${week + 1}`;
        expect(r.verdict, `${at}: ${r.issues.map((i) => i.message).join(" | ")}`).not.toBe("blocked");
        expect(protectedMissing(r, id), at).toEqual([]);
        expect(cites(r, id), at).toBe(true);
      }
  }, 60_000);

  // the app's default profile has no equipment: protected work the kit cannot serve is parked with its reason, not a blocked plan
  test.each(stages.map((s) => s.id))("%s: never blocked with bodyweight only", (id) => {
    const p: Person = { equipment: [], pool: [], minutes: Infinity, experience: null, injuries: [injuryOf(id)] };
    for (const goals of [RUN_STRENGTH, ["stronger_back"], ["jump_higher"]]) {
      const r = compose(goals, p);
      expect(r.verdict, `${id} ${goals.join("+")}: ${r.issues.map((i) => i.message).join(" | ")}`).not.toBe("blocked");
      if (protectedMissing(r, id).length) expect(r.parked.some((x) => x.label.startsWith("protected")), `${id} ${goals.join("+")}`).toBe(true);
    }
  });
});
