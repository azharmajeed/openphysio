import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setSetting, syncOnce } from "@openphysio/core";
import { beforeEach, expect, test, vi } from "vitest";
import { createApp } from "../app.ts";
import { aiUsage, openDb, providerKey } from "../db.ts";
import { googleProvider, openaiProvider } from "./adapters.ts";
import { anthropicProvider } from "./anthropic.ts";
import { decrypt, encrypt, routedProvider } from "./keys.ts";
import { mockProvider } from "./mock.ts";
import { AiCapError, AiConsentError } from "./types.ts";

const SECRET = "a-long-random-server-secret";
const KEY = "sk-live-SUPERSECRET-1234";
const user = (content: string) => [{ role: "user" as const, content }];
const asFetch = (f: unknown) => f as typeof fetch;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const stub = (body: unknown, status = 200) =>
  vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(async () => json(body, status));
const oaReply = (
  content: string,
  usage: object = { prompt_tokens: 1000, completion_tokens: 500 },
) => ({
  choices: [{ message: { content } }],
  usage,
});
const anReply = {
  content: [{ type: "tool_use", id: "x", name: "extract", input: { ok: true } }],
  usage: { input_tokens: 10, output_tokens: 5 },
};

let db: ReturnType<typeof openDb>;
const set = (key: string, value: unknown) => setSetting(db, key as never, value as never);
beforeEach(async () => {
  db = openDb(mkdtempSync(join(tmpdir(), "s27-")));
  await set("ai.enabled", true);
});
const api = (app: ReturnType<typeof createApp>, method: string, path: string, body?: unknown) =>
  app.request(`/api/ai/keys${path}`, {
    method,
    headers: { authorization: "Bearer t", "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const add = (app: ReturnType<typeof createApp>, over: object = {}) =>
  api(app, "POST", "", {
    provider: "anthropic",
    apiKey: KEY,
    models: { planner: "pm", fast: "fm" },
    ...over,
  });

test("AES-256-GCM: round trip, no plaintext in blob, fresh iv, tamper and wrong secret fail", () => {
  const blob = encrypt(KEY, SECRET);
  expect(blob).not.toContain(KEY);
  expect(Buffer.from(blob.slice(3), "base64").toString("latin1")).not.toContain(KEY);
  expect(decrypt(blob, SECRET)).toBe(KEY);
  expect(encrypt(KEY, SECRET)).not.toBe(blob);
  expect(() => decrypt(blob, "other-secret")).toThrow();
  const raw = Buffer.from(blob.slice(3), "base64");
  raw[raw.length - 1]! ^= 1;
  expect(() => decrypt(`v1.${raw.toString("base64")}`, SECRET)).toThrow();
});

test("POST without PROVIDER_KEY_SECRET refuses, stores nothing, makes no call", async () => {
  const net = stub(anReply);
  const app = createApp({ token: "t", db, providerKeySecret: "", fetch: asFetch(net) });
  const r = await add(app);
  expect(r.status).toBe(503);
  expect(((await r.json()) as { error: string }).error).toMatch(/PROVIDER_KEY_SECRET/);
  expect(await db.select().from(providerKey)).toHaveLength(0);
  expect(net).not.toHaveBeenCalled();
});

test("key is tested, stored encrypted, and never returned, logged or synced", async () => {
  const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {}),
  );
  const net = stub(anReply);
  const app = createApp({ token: "t", db, providerKeySecret: SECRET, fetch: asFetch(net) });
  const seen: string[] = [];

  const post = await add(app, { priceOverrides: { "fm:in": 1 } });
  seen.push(await post.clone().text());
  expect(post.status).toBe(201);
  // test call hit the provider with the key and requested structured output
  const [url, init] = net.mock.calls[0]!;
  expect(url).toBe("https://api.anthropic.com/v1/messages");
  expect(init?.headers).toMatchObject({ "x-api-key": KEY });
  expect(JSON.parse(init!.body as string).model).toBe("fm");
  expect(await db.select().from(aiUsage)).toHaveLength(0);

  const get = await api(app, "GET", "");
  seen.push(await get.text());
  expect(JSON.parse(seen[1]!)).toEqual([
    {
      provider: "anthropic",
      baseUrl: null,
      lastFour: "1234",
      models: { planner: "pm", fast: "fm" },
      priceOverrides: { "fm:in": 1 },
    },
  ]);

  // at rest: ciphertext only, decryptable with the secret
  const [row] = await db.select().from(providerKey);
  expect(JSON.stringify(row)).not.toContain(KEY);
  expect(decrypt(row!.encryptedKey, SECRET)).toBe(KEY);

  // sync: a device pulling everything never sees the key
  const f = (async (u: string, i?: RequestInit) => {
    const res = await app.request(u, i);
    seen.push(await res.clone().text());
    return res;
  }) as unknown as typeof fetch;
  const dev = openDb(mkdtempSync(join(tmpdir(), "s27d-")));
  await syncOnce({ db: dev, baseUrl: "", token: "t", fetch: f });
  expect(seen.length).toBeGreaterThan(2);

  for (const s of seen) expect(s).not.toContain("SUPERSECRET");
  for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain("SUPERSECRET");
  vi.restoreAllMocks();
});

test("failed test call: nothing stored, error does not echo the key", async () => {
  const net = stub({ error: `bad key ${KEY}` }, 401);
  const app = createApp({ token: "t", db, providerKeySecret: SECRET, fetch: asFetch(net) });
  const r = await add(app);
  expect(r.status).toBe(400);
  const body = await r.text();
  expect(body).toMatch(/test call failed/);
  expect(body).not.toContain("SUPERSECRET");
  expect(await db.select().from(providerKey)).toHaveLength(0);
});

test("POST validates; PATCH edits prices; DELETE removes", async () => {
  const app = createApp({
    token: "t",
    db,
    providerKeySecret: SECRET,
    fetch: asFetch(stub(oaReply('{"ok":true}'))),
  });
  expect((await add(app, { provider: "nope" })).status).toBe(400);
  expect((await add(app, { provider: "openai-compatible" })).status).toBe(400); // no baseUrl
  expect(
    (await add(app, { provider: "openai-compatible", baseUrl: "http://localhost:11434/v1" }))
      .status,
  ).toBe(201);
  expect(
    (await api(app, "PATCH", "/openai-compatible", { priceOverrides: { "fm:out": 2 } })).status,
  ).toBe(200);
  expect((await api(app, "PATCH", "/missing", { models: {} })).status).toBe(404);
  const [row] = await db.select().from(providerKey);
  expect(row!.priceOverrides).toEqual({ "fm:out": 2 });
  expect((await api(app, "DELETE", "/openai-compatible")).status).toBe(200);
  expect(await db.select().from(providerKey)).toHaveLength(0);
});

test("openai: native json_schema, tools, tokens x editable price in ledger", async () => {
  const net = stub({
    choices: [
      {
        message: {
          content: '{"a":1}',
          tool_calls: [
            { id: "c", type: "function", function: { name: "t", arguments: '{"x":1}' } },
          ],
        },
      },
    ],
    usage: { prompt_tokens: 1000, completion_tokens: 500 },
  });
  await set("ai.consent.openai", true);
  const p = openaiProvider({
    kind: "openai",
    apiKey: KEY,
    model: "gpt-x",
    db,
    prices: { "gpt-x:in": 2, "gpt-x:out": 4 },
    fetch: asFetch(net),
  });
  const tools = [{ name: "t", description: "d", input_schema: { type: "object" } }];
  const c = await p.chat({ messages: user("hi"), tools });
  expect(c.toolCalls).toEqual([{ id: "c", name: "t", input: { x: 1 } }]);
  const out = await p.extract({ input: "i", schema: { type: "object", required: ["a"] } });
  expect(out).toEqual({ a: 1 });
  const [url, init] = net.mock.calls[1]!;
  expect(url).toBe("https://api.openai.com/v1/chat/completions");
  expect(JSON.parse(init!.body as string).response_format.type).toBe("json_schema");
  const rows = await db.select().from(aiUsage);
  expect(rows[0]).toMatchObject({ provider: "openai", model: "gpt-x", tokensIn: 1000 });
  expect(rows[0]!.costUsd).toBeCloseTo((1000 * 2 + 500 * 4) / 1e6);
});

test("openai-compatible: base URL, JSON mode + check (weak model fails safe), local is free", async () => {
  await set("ai.consent.openai-compatible", true);
  const mk = (f: unknown) =>
    openaiProvider({
      kind: "openai-compatible",
      apiKey: "ollama",
      model: "llama",
      baseUrl: "http://localhost:11434/v1/",
      db,
      fetch: asFetch(f),
    });
  const net = stub(oaReply('{"a":1}'));
  expect(
    await mk(net).extract({ input: "i", schema: { type: "object", required: ["a"] } }),
  ).toEqual({ a: 1 });
  const [url, init] = net.mock.calls[0]!;
  expect(url).toBe("http://localhost:11434/v1/chat/completions");
  const sent = JSON.parse(init!.body as string);
  expect(sent.response_format).toEqual({ type: "json_object" });
  expect(sent.messages[0].content).toContain('"required"');
  expect((await db.select().from(aiUsage))[0]!.costUsd).toBe(0);
  await expect(
    mk(stub(oaReply("{}"))).extract({ input: "i", schema: { type: "object", required: ["a"] } }),
  ).rejects.toThrow(/missing keys/);
  await expect(mk(stub(oaReply("not json"))).extract({ input: "i", schema: {} })).rejects.toThrow();
});

test("google: request shape, tool calls, functionResponse, JSON schema, cost from tokens", async () => {
  await set("ai.consent.google", true);
  const net = stub({
    candidates: [
      { content: { parts: [{ text: "hi " }, { functionCall: { name: "t", args: { x: 1 } } }] } },
    ],
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 },
  });
  const p = googleProvider({ apiKey: KEY, model: "gem", db, fetch: asFetch(net) });
  const r = await p.chat({
    system: "s",
    messages: [
      { role: "user", content: "yo" },
      { role: "assistant", content: [{ type: "tool_use", id: "t_0", name: "t", input: {} }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "t_0", content: "done" }] },
    ],
    tools: [{ name: "t", description: "d", input_schema: { type: "object" } }],
  });
  expect(r).toEqual({ text: "hi ", toolCalls: [{ id: "t_1", name: "t", input: { x: 1 } }] });
  const [url, init] = net.mock.calls[0]!;
  expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gem:generateContent");
  expect(init?.headers).toMatchObject({ "x-goog-api-key": KEY });
  const body = JSON.parse(init!.body as string);
  expect(body.systemInstruction.parts[0].text).toBe("s");
  expect(body.contents[2].parts[0].functionResponse.name).toBe("t");
  expect(body.tools[0].functionDeclarations[0].name).toBe("t");

  const ex = stub({
    candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }],
    usageMetadata: {},
  });
  const out = await googleProvider({ apiKey: KEY, model: "gem", db, fetch: asFetch(ex) }).extract({
    input: "i",
    schema: { type: "object", required: ["a"] },
  });
  expect(out).toEqual({ a: 1 });
  expect(JSON.parse(ex.mock.calls[0]![1]!.body as string).generationConfig).toMatchObject({
    responseMimeType: "application/json",
  });
  expect((await db.select().from(aiUsage))[0]!.costUsd).toBeCloseTo((100 * 5 + 50 * 15) / 1e6);
});

test("anthropic adapter records usage; no db means no ledger", async () => {
  await set("ai.consent.anthropic", true);
  const mk = (withDb: boolean) =>
    anthropicProvider({
      apiKey: KEY,
      model: "m",
      db: withDb ? db : undefined,
      fetch: asFetch(stub(anReply)),
    });
  await mk(false).extract({ input: "i", schema: { required: ["ok"] } });
  expect(await db.select().from(aiUsage)).toHaveLength(0);
  await mk(true).extract({ input: "i", schema: { required: ["ok"] }, feature: "planner" });
  expect((await db.select().from(aiUsage))[0]).toMatchObject({
    provider: "anthropic",
    tokensIn: 10,
    tokensOut: 5,
    feature: "planner",
  });
});

test("caps and consent apply to every provider", async () => {
  const net = stub(oaReply("{}"));
  const mk = () =>
    openaiProvider({ kind: "openai", apiKey: KEY, model: "m", db, fetch: asFetch(net) });
  await expect(mk().chat({ messages: user("hi") })).rejects.toBeInstanceOf(AiConsentError);
  await set("ai.consent.openai", true);
  await set("ai.monthlyCapUsd", 0.001);
  await mk().chat({ messages: user("hi") }); // 1000 x $5/M + 500 x $15/M = $0.0125 > cap
  await expect(mk().chat({ messages: user("hi") })).rejects.toBeInstanceOf(AiCapError);
  expect(net).toHaveBeenCalledTimes(1);
});

test("per-job routing: setting picks provider and that job's model; default otherwise", async () => {
  const net = stub(oaReply('{"ok":true}'));
  const app = createApp({ token: "t", db, providerKeySecret: SECRET, fetch: asFetch(net) });
  await add(app, { provider: "openai", models: { planner: "plan-m", fast: "fast-m" } });
  net.mockImplementation(async () => json(oaReply("routed")));
  net.mockClear();
  const r = routedProvider(mockProvider, db, SECRET, { fetch: asFetch(net) });
  // no routing setting: the default (mock) answers, no network
  expect((await r.chat({ messages: user("hi"), feature: "planner" })).text).toContain("Mock reply");
  expect(net).not.toHaveBeenCalled();
  await set("ai.consent.openai", true);
  await set("ai.provider.planner", "openai");
  const planner = await r.chat({ messages: user("hi"), feature: "planner" });
  expect(planner.text).toBe("routed");
  expect(JSON.parse(net.mock.calls[0]![1]!.body as string).model).toBe("plan-m");
  // fast job is not routed: still the default
  expect((await r.chat({ messages: user("hi") })).text).toContain("Mock reply");
  await set("ai.provider.fast", "openai");
  await r.chat({ messages: user("hi") });
  expect(JSON.parse(net.mock.calls[1]![1]!.body as string).model).toBe("fast-m");
  // routed to a provider with no stored key: unavailable
  await set("ai.provider.scans", "google");
  await expect(r.extract({ input: "i", schema: {}, feature: "extract" })).rejects.toThrow(
    /no google key/,
  );
});
