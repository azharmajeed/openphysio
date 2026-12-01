import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  composeWeek,
  injury,
  newRow,
  plannedSession,
  planOutline,
  planProposal,
  profile,
  screeningAnswer,
  setLog,
  setSetting,
  workout,
  type PlanProposal,
} from "@openphysio/core";
import { allRecords, composeRecords } from "@openphysio/knowledge";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { AiProvider, ToolCall } from "../ai/index.ts";
import { mockProvider } from "../ai/mock.ts";
import { createApp } from "../app.ts";
import { openDb } from "../db.ts";
import { buildPlanInput } from "../plan/context.ts";
import type { ChatAction } from "./actions.ts";

// A stubbed provider: the model's tool calls and planner answers are scripted. No network.

const WEEK = "2030-01-07";
const goalIds = allRecords.goals.slice(0, 2).map((g) => g.id);
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

let db: ReturnType<typeof openDb>;
beforeEach(async () => {
  db = openDb(mkdtempSync(join(tmpdir(), "s23-")));
  await setSetting(db, "ai.enabled" as never, true as never);
  db.insert(profile)
    .values({ ...newRow(), id: "me", name: "t", goals: goalIds, equipment: ["band", "dumbbell"], trainingDays: [0, 1, 2, 3, 4, 5, 6], sessionMinutes: 90, experience: "some" })
    .run();
});

const item = (exerciseId: string, sets = 3, amount = 10) => ({ exerciseId, block: "main", sets, amount, unit: "reps", restSec: 60, notes: "", muscles: ["quads"] });
function seed(date = day(3), items = [item("goblet_squat")]) {
  const row = { ...newRow(), date, type: "gym" as const, title: "Legs", warmup: [], items, status: "planned" as const };
  db.insert(plannedSession).values(row as never).run();
  return row.id;
}

type Reply = { text: string; redFlag: boolean; actions: ChatAction[]; refusals: string[] };
/** The model calls `call` on turn one and answers on turn two; `extract` serves planner answers. */
function ask(call: Pick<ToolCall, "name" | "input"> | undefined, extract: AiProvider["extract"] = async () => ({}), content = "please change my plan") {
  let n = 0;
  const chat = vi.fn(async () => (call && n++ === 0 ? { text: "", toolCalls: [{ id: "t1", ...call }] } : { text: "ok", toolCalls: [] }));
  const ai: AiProvider = { ...mockProvider, chat, extract: vi.fn(extract) };
  const app = createApp({ token: "t", db, ai });
  const go = async (text = content) =>
    (await (
      await app.request("/api/coach/chat", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer t" },
        body: JSON.stringify({ messages: [{ role: "user", content: text }] }),
      })
    ).json()) as Reply;
  return { ai, chat, go };
}
const only = (r: Reply) => {
  expect(r.refusals).toEqual([]);
  expect(r.actions).toHaveLength(1);
  return r.actions[0]!;
};
const proposalOf = (a: ChatAction) => {
  expect(a.type).toBe("proposal");
  return a as Extract<ChatAction, { type: "proposal" }>;
};

/** Every plan table the server must not write. */
const planRows = () => ({
  sessions: JSON.stringify(db.select().from(plannedSession).all()),
  outlines: db.select().from(planOutline).all().length,
  proposals: db.select().from(planProposal).all().length,
  injuries: JSON.stringify(db.select().from(injury).all()),
  sets: db.select().from(setLog).all().length,
  workouts: db.select().from(workout).all().length,
});

/** A planner answer that passes the validator for this profile: what the rule composer drafts. */
async function good(): Promise<PlanProposal> {
  const built = await buildPlanInput(db, { scope: "week", weekStart: WEEK }, Date.now());
  return composeWeek({ weekStart: WEEK, ctx: built.ctx, goalIds, records: composeRecords(), recordVersion: built.recordVersion }).proposal;
}
const sessionsOf = (p: PlanProposal) => p.changes.flatMap((c) => (c.after ? [c.after] : []));

describe("chat tools end in a proposal or a confirm", () => {
  test("move, swap and dose: a validated PlanProposal in chat mode, session unchanged", async () => {
    const sessionId = seed();
    const before = planRows();
    const calls = [
      { kind: "move", sessionId, toDate: day(4), reason: "busy" },
      { kind: "swap", sessionId, exerciseId: "goblet_squat", toExerciseId: "terminal_knee_extension", reason: "knee" },
      { kind: "volume", sessionId, exerciseId: "goblet_squat", sets: 4, reason: "more" },
    ];
    for (const input of calls) {
      const a = proposalOf(only(await ask({ name: "propose_plan_change", input }).go()));
      expect(a.proposal).toMatchObject({ scope: "session", source: "chat", model: null });
      expect(a.verdict.verdict).not.toBe("blocked");
      const s = a.proposal.changes[0]!;
      expect(s.before!.sessionId).toBe(sessionId);
      expect(s.after!.reason.text).toBe(input.reason);
    }
    expect(planRows()).toEqual(before);
  });

  test("shorten today to N minutes: trimmed by the length check, nothing applied", async () => {
    const items = ["goblet_squat", "band_row", "glute_bridge", "plank", "bird_dog", "dead_bug"].map((e) => item(e, 4, 12));
    seed(day(0), items);
    const before = planRows();
    const a = proposalOf(only(await ask({ name: "shorten_session", input: { minutes: 15 } }).go()));
    expect(a.proposal.changes[0]!.after!.items.length).toBeLessThan(items.length);
    expect(a.proposal.changes[0]!.after!.items.length).toBeGreaterThan(0);
    expect(a.verdict.repairs.map((r) => r.message).join()).toMatch(/Trimmed .* 15 minutes/);
    expect(planRows()).toEqual(before);
    // a session that already fits is refused, and so is nothing to shorten
    const fits = await ask({ name: "shorten_session", input: { minutes: 240 } }).go();
    expect(fits.actions).toEqual([]);
    expect(fits.refusals[0]).toMatch(/^refused: /);
    expect((await ask({ name: "shorten_session", input: { minutes: 1 } }).go()).refusals[0]).toMatch(/between 5 and 240/);
  });

  test("bigger changes and the outline go through the plan loop with ask", async () => {
    const p = await good();
    for (const [name, input] of [
      ["redraft_plan", { scope: "week", ask: "more knee work" }],
      ["edit_outline", { ask: "make week 4 a deload" }],
    ] as const) {
      const t = ask({ name, input }, async () => p as never);
      const a = proposalOf(only(await t.go()));
      expect(a.tool).toBe(name);
      expect(a.proposal.source).toBe("chat");
      expect(a.proposal.scope).toBe(name === "edit_outline" ? "outline" : "week");
      expect(a.verdict.verdict).not.toBe("blocked");
      const sent = (t.ai.extract as ReturnType<typeof vi.fn>).mock.calls[0]![0].input as string;
      expect(JSON.parse(sent).ask).toBe(input.ask);
    }
  });

  test("injury stage: confirm card with the stage criteria, nothing written", async () => {
    const stage = allRecords.rehabStages.find((r) => r.scope.bodyArea === "achilles")!;
    const injuryId = newRow().id;
    db.insert(injury).values({ ...newRow(), id: injuryId, bodyArea: "achilles", status: "active" }).run();
    const before = planRows();
    const a = only(await ask({ name: "set_injury_stage", input: { injuryId, stageId: stage.id } }).go());
    expect(a).toMatchObject({ type: "confirm", action: "set_injury_stage", args: { injuryId, stageId: stage.id, name: stage.name } });
    expect((a as unknown as { args: { progressCriteria: unknown[] } }).args.progressCriteria.length).toBeGreaterThan(0);
    expect(planRows()).toEqual(before);
    const wrongArea = allRecords.rehabStages.find((r) => r.scope.bodyArea !== "achilles")!;
    for (const input of [{ injuryId: "nope", stageId: stage.id }, { injuryId, stageId: wrongArea.id }, { injuryId, stageId: "zzz" }])
      expect((await ask({ name: "set_injury_stage", input }).go()).refusals[0]).toMatch(/^refused: /);
  });

  test("re-test and log a set: confirm actions, bad input refused", async () => {
    const rule = allRecords.retestRules[0]!;
    const r = only(await ask({ name: "start_retest", input: {} }).go());
    expect(r).toMatchObject({ type: "confirm", action: "start_retest", args: { retestRuleId: rule.id, testIds: rule.testIds } });
    expect((await ask({ name: "start_retest", input: { testIds: ["zzz"] } }).go()).refusals[0]).toMatch(/not part of the re-test/);
    const l = only(await ask({ name: "log_set", input: { exerciseId: "goblet_squat", reps: 10, loadKg: 16, rpe: 7 } }).go());
    expect(l).toMatchObject({ type: "confirm", action: "log_set", args: { exerciseId: "goblet_squat", reps: 10, loadKg: 16, rpe: 7 } });
    for (const input of [{ exerciseId: "zzz", reps: 5 }, { exerciseId: "goblet_squat" }, { exerciseId: "goblet_squat", reps: 5, rpe: 11 }])
      expect((await ask({ name: "log_set", input }).go()).refusals[0]).toMatch(/^refused: /);
    expect(planRows().sets).toBe(0);
  });
});

describe("unsafe asks and red flags", () => {
  const unsafeBlocked = async () => {
    db.insert(injury).values({ ...newRow(), bodyArea: "lower_back", avoidAreas: ["lower_back"], status: "active" }).run();
    const p = await good();
    const s = sessionsOf(p)[0]!;
    s.items = [{ ...s.items[0]!, exerciseId: "deadlift", unit: "reps", sets: 3, amount: 5 }];
    return p;
  };

  test("an unsafe chat ask is repaired by the validator", async () => {
    const p = await good();
    const row = sessionsOf(p).find((s) => s.items.some((i) => i.exerciseId === "band_row"))!.items.find((i) => i.exerciseId === "band_row")!;
    row.sets = 9;
    const a = proposalOf(only(await ask({ name: "redraft_plan", input: { scope: "week", ask: "lots of rows" } }, async () => p as never).go()));
    expect(a.verdict.verdict).toBe("repaired");
    expect(a.verdict.repairs.length).toBeGreaterThan(0);
  });

  test("still blocked after the repair turn: refused with the rules fallback, no action", async () => {
    const p = await unsafeBlocked();
    const t = ask({ name: "redraft_plan", input: { scope: "week", ask: "deadlifts please" } }, async () => p as never);
    const r = await t.go();
    expect(r.actions).toEqual([]);
    expect(r.refusals[0]).toMatch(/^refused: .*knowledge rules/);
    expect(t.ai.extract).toHaveBeenCalledTimes(2); // first answer + one repair turn
  });

  test("a red flag in the message stops before any model call", async () => {
    const t = ask({ name: "redraft_plan", input: { scope: "week", ask: "x" } });
    const r = await t.go("I have chest pain, make my workout shorter");
    expect(r).toMatchObject({ redFlag: true, actions: [], refusals: [] });
    expect(t.chat).not.toHaveBeenCalled();
    expect(t.ai.extract).not.toHaveBeenCalled();
  });

  test("a red flag in the model's ask, or an open screening stop, stops the planner call", async () => {
    const t = ask({ name: "redraft_plan", input: { scope: "week", ask: "I fainted, plan something light" } });
    const r = await t.go();
    expect(r.actions).toEqual([]);
    expect(r.refusals[0]).toMatch(/stop training/i);
    expect(t.ai.extract).not.toHaveBeenCalled();

    const item = allRecords.screeningItems.find((i) => i.kind === "red-flag" && "answer" in i.stopWhen)!;
    db.insert(screeningAnswer).values({ ...newRow(), itemId: item.id, answer: (item.stopWhen as { answer: string }).answer === "yes" ? true : "no", at: Date.now() } as never).run();
    const u = ask({ name: "redraft_plan", input: { scope: "week", ask: "more legs" } });
    expect((await u.go()).refusals[0]).toMatch(/stop training/i);
    expect(u.ai.extract).not.toHaveBeenCalled();
  });

  test("AI switched off: the planner tools are refused with the reason, nothing else breaks", async () => {
    await setSetting(db, "ai.enabled" as never, false as never);
    const sessionId = seed();
    const t = ask({ name: "redraft_plan", input: { scope: "week", ask: "more legs" } }, async () => {
      const { AiConsentError } = await import("../ai/index.ts");
      throw new AiConsentError("AI is switched off");
    });
    expect((await t.go()).refusals[0]).toMatch(/switched off/);
    expect(sessionId).toBeTruthy();
  });
});

describe("chat proposals cite their records (R9, AC-2)", () => {
  const doseIds = new Set(allRecords.doseGuidelines.map((d) => d.id));
  const ruleIds = new Set(allRecords.sessionRules.map((d) => d.id));
  const stageIds = new Set(allRecords.rehabStages.map((d) => d.id));
  const repairsOfCitations = (a: Extract<ChatAction, { type: "proposal" }>) => a.verdict.repairs.filter((r) => /citation/i.test(r.message));

  test("swap and dose change: the changed item cites the dose record it was dosed from, session reason carries the text", async () => {
    const sessionId = seed();
    for (const input of [
      { kind: "swap", sessionId, exerciseId: "goblet_squat", toExerciseId: "terminal_knee_extension", reason: "knee" },
      { kind: "volume", sessionId, exerciseId: "goblet_squat", sets: 4, reason: "more" },
    ]) {
      const a = proposalOf(only(await ask({ name: "propose_plan_change", input }).go()));
      const after = a.proposal.changes[0]!.after!;
      const changed = after.items.find((i) => i.exerciseId === (input.toExerciseId ?? input.exerciseId))!;
      expect(changed.reason.recordIds.some((id) => doseIds.has(id))).toBe(true);
      expect(changed.reason.text).toBe(input.reason);
      expect(after.reason.recordIds.length).toBeGreaterThan(0);
      expect(repairsOfCitations(a)).toEqual([]);
      for (const id of changed.reason.recordIds) expect(a.proposal.recordIds).toContain(id);
    }
  });

  test("swap: the new exercise is dosed from the record the composer would pick (quality and experience in scope)", async () => {
    const sessionId = seed(day(3), [item("goblet_squat", 3, 10)]);
    const a = proposalOf(only(await ask({ name: "propose_plan_change", input: { kind: "swap", sessionId, exerciseId: "goblet_squat", toExerciseId: "bodyweight_squat", reason: "easier" } }).go()));
    const nu = a.proposal.changes[0]!.after!.items.find((i) => i.exerciseId === "bodyweight_squat")!;
    // the record's range is 4-8 reps: 10 reps is clamped into it (an unscoped query finds no record and leaves 10)
    expect(nu.amount).toBe(8);
    expect(nu.reason.recordIds.some((id) => doseIds.has(id))).toBe(true);
  });

  test("injury-related change also cites the rehab stage record", async () => {
    const stage = allRecords.rehabStages.find((r) => r.scope.bodyArea === "knee")!;
    db.insert(injury).values({ ...newRow(), bodyArea: "knee", avoidAreas: [], status: "active", stageId: stage.id }).run();
    const sessionId = seed();
    const a = proposalOf(only(await ask({ name: "propose_plan_change", input: { kind: "swap", sessionId, exerciseId: "goblet_squat", toExerciseId: "terminal_knee_extension", reason: "knee" } }).go()));
    const ids = a.proposal.changes[0]!.after!.items.flatMap((i) => i.reason.recordIds);
    expect(ids.some((id) => stageIds.has(id))).toBe(true);
    expect(ids.some((id) => doseIds.has(id))).toBe(true);
    expect(repairsOfCitations(a)).toEqual([]);
  });

  test("move cites the session rule; untouched items keep the reason stored with the session", async () => {
    const sessionId = seed();
    const row = db.select().from(plannedSession).all()[0]!;
    db.update(plannedSession).set({ reasons: [{ scope: "item", exerciseId: "goblet_squat", text: "legs", recordIds: [[...doseIds][0]!], findingIds: [] }] } as never).run();
    void row;

    const a = proposalOf(only(await ask({ name: "propose_plan_change", input: { kind: "move", sessionId, toDate: day(4), reason: "busy" } }).go()));
    const after = a.proposal.changes[0]!.after!;
    expect(after.reason.recordIds.some((id) => ruleIds.has(id))).toBe(true);
    expect(after.items.find((i) => i.exerciseId === "goblet_squat")!.reason).toMatchObject({ text: "legs", recordIds: [[...doseIds][0]!] });
  });

  test("shorten cites the session rule, and every kept item has a source", async () => {
    seed(day(0), ["goblet_squat", "band_row", "glute_bridge", "plank", "bird_dog", "dead_bug"].map((e) => item(e, 4, 12)));
    const a = proposalOf(only(await ask({ name: "shorten_session", input: { minutes: 15 } }).go()));
    const after = a.proposal.changes[0]!.after!;
    expect(after.reason.recordIds.some((id) => ruleIds.has(id))).toBe(true);
    expect(after.items.length).toBeGreaterThan(0);
    for (const i of after.items) expect(i.reason.recordIds.length).toBeGreaterThan(0);
    expect(repairsOfCitations(a)).toEqual([]);
  });
});
