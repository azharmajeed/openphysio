import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { finding, injury, testResult } from "@openphysio/core";
import Database from "better-sqlite3";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { expect, test, vi } from "vitest";
import type { AiProvider } from "../ai/index.ts";
import { createApp } from "../app.ts";
import { buildPlanInput } from "../plan/context.ts";
import { PHYSIO_REPORT_SCHEMA, mapTestId } from "./physio-report.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
const migrationsFolder = fileURLToPath(new URL("../../../../packages/core/drizzle", import.meta.url));

// Fixture report text (invented). The stub below is what a model would return for it.
const REPORT = `Physiotherapy assessment, 12 Nov 2026, Dr A. Rao (physiotherapist).
Ankle dorsiflexion knee-to-wall: left 8.5 cm, right 11 cm. Left hip internal rotation limited, tight at end range.
Restrictions: no deep squats or jumping for 4 weeks. Stage advice: stay in early loading, build slowly.`;
const f = (o: Record<string, unknown>) => ({
  testName: null, bodyArea: null, side: null, value: null, unit: null, description: null, who: null, date: null, ...o,
});
const stub = {
  reportedBy: "Dr A. Rao, physiotherapist",
  reportDate: "2026-11-12",
  findings: [
    f({ testName: "Ankle dorsiflexion knee-to-wall", bodyArea: "ankle", side: "left", value: 8.5, unit: "cm" }),
    f({ testName: "Hip internal rotation", bodyArea: "hip", side: "left", description: "Limited, tight at end range" }),
    f({ testName: "Ankle dorsiflexion knee-to-wall", bodyArea: "ankle", value: 11, unit: "cm" }), // sided test, side missing
    f({ testName: "Palpation tenderness", description: "tender" }), // no test id, no body area
    f({ bodyArea: "knee", side: "right" }), // no value or description
  ],
  restrictions: [
    { text: "No deep squats or jumping for 4 weeks", bodyArea: "knee", who: null, date: null },
    { text: " ", bodyArea: null, who: null, date: null },
  ],
  stageAdvice: [{ text: "Stay in early loading, build slowly", bodyArea: null, who: null, date: "2026-11-13" }],
};

function setup(extract: AiProvider["extract"] = async () => stub) {
  const db = drizzle(new Database(":memory:"));
  migrate(db, { migrationsFolder });
  const ai: AiProvider = { chat: vi.fn(), extract: vi.fn(extract) };
  const app = createApp({ token: "t", db, ai, dataDir: mkdtempSync(join(tmpdir(), "pr-")) });
  const h = { authorization: "Bearer t" };
  const upload = (text = REPORT) => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array([1])], "x", { type: "application/pdf" }));
    form.set("kind", "physio-report");
    form.set("text", text);
    return app.request("/api/scans", { method: "POST", body: form, headers: h });
  };
  const decide = (id: string, body: unknown) =>
    app.request(`/api/scans/${id}/decision`, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { ...h, "content-type": "application/json" },
    });
  const listed = async () =>
    (await app.request("/api/scans/clinician-findings", { headers: h })).json() as Promise<Record<string, any>[]>;
  return { db, ai, upload, decide, listed };
}

test("schema is strict-mode friendly: every key required, no extra keys", () => {
  const walk = (n: any): void => {
    if (n?.type === "object") {
      expect([...n.required].sort()).toEqual(Object.keys(n.properties).sort());
      expect(n.additionalProperties).toBe(false);
    }
    Object.values(n ?? {}).forEach((v) => typeof v === "object" && walk(v));
  };
  walk(PHYSIO_REPORT_SCHEMA);
});

test("test ids map on name and side; unsided or mismatched stay free", () => {
  expect(mapTestId("Ankle dorsiflexion, knee to wall", "ankle", "left")).toBe("test-ankle-dorsiflexion-wall");
  expect(mapTestId("ankle dorsiflexion knee-to-wall", null, "right")).toBe("test-ankle-dorsiflexion-wall");
  expect(mapTestId("Ankle dorsiflexion knee-to-wall", "ankle", null)).toBeNull();
  expect(mapTestId("Ankle dorsiflexion knee-to-wall", "knee", "left")).toBeNull();
  expect(mapTestId("Palpation tenderness", "ankle", "left")).toBeNull();
});

test("extraction: scans job, maps ids, free findings keep a body area, unusable items dropped", async () => {
  const s = setup();
  const res = await s.upload();
  const row = await res.json();
  expect(res.status).toBe(201);
  expect(vi.mocked(s.ai.extract).mock.calls[0]![0]).toMatchObject({ feature: "scan-physio-report", input: expect.stringContaining("Dr A. Rao") });
  const items = row.extracted.items;
  expect(row.extracted.dropped).toBe(3); // no body area, no content, blank restriction
  expect(items.map((i: any) => i.kind)).toEqual([
    "clinician-finding",
    "clinician-finding",
    "clinician-finding",
    "clinician-restriction",
    "clinician-stage-advice",
  ]);
  expect(items[0]).toMatchObject({ testId: "test-ankle-dorsiflexion-wall", side: "left", value: 8.5, unit: "cm", who: "Dr A. Rao, physiotherapist", date: "2026-11-12" });
  expect(items[1]).toMatchObject({ testId: null, bodyArea: "hip", description: "Limited, tight at end range" });
  expect(items[2]).toMatchObject({ testId: null, bodyArea: "ankle", value: 11 }); // free: side missing
  expect(items[4]).toMatchObject({ date: "2026-11-13", who: "Dr A. Rao, physiotherapist" });
  expect(await s.db.select().from(finding)).toHaveLength(0); // nothing stored before confirmation
});

test("confirming one by one stores clinician findings with who and when, never a test_result or injury", async () => {
  const s = setup();
  const row = await (await s.upload()).json();
  const ids = row.extracted.items.map((i: { itemId: string }) => i.itemId);
  const r = await (await s.decide(row.id, { approve: [ids[0], ids[3]], reject: [ids[1]] })).json();
  expect(r.status).toBe("pending");
  const rows = await s.db.select().from(finding);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatchObject({ source: "clinician", status: "open", at: Date.parse("2026-11-12T12:00:00Z") });
  expect(await s.db.select().from(testResult)).toHaveLength(0);
  expect(await s.db.select().from(injury)).toHaveLength(0);
  expect(s.db.all(sql`select tbl from sync_receipt`)).toEqual([{ tbl: "finding" }, { tbl: "finding" }]);
  const out = await s.listed();
  expect(out).toHaveLength(2);
  expect(out[0]).toMatchObject({ source: "clinician", comparable: false, testId: "test-ankle-dorsiflexion-wall", value: 8.5, who: "Dr A. Rao, physiotherapist", date: "2026-11-12" });
  expect(out[1]).toMatchObject({ kind: "clinician-restriction", text: "No deep squats or jumping for 4 weeks" });
});

test("plan context uses confirmed clinician items, labelled with source and date, without the clinician name; restrictions bind as constraints", async () => {
  const s = setup();
  const row = await (await s.upload()).json();
  const ids = row.extracted.items.map((i: { itemId: string }) => i.itemId);
  await s.decide(row.id, { approve: [ids[0], ids[3], ids[4]], reject: [ids[1], ids[2]] }); // finding, restriction, stage advice
  const now = Date.now();
  s.db.insert(finding).values({ id: "app-1", updatedAt: now, ruleId: "some-rule", status: "open", source: "app", at: now }).run();
  const built = await buildPlanInput(s.db, { scope: "week" }, now);
  const sent = (built.payload as any).findings as Record<string, any>[];
  expect(sent.find((x) => x.id === "app-1")).toMatchObject({ source: "app" });
  const clin = sent.filter((x) => x.source === "clinician");
  expect(clin.map((x) => x.kind)).toEqual(["clinician-finding", "clinician-restriction", "clinician-stage-advice"]);
  expect(clin[0]).toMatchObject({ testId: "test-ankle-dorsiflexion-wall", value: 8.5, date: "2026-11-12" });
  expect(clin[0]).not.toHaveProperty("who"); // the clinician's name stays on the server and phone
  expect(clin[1]).toMatchObject({ text: "No deep squats or jumping for 4 weeks", bodyArea: "knee" });
  expect(built.ctx.findingIds).toHaveLength(4); // citable by the planner
  expect(built.ctx.injuries).toEqual([expect.objectContaining({ id: expect.stringMatching(/^restriction:/), status: "active", bodyArea: "knee", avoidAreas: ["knee"] })]);
});

test("P10: progress ignores clinician items; they are never test results and are marked not comparable", async () => {
  const s = setup();
  const row = await (await s.upload()).json();
  await s.decide(row.id, { approve: row.extracted.items.map((i: { itemId: string }) => i.itemId), reject: [] });
  expect(await s.db.select().from(testResult)).toHaveLength(0); // app results (the baseline) are the only progress input
  expect((await s.listed()).every((x) => x.comparable === false && x.source === "clinician")).toBe(true);
  const built = await buildPlanInput(s.db, { scope: "week" }, Date.now());
  expect(built.ctx.injuries.every((i) => i.id.startsWith("restriction:"))).toBe(true); // not injuries, no stage
});

test("red flag in the extracted text: nothing saved, stop reply returned", async () => {
  const s = setup(async () => ({
    ...stub,
    findings: [],
    stageAdvice: [],
    restrictions: [{ text: "Patient reports numbness in the saddle area and new loss of bladder control", bodyArea: null, who: null, date: null }],
  }));
  const res = await s.upload();
  expect(await res.json()).toMatchObject({ redFlag: true, reply: expect.any(String) });
  expect(s.db.all(sql`select * from scan_import`)).toHaveLength(0);
});
