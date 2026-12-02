import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  composeWeek,
  finding,
  injury,
  morningCheck,
  newRow,
  scanImport,
  painEntry,
  profile,
  setLog,
  setSetting,
  workout,
  type PlanProposal,
} from "@openphysio/core";
import { allRecords, composeRecords } from "@openphysio/knowledge";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { openrouterProvider } from "../ai/openrouter.ts";
import { createApp } from "../app.ts";
import { aiUsage, openDb } from "../db.ts";
import { buildPlanInput } from "./context.ts";

// Recorded OpenRouter replies, served by a stub fetch. No network.

const MODEL = "anthropic/claude-sonnet-5.5";
const WEEK = "2030-01-07";
const REQ = { scope: "week" as const, weekStart: WEEK };
const goalIds = allRecords.goals.slice(0, 2).map((g) => g.id);
const ruleId = allRecords.findingRules[0]!.id;

let db: ReturnType<typeof openDb>;
const set = (key: string, value: unknown) => setSetting(db, key as never, value as never);

beforeEach(async () => {
  db = openDb(mkdtempSync(join(tmpdir(), "s22-")));
  await set("ai.enabled", true);
  await set("ai.consent.openrouter", true);
  const now = Date.now();
  db.insert(profile)
    .values({
      ...newRow(now),
      id: "me",
      name: "Zaphod Beeblebrox",
      birthYear: 1987,
      goals: goalIds,
      equipment: ["dumbbell", "band"],
      trainingDays: [1, 3, 5],
      sessionMinutes: 45,
      experience: "some",
    })
    .run();
  // Avoid area lower back, no stage record: deadlifts and squats are out for this person.
  db.insert(injury)
    .values({
      ...newRow(now),
      id: "inj-1",
      bodyArea: "lower_back",
      side: "both",
      avoidAreas: ["lower_back"],
      description: "SECRET-DESCRIPTION",
      historyTranscript: "SECRET-TRANSCRIPT",
      behaviour: ["worse after sitting"],
      irritability: "moderate",
    })
    .run();
  db.insert(workout)
    .values({ ...newRow(now), id: "w1", type: "gym", startedAt: now - 2 * 86_400_000, durationS: 2400, notes: "SECRET-NOTE" })
    .run();
  db.insert(setLog).values({ ...newRow(now), workoutId: "w1", exerciseId: "bodyweight_squat", setIndex: 0, reps: 10, rpe: 7 }).run();
  db.insert(painEntry).values({ ...newRow(now), bodyArea: "knee", score: 3, kind: "ache", at: now - 86_400_000 }).run();
  db.insert(morningCheck).values({ ...newRow(now), injuryId: "inj-1", dueAt: now - 86_400_000, answer: "same", at: now - 80_000_000 }).run();
  db.insert(finding).values({ ...newRow(now), id: "finding-1", ruleId, status: "open", source: "app", at: now }).run();
});

const reply = (content: unknown, cost = 0.05) => ({
  model: MODEL,
  choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }],
  usage: { prompt_tokens: 100, completion_tokens: 50, cost },
});
/** Serves the replies in order, then repeats the last. */
const stub = (...replies: unknown[]) => {
  let n = 0;
  return vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify(replies[Math.min(n++, replies.length - 1)])),
  );
};
const appWith = (f: unknown) =>
  createApp({ token: "t", db, ai: openrouterProvider({ apiKey: "k", model: MODEL, db, fetch: f as typeof fetch }) });
const propose = (app: ReturnType<typeof createApp>, body: unknown = REQ) =>
  app.request("/api/plan/propose", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer t" },
    body: JSON.stringify(body),
  });
const bodyOf = (f: ReturnType<typeof stub>, call = 0) => JSON.parse(f.mock.calls[call]![1]!.body as string);

/** A proposal that passes the validator for this person: what the rule composer drafts. */
async function good(): Promise<PlanProposal> {
  const built = await buildPlanInput(db, REQ, Date.now());
  return composeWeek({ weekStart: WEEK, ctx: built.ctx, goalIds, records: composeRecords(), recordVersion: built.recordVersion }).proposal;
}
const sessionsOf = (p: PlanProposal) => p.changes.flatMap((c) => (c.after ? [c.after] : []));
const out = async (r: Response) => (await r.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("plan loop", () => {
  test("valid proposal: strict schema call, passed, cost and version returned, ledger row", async () => {
    const p = await good();
    expect(sessionsOf(p).length).toBeGreaterThan(0);
    const f = stub(reply(p));
    const res = await propose(appWith(f));
    expect(res.status).toBe(200);
    const b = await out(res);
    expect(b).toMatchObject({ ok: true, repairTurn: false, costUsd: 0.05, model: MODEL });
    expect(b.verdict.verdict).toBe("passed");
    expect(b.recordVersion).toMatch(/^[0-9a-f]{12}$/);
    expect(b.proposal.recordVersion).toBe(b.recordVersion);
    expect(b.proposal.source).toBe("auto");
    expect(b.strippedCitations).toEqual([]);
    expect(f).toHaveBeenCalledTimes(1);
    const sent = bodyOf(f);
    expect(sent).toMatchObject({
      model: MODEL,
      provider: { require_parameters: true },
      response_format: { type: "json_schema", json_schema: { strict: true } },
    });
    expect(sent.max_tokens).toBeGreaterThan(1024);
    expect(sent.response_format.json_schema.schema.properties).toHaveProperty("changes");
    const rows = await db.select().from(aiUsage);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ feature: "planner", provider: "openrouter", costUsd: 0.05 });
  });

  test("privacy: the request body has none of the excluded data, and the allowed data is there", async () => {
    const f = stub(reply(await good()));
    const at = Date.now();
    db.insert(scanImport).values({ ...newRow(at), id: "scan-1", kind: "physio-report", fileRef: "x.pdf", status: "approved", extracted: { items: [{ itemId: "i1", kind: "clinician-restriction", text: "No jumping", bodyArea: "knee", who: "Dr Slartibartfast", date: "2026-11-12", decision: "approve" }] } }).run();
    db.insert(finding).values({ ...newRow(at), id: "cf-1", ruleId: "clinician:scan-1:i1", source: "clinician", at }).run();
    await propose(appWith(f), { ...REQ, ask: "keep it short" });
    const raw = f.mock.calls[0]![1]!.body as string;
    for (const secret of ["Zaphod", "Beeblebrox", "Slartibartfast", "1987", "SECRET-DESCRIPTION", "SECRET-TRANSCRIPT", "SECRET-NOTE", "strava", "Strava", "scan"])
      expect(raw).not.toContain(secret);
    const user = bodyOf(f).messages.find((m: { role: string }) => m.role === "user").content as string;
    const ctx = JSON.parse(user.slice(user.indexOf("{")));
    expect(ctx.profile).toMatchObject({ ageBand: "18-39", experience: "some", rankedGoalIds: goalIds, sessionMinutes: 45 });
    expect(ctx.profile).not.toHaveProperty("name");
    expect(ctx.profile).not.toHaveProperty("birthYear");
    expect(ctx.injuries[0]).toMatchObject({ area: "lower_back", side: "both", irritability: "moderate", behaviour: ["worse after sitting"] });
    expect(ctx.injuries[0]).not.toHaveProperty("description");
    expect(ctx.findings[0]).toEqual({ id: "finding-1", ruleId, status: "open", source: "app" });
    expect(ctx.findings[1]).toMatchObject({ id: "cf-1", source: "clinician", text: "No jumping", date: "2026-11-12" });
    expect(ctx.findings[1]).not.toHaveProperty("who");
    expect(ctx.recentSessions[0]).toMatchObject({ type: "gym", sets: 1, avgRpe: 7 });
    expect(ctx.recentSessions[0]).not.toHaveProperty("notes");
    expect(ctx.painReports[0]).toMatchObject({ area: "knee", score: 3 });
    expect(ctx.morningChecks[0]).toMatchObject({ injuryId: "inj-1", outcome: "same" });
    expect(ctx.ask).toBe("keep it short");
    // records are selected by scope keys: the user's goals are in, an unrelated goal is not
    expect(ctx.records.goals.map((g: { id: string }) => g.id)).toEqual(goalIds);
    expect(ctx.records.doseGuidelines.length).toBeGreaterThan(0);
    // exercises the injury rules out are not offered
    expect(ctx.exercises.map((e: { id: string }) => e.id)).not.toContain("deadlift");
  });

  test("invalid JSON: one repair turn that says what was wrong, then a valid answer", async () => {
    const f = stub(reply("sorry, here is your plan: {"), reply(await good()));
    const b = await out(await propose(appWith(f)));
    expect(b).toMatchObject({ ok: true, repairTurn: true });
    expect(b.costUsd).toBeCloseTo(0.1);
    expect(f).toHaveBeenCalledTimes(2);
    const second = bodyOf(f, 1).messages.find((m: { role: string }) => m.role === "user").content as string;
    expect(second).toContain("rejected");
    expect(second).toContain("not valid JSON");
    expect(second).toContain(allRecords.goals[0]!.id); // citable record ids
  });

  test("schema-invalid twice: typed failure with the rules fallback, no third call", async () => {
    const f = stub(reply({ scope: "week" }), reply("nope"));
    const res = await propose(appWith(f));
    expect(res.status).toBe(422);
    expect(await out(res)).toMatchObject({ ok: false, failure: "invalid_output", fallback: "rules", repairTurn: true });
    expect(f).toHaveBeenCalledTimes(2);
  });

  test("unsafe dose: the validator repairs it, no repair turn", async () => {
    const p = await good();
    const row = sessionsOf(p).find((s) => s.type === "home")!.items.find((i) => i.exerciseId === "band_row")!;
    row.sets = 6;
    const f = stub(reply(p));
    const b = await out(await propose(appWith(f)));
    expect(b).toMatchObject({ ok: true, repairTurn: false });
    expect(b.verdict.verdict).toBe("repaired");
    expect(b.verdict.repairs.length).toBeGreaterThan(0);
    expect(f).toHaveBeenCalledTimes(1);
    const after = b.proposal.changes.flatMap((c: any) => (c.after ? [c.after] : [])); // eslint-disable-line @typescript-eslint/no-explicit-any
    const had = sessionsOf(p).flatMap((s) => s.items.map((i) => i.sets));
    expect(Math.max(...after.flatMap((s: any) => s.items.map((i: any) => i.sets)))).toBeLessThan(Math.max(...had)); // eslint-disable-line @typescript-eslint/no-explicit-any
  });

  // A session of nothing but a lift the injury rules out has no safe remainder: the validator blocks it.
  const unsafe = async () => {
    const p = await good();
    const s = sessionsOf(p)[0]!;
    s.items = [{ ...s.items[0]!, exerciseId: "deadlift", unit: "reps", sets: 3, amount: 5 }];
    return p;
  };

  test("blocked, then fixed by the repair turn", async () => {
    const f = stub(reply(await unsafe()), reply(await good()));
    const b = await out(await propose(appWith(f)));
    expect(b).toMatchObject({ ok: true, repairTurn: true });
    expect(f).toHaveBeenCalledTimes(2);
    const second = bodyOf(f, 1).messages.find((m: { role: string }) => m.role === "user").content as string;
    expect(second).toContain("Validator issues");
  });

  test("still blocked after the repair turn: typed failure, rules fallback, cost counted", async () => {
    const f = stub(reply(await unsafe()));
    const res = await propose(appWith(f));
    expect(res.status).toBe(422);
    const b = await out(res);
    expect(b).toMatchObject({ ok: false, failure: "blocked", fallback: "rules", repairTurn: true });
    expect(b.issues.length).toBeGreaterThan(0);
    expect(b.costUsd).toBeCloseTo(0.1);
    expect(f).toHaveBeenCalledTimes(2);
  });

  test("a flare on the knee: an AI proposal that loads it is repaired like a composed one (AC-22)", async () => {
    const now = Date.now();
    db.insert(injury).values({ ...newRow(now), id: "inj-2", bodyArea: "knee", side: "left" }).run();
    db.insert(morningCheck).values({ ...newRow(now), injuryId: "inj-2", dueAt: now - 3_600_000, answer: "flare", at: now - 1_800_000 }).run();
    const p = await good();
    const home = sessionsOf(p).find((s) => s.type === "home")!;
    home.items.push({ ...home.items[0]!, exerciseId: "bodyweight_squat", unit: "reps", sets: 3, amount: 10 });
    const f = stub(reply(p));
    const b = await out(await propose(appWith(f)));
    expect(b.ok).toBe(true);
    expect(b.verdict.verdict).toBe("repaired");
    expect(b.verdict.repairs.some((r: { message: string }) => /flare/.test(r.message))).toBe(true);
    expect(JSON.stringify(b.proposal)).not.toContain("bodyweight_squat");
    expect(f).toHaveBeenCalledTimes(1);
  });

  test("fabricated citations are stripped and flagged", async () => {
    const p = await good();
    p.recordIds.push("record-made-up");
    sessionsOf(p)[0]!.items[0]!.reason.recordIds.push("dose-made-up");
    const b = await out(await propose(appWith(stub(reply(p)))));
    expect(b.ok).toBe(true);
    expect(b.strippedCitations.map((x: { recordId: string }) => x.recordId).sort()).toEqual(["dose-made-up", "record-made-up"]);
    expect(JSON.stringify(b.proposal)).not.toContain("made-up");
  });

  test("a record that exists but was not sent counts as fabricated", async () => {
    const p = await good();
    const unsent = allRecords.goals.find((g) => !goalIds.includes(g.id))!.id;
    sessionsOf(p)[0]!.reason.recordIds.push(unsent);
    const b = await out(await propose(appWith(stub(reply(p)))));
    expect(b.strippedCitations.map((x: { recordId: string }) => x.recordId)).toEqual([unsent]);
  });
});

describe("refusals before any model call", () => {
  const never = () => {
    const f = stub(reply({}));
    return { f, app: appWith(f) };
  };

  test("cap reached: 429 cap_reached with the rules fallback", async () => {
    await set("ai.monthlyCapUsd", 1);
    await db.insert(aiUsage).values({ at: Date.now(), feature: "chat", provider: "openrouter", model: "m", costUsd: 1.5 });
    const { f, app } = never();
    const res = await propose(app);
    expect(res.status).toBe(429);
    expect(await out(res)).toMatchObject({ code: "cap_reached", fallback: "rules" });
    expect(f).not.toHaveBeenCalled();
  });

  test("AI off: 403 consent_required", async () => {
    await set("ai.enabled", false);
    const { f, app } = never();
    const res = await propose(app);
    expect(res.status).toBe(403);
    expect(await out(res)).toMatchObject({ code: "consent_required", fallback: "rules" });
    expect(f).not.toHaveBeenCalled();
  });

  test("no consent recorded for the provider: 403 from the adapter, no request sent", async () => {
    await set("ai.consent.openrouter", false);
    const { f, app } = never();
    const res = await propose(app);
    expect(res.status).toBe(403);
    expect(await out(res)).toMatchObject({ code: "consent_required", fallback: "rules" });
    expect(f).not.toHaveBeenCalled();
  });

  test("red flag in the ask: typed failure, no model call", async () => {
    const { f, app } = never();
    const res = await propose(app, { ...REQ, ask: "I have chest pain when I run" });
    expect(res.status).toBe(422);
    expect(await out(res)).toMatchObject({ ok: false, failure: "red_flag", fallback: "rules", costUsd: 0 });
    expect(f).not.toHaveBeenCalled();
  });

  test("bad requests are 400", async () => {
    const { app } = never();
    expect((await propose(app, { scope: "year" })).status).toBe(400);
    expect((await propose(app, { scope: "week", weekStart: "monday" })).status).toBe(400);
    expect((await propose(app, { scope: "week", ask: "" })).status).toBe(400);
  });
});
