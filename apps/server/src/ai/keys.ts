import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { Hono } from "hono";
import { providerKey } from "../db.ts";
import { googleProvider, openaiProvider, type AdapterOpts } from "./adapters.ts";
import { anthropicProvider } from "./anthropic.ts";
import { rawSetting } from "./ledger.ts";
import { openrouterProvider } from "./openrouter.ts";
import { AiUnavailableError, type AiProvider } from "./types.ts";

type Db = BetterSQLite3Database;

export const PROVIDERS = [
  "openrouter",
  "openai",
  "anthropic",
  "google",
  "openai-compatible",
] as const;
export type ProviderName = (typeof PROVIDERS)[number];
export const JOBS = ["planner", "fast", "scans", "live"] as const;
export type Job = (typeof JOBS)[number];

// --- encryption: AES-256-GCM, key derived from PROVIDER_KEY_SECRET; stored as v1.base64(iv|tag|ciphertext)

const key32 = (secret: string) => scryptSync(secret, "openphysio.provider-key.v1", 32);

export function encrypt(plain: string, secret: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key32(secret), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64")}`;
}

export function decrypt(blob: string, secret: string) {
  const raw = Buffer.from(blob.replace(/^v1\./, ""), "base64");
  const d = createDecipheriv("aes-256-gcm", key32(secret), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}

const NO_SECRET = "PROVIDER_KEY_SECRET is not set on the server, so own keys cannot be stored";
const needSecret = (secret?: string) => {
  if (!secret) throw new AiUnavailableError(NO_SECRET);
  return secret;
};

// --- adapters

export function buildAdapter(provider: ProviderName, o: AdapterOpts): AiProvider {
  if (provider === "openrouter") return openrouterProvider({ ...o, db: o.db! });
  if (provider === "anthropic") return anthropicProvider(o);
  if (provider === "google") return googleProvider(o);
  return openaiProvider({ ...o, kind: provider });
}

/** The adapter for a stored key, model chosen per job. Throws AiUnavailableError if unusable. */
export async function storedAdapter(
  db: Db,
  secret: string | undefined,
  provider: ProviderName,
  job: Job,
  extra: Partial<AdapterOpts> = {},
) {
  const [row] = await db.select().from(providerKey).where(eq(providerKey.provider, provider));
  const model = row?.models[job];
  if (!row || !model) throw new AiUnavailableError(`no ${provider} key or ${job} model stored`);
  return buildAdapter(provider, {
    apiKey: decrypt(row.encryptedKey, needSecret(secret)),
    baseUrl: row.baseUrl ?? undefined,
    model,
    prices: row.priceOverrides,
    db,
    ...extra,
  });
}

// --- per-job routing: setting `ai.provider.<job>` names a stored provider; otherwise the default.

const jobOf = (feature = ""): Job =>
  feature.startsWith("planner") ? "planner" : /^(extract|scan)/.test(feature) ? "scans" : "fast";

export function routedProvider(
  fallback: AiProvider,
  db: Db,
  secret: string | undefined,
  extra: Partial<AdapterOpts> = {},
): AiProvider {
  async function pick(feature?: string) {
    const job = jobOf(feature);
    // No settings table (bare in-memory db, as in some tests) means no routing.
    const name = (await rawSetting(db, `ai.provider.${job}`).catch(() => undefined))?.value;
    if (typeof name !== "string" || !(PROVIDERS as readonly string[]).includes(name))
      return fallback;
    return storedAdapter(db, secret, name as ProviderName, job, extra);
  }
  return {
    chat: async (i) => (await pick(i.feature)).chat(i),
    extract: async (i) => (await pick(i.feature)).extract(i),
  };
}

// --- routes: POST (test, then store), GET (no secrets), PATCH (models, prices), DELETE

const TEST_SCHEMA = { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] };
const scrub = (msg: string, k: string) => (k ? msg.split(k).join("***") : msg);

export function keyRoutes(db: Db, secret: string | undefined, opts: { fetch?: typeof fetch } = {}) {
  const r = new Hono();
  r.get("/", async (c) => {
    const rows = await db.select().from(providerKey);
    return c.json(
      rows.map(({ provider, baseUrl, lastFour, models, priceOverrides }) => ({
        provider,
        baseUrl,
        lastFour,
        models,
        priceOverrides,
      })),
    );
  });
  r.post("/", async (c) => {
    if (!secret) return c.json({ error: NO_SECRET }, 503);
    const b = (await c.req.json().catch(() => null)) as {
      provider?: string;
      apiKey?: string;
      baseUrl?: string;
      models?: Record<string, string>;
      priceOverrides?: Record<string, number>;
    } | null;
    const provider = b?.provider as ProviderName;
    if (!b || !PROVIDERS.includes(provider) || !b.apiKey || !b.models)
      return c.json(
        { error: `provider (${PROVIDERS.join("|")}), apiKey and models{job: model} required` },
        400,
      );
    if (provider === "openai-compatible" && !b.baseUrl)
      return c.json({ error: "baseUrl required for openai-compatible" }, 400);
    const models = Object.fromEntries(
      Object.entries(b.models).filter(([j, m]) => (JOBS as readonly string[]).includes(j) && m),
    );
    const testModel = models.fast ?? Object.values(models)[0];
    if (!testModel) return c.json({ error: "at least one job model required" }, 400);
    // Test call: checks the key and the model's structured-output support. No ledger row, no consent needed.
    try {
      // OpenRouter's adapter needs the ledger db, so the ledger-free test uses its OpenAI-compatible API.
      const [tp, tbase] =
        provider === "openrouter"
          ? (["openai-compatible", "https://openrouter.ai/api/v1"] as const)
          : ([provider, b.baseUrl] as const);
      const out = await buildAdapter(tp, {
        apiKey: b.apiKey,
        baseUrl: tbase,
        model: testModel,
        fetch: opts.fetch,
      }).extract({ input: 'Reply with {"ok": true}', schema: TEST_SCHEMA, feature: "key-test" });
      if (!out) throw new Error("empty test reply");
    } catch (e) {
      return c.json({ error: `test call failed: ${scrub((e as Error).message, b.apiKey)}` }, 400);
    }
    const row = {
      provider,
      baseUrl: b.baseUrl ?? null,
      encryptedKey: encrypt(b.apiKey, secret),
      lastFour: b.apiKey.slice(-4),
      models,
      priceOverrides: b.priceOverrides ?? {},
    };
    await db
      .insert(providerKey)
      .values(row)
      .onConflictDoUpdate({ target: providerKey.provider, set: row });
    return c.json({ provider, lastFour: row.lastFour, models }, 201);
  });
  r.patch("/:provider", async (c) => {
    const b = (await c.req.json().catch(() => ({}))) as {
      models?: Record<string, string>;
      priceOverrides?: Record<string, number>;
    };
    const set = {
      ...(b.models ? { models: b.models } : {}),
      ...(b.priceOverrides ? { priceOverrides: b.priceOverrides } : {}),
    };
    if (!Object.keys(set).length)
      return c.json({ error: "models or priceOverrides required" }, 400);
    const res = await db
      .update(providerKey)
      .set(set)
      .where(eq(providerKey.provider, c.req.param("provider")))
      .returning({ p: providerKey.provider });
    return res.length ? c.json({ ok: true }) : c.json({ error: "not found" }, 404);
  });
  r.delete("/:provider", async (c) => {
    await db.delete(providerKey).where(eq(providerKey.provider, c.req.param("provider")));
    return c.json({ ok: true });
  });
  return r;
}
