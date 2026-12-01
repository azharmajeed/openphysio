import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { injury, newRow, profile, screeningAnswer, setSetting } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createApp } from "../app.ts";
import { openDb } from "../db.ts";
import { maxShown } from "./assist.ts";
import { mockProvider } from "./mock.ts";
import { AiConsentError, type AiProvider } from "./types.ts";

// Stubbed providers only: no network, no spend.

let db: ReturnType<typeof openDb>;
beforeEach(() => {
  db = openDb(mkdtempSync(join(tmpdir(), "s24-")));
  db.insert(profile)
    .values({ ...newRow(), id: "me", name: "t", goals: allRecords.goals.slice(0, 2).map((g) => g.id), equipment: ["band", "dumbbell"], trainingDays: [0, 1, 2, 3, 4, 5, 6], sessionMinutes: 60, experience: "some" })
    .run();
});

const post = (ai: AiProvider, path: string, body: unknown) =>
  createApp({ token: "t", db, ai }).request(`/api/ai/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer t" },
    body: JSON.stringify(body),
  });
const stub = (answer: unknown) => {
  const extract = vi.fn<AiProvider["extract"]>(async () => answer as Record<string, unknown>);
  return { ai: { ...mockProvider, extract } as AiProvider, extract };
};

describe("POST /api/ai/extract", () => {
  const body = { screen: "set-log", schemaName: "set-log", transcript: "ten reps at sixteen kilos" };

  test("fills fields, flags uncertain ones, ledger feature extract", async () => {
    const { ai, extract } = stub({ fields: { reps: 10, loadKg: 16 }, uncertain: ["loadKg"] });
    const res = await post(ai, "extract", body);
    expect(await res.json()).toEqual({ redFlag: false, fields: { reps: 10, loadKg: 16 }, uncertain: ["loadKg"] });
    expect(extract.mock.calls[0]![0]).toMatchObject({ feature: "extract", maxTokens: 400 });
    expect(extract.mock.calls[0]![0].schema).toMatchObject({ required: ["fields", "uncertain"] });
  });

  test("a field the schema rejects is dropped, not written; unknown fields too", async () => {
    const { ai } = stub({ fields: { reps: 9000, loadKg: 20, bogus: 1 }, uncertain: ["reps", "bogus", "loadKg"] });
    expect(await (await post(ai, "extract", body)).json()).toMatchObject({ fields: { loadKg: 20 }, uncertain: ["loadKg"] });
  });

  test("a red flag stops before any model call", async () => {
    const { ai, extract } = stub({ fields: {}, uncertain: [] });
    const r = await (await post(ai, "extract", { ...body, schemaName: "pain-entry", transcript: "I have chest pain when I run" })).json();
    expect(r).toMatchObject({ redFlag: true, fields: {} });
    expect(extract).not.toHaveBeenCalled();
  });

  test("AI off or no consent: 403 consent_required, so the phone uses its own parser", async () => {
    const ai: AiProvider = { ...mockProvider, extract: async () => { throw new AiConsentError("AI is off"); } };
    const res = await post(ai, "extract", body);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "consent_required" });
  });

  test("unknown schema name, empty or very long transcript: 400", async () => {
    const { ai, extract } = stub({});
    for (const b of [{ ...body, schemaName: "nope" }, { ...body, transcript: " " }, { ...body, transcript: "x".repeat(2001) }, { ...body, schemaName: "toString" }])
      expect((await post(ai, "extract", b)).status).toBe(400);
    expect(extract).not.toHaveBeenCalled();
  });
});

describe("POST /api/ai/suggest", () => {
  const routine = { name: "Legs", items: [{ exerciseId: "goblet_squat", sets: 3, amount: 10, unit: "reps" }] };
  const req = { routine, recentLogs: [{ exerciseId: "goblet_squat", date: "2030-01-01", reps: 10 }] };
  const ids = (r: { suggestions: { exerciseId: string }[] }) => r.suggestions.map((s) => s.exerciseId);

  test("at most maxShown, with reasons; unknown, duplicate and in-routine ids dropped; ledger feature suggest", async () => {
    const pool = ["band_row", "glute_bridge", "plank", "bird_dog", "dead_bug"];
    const { ai, extract } = stub({
      suggestions: [{ exerciseId: "goblet_squat", reason: "x" }, { exerciseId: "zzz", reason: "x" }, ...pool.map((exerciseId) => ({ exerciseId, reason: `train ${exerciseId}` })), { exerciseId: "band_row", reason: "again" }],
    });
    const r = await (await post(ai, "suggest", req)).json();
    expect(r.suggestions.length).toBe(maxShown());
    expect(ids(r)).toEqual(pool.slice(0, maxShown()));
    expect(r.suggestions[0]).toMatchObject({ reason: "train band_row", sets: expect.any(Number), amount: expect.any(Number) });
    expect(extract.mock.calls[0]![0]).toMatchObject({ feature: "suggest" });
    const sent = JSON.parse(extract.mock.calls[0]![0].input as string);
    expect(sent.max).toBe(maxShown());
    expect(sent.candidates).not.toContain("goblet_squat");
  });

  test("injuries: the model is told, and a conflicting pick comes back with a caution, not blocked", async () => {
    db.insert(injury).values({ ...newRow(), bodyArea: "knee", avoidAreas: ["knee"], status: "active", stageId: "rehab-knee-1" }).run();
    const { ai, extract } = stub({ suggestions: [{ exerciseId: "goblet_squat_jump", reason: "power" }, { exerciseId: "jump_squat", reason: "power" }, { exerciseId: "box_jump", reason: "power" }] });
    const r = await (await post(ai, "suggest", { ...req, routine: { items: [] } })).json();
    expect(JSON.parse(extract.mock.calls[0]![0].input as string).injuries).toEqual([{ bodyArea: "knee", avoidAreas: ["knee"], stageId: "rehab-knee-1" }]);
    const risky = r.suggestions.filter((s: { cautions: string[] }) => s.cautions.length);
    expect(risky.length).toBeGreaterThan(0);
    expect(risky[0].cautions[0]).toMatch(/Safer swap|knee|rehab/i);
  });

  test("an open red flag answer stops before any model call", async () => {
    const item = allRecords.screeningItems.find((i) => i.kind === "red-flag" && "answer" in i.stopWhen)!;
    db.insert(screeningAnswer).values({ ...newRow(), itemId: item.id, answer: (item.stopWhen as { answer: unknown }).answer, at: Date.now() } as never).run();
    const { ai, extract } = stub({ suggestions: [] });
    expect(await (await post(ai, "suggest", req)).json()).toMatchObject({ redFlag: true, suggestions: [] });
    expect(extract).not.toHaveBeenCalled();
  });

  test("AI off: 403 so the phone shows only the knowledge suggestions; bad body: 400", async () => {
    await setSetting(db, "ai.enabled" as never, false as never);
    const ai: AiProvider = { ...mockProvider, extract: async () => { throw new AiConsentError("off"); } };
    expect((await post(ai, "suggest", req)).status).toBe(403);
    expect((await post(ai, "suggest", { routine: {} })).status).toBe(400);
  });
});
