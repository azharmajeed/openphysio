import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setSetting } from "@openphysio/core";
import { eq } from "drizzle-orm";
import { beforeEach, expect, test, vi } from "vitest";
import { createApp } from "../app.ts";
import { aiUsage, openDb } from "../db.ts";
import { createProvider } from "./index.ts";
import { openrouterProvider } from "./openrouter.ts";
import { AiCapError, AiConsentError } from "./types.ts";

const user = (content: string) => [{ role: "user" as const, content }];
const reply = (cost: number, message: object = { content: "ok" }) => ({
  model: "m",
  choices: [{ message }],
  usage: { prompt_tokens: 10, completion_tokens: 5, cost },
});
const stub = (body: unknown, status = 200) =>
  vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify(body), { status }),
  );
const asFetch = (f: unknown) => f as typeof fetch;

let db: ReturnType<typeof openDb>;
// Consent keys are not in the typed defaults; the rows are plain app_setting rows.
const set = (key: string, value: unknown) => setSetting(db, key as never, value as never);
beforeEach(async () => {
  db = openDb(mkdtempSync(join(tmpdir(), "s21-")));
  await set("ai.enabled", true);
  await set("ai.consent.openrouter", true);
});
const mk = (f: unknown, firstRunCapUsd?: number) =>
  openrouterProvider({ apiKey: "k", model: "m", db, fetch: asFetch(f), firstRunCapUsd });

test("chat: request shape (require_parameters, tools, usage), tool_calls parsed, ledger row", async () => {
  const f = stub(
    reply(0.01, {
      content: "hi",
      tool_calls: [{ id: "c1", type: "function", function: { name: "t", arguments: '{"a":1}' } }],
    }),
  );
  const tools = [{ name: "t", description: "d", input_schema: { type: "object" } }];
  const r = await mk(f).chat({ system: "s", messages: user("yo"), tools, feature: "planner" });
  expect(r).toEqual({ text: "hi", toolCalls: [{ id: "c1", name: "t", input: { a: 1 } }] });
  const [url, init] = f.mock.calls[0]!;
  expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
  expect(init?.headers).toMatchObject({ authorization: "Bearer k" });
  expect(JSON.parse(init!.body as string)).toMatchObject({
    model: "m",
    provider: { require_parameters: true },
    usage: { include: true },
    messages: [
      { role: "system", content: "s" },
      { role: "user", content: "yo" },
    ],
    tools: [{ type: "function", function: { name: "t", parameters: { type: "object" } } }],
  });
  const rows = await db.select().from(aiUsage);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    feature: "planner",
    provider: "openrouter",
    model: "m",
    tokensIn: 10,
    tokensOut: 5,
    costUsd: 0.01,
  });
});

test("tool_use and tool_result blocks map to OpenAI messages", async () => {
  const f = stub(reply(0));
  await mk(f).chat({
    messages: [
      { role: "assistant", content: [{ type: "tool_use", id: "c1", name: "t", input: { a: 1 } }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "c1", content: "res" }] },
    ],
  });
  expect(JSON.parse(f.mock.calls[0]![1]!.body as string).messages).toEqual([
    {
      role: "assistant",
      content: null,
      tool_calls: [{ id: "c1", type: "function", function: { name: "t", arguments: '{"a":1}' } }],
    },
    { role: "tool", tool_call_id: "c1", content: "res" },
  ]);
});

test("extract: strict json_schema response_format, required keys checked", async () => {
  const schema = { type: "object", required: ["a"] };
  const f = stub(reply(0, { content: '{"a":1}' }));
  expect(await mk(f).extract({ input: "i", schema })).toEqual({ a: 1 });
  expect(JSON.parse(f.mock.calls[0]![1]!.body as string).response_format).toEqual({
    type: "json_schema",
    json_schema: { name: "extract", strict: true, schema },
  });
  const bad = stub(reply(0, { content: "{}" }));
  await expect(mk(bad).extract({ input: "i", schema })).rejects.toThrow(/missing keys: a/);
});

test("consent: no call while AI is off or consent is missing", async () => {
  const f = stub(reply(0));
  await set("ai.enabled", false);
  await expect(mk(f).chat({ messages: user("x") })).rejects.toBeInstanceOf(AiConsentError);
  await set("ai.enabled", true);
  await set("ai.consent.openrouter", false);
  await expect(mk(f).chat({ messages: user("x") })).rejects.toBeInstanceOf(AiConsentError);
  expect(f).not.toHaveBeenCalled();
});

test("cap: refuses at the setting; changing the setting moves the refusal point", async () => {
  const f = stub(reply(4));
  const p = mk(f);
  await set("ai.monthlyCapUsd", 10);
  await p.chat({ messages: user("1") }); // 4
  await p.chat({ messages: user("2") }); // 8
  await p.chat({ messages: user("3") }); // 12, over 10
  await expect(p.chat({ messages: user("4") })).rejects.toBeInstanceOf(AiCapError);
  expect(f).toHaveBeenCalledTimes(3);
  await set("ai.monthlyCapUsd", 20); // raised: allowed again
  await p.chat({ messages: user("5") }); // 16
  await p.chat({ messages: user("6") }); // 20
  await expect(p.chat({ messages: user("7") })).rejects.toBeInstanceOf(AiCapError);
  expect(f).toHaveBeenCalledTimes(5);
});

test("cap: env value is the first-run default only; warn flag at the threshold", async () => {
  const p = mk(stub(reply(4)), 10);
  expect((await p.chat({ messages: user("1") })).warn).toBeUndefined(); // 4 of 10
  expect((await p.chat({ messages: user("2") })).warn).toBe(true); // 8 is 80%
  await set("ai.monthlyCapUsd", 100); // synced setting beats env
  await p.chat({ messages: user("3") });
  await set("ai.monthlyCapUsd", 10);
  await expect(p.chat({ messages: user("4") })).rejects.toBeInstanceOf(AiCapError);
});

test("ledger counts only the current month", async () => {
  await db.insert(aiUsage).values({
    at: Date.UTC(2020, 0, 5),
    feature: "x",
    provider: "openrouter",
    model: "m",
    costUsd: 999,
  });
  await mk(stub(reply(1))).chat({ messages: user("ok") });
  expect(await db.select().from(aiUsage).where(eq(aiUsage.feature, "x"))).toHaveLength(1);
});

test("HTTP 402 maps to the cap refusal, nothing recorded", async () => {
  const p = mk(stub({ error: "limit" }, 402));
  await expect(p.chat({ messages: user("x") })).rejects.toBeInstanceOf(AiCapError);
  expect(await db.select().from(aiUsage)).toHaveLength(0);
});

test("routes: GET /api/ai/usage, cap refusal 429, consent 403, stubbed network", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(reply(40)))),
  );
  const ai = createProvider(
    { aiProvider: "openrouter", anthropicApiKey: "", aiModel: "m", openrouterApiKey: "k" },
    db,
  );
  const app = createApp({ token: "t", db, ai });
  const headers = { authorization: "Bearer t", "content-type": "application/json" };
  const chat = () =>
    app.request("/api/ai/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ messages: user("x") }),
    });
  expect((await app.request("/api/ai/usage")).status).toBe(401);
  expect((await chat()).status).toBe(200); // 40 spent, cap 30
  const refused = await chat();
  expect(refused.status).toBe(429);
  expect(((await refused.json()) as { code: string }).code).toBe("cap_reached");
  const u = await (await app.request("/api/ai/usage", { headers })).json();
  expect(u).toMatchObject({ spentUsd: 40, capUsd: 30, calls: 1, warn: true, capReached: true });
  await set("ai.enabled", false);
  expect((await chat()).status).toBe(403);
  vi.unstubAllGlobals();
});
