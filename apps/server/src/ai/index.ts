import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { Hono } from "hono";
import { usage } from "./ledger.ts";
import { openrouterProvider } from "./openrouter.ts";
import { anthropicProvider } from "./anthropic.ts";
import { mockProvider } from "./mock.ts";
import { AiCapError, AiConsentError, AiUnavailableError, type AiProvider } from "./types.ts";

export * from "./types.ts";

export function createProvider(
  cfg: {
    aiProvider: string;
    anthropicApiKey: string;
    aiModel: string;
    openrouterApiKey?: string;
    openrouterModel?: string;
    openrouterMonthlyCapUsd?: number;
  },
  db?: BetterSQLite3Database,
): AiProvider {
  if (cfg.aiProvider === "openrouter") {
    if (!db) throw new Error("the openrouter provider needs the database (spend ledger)");
    return openrouterProvider({
      apiKey: cfg.openrouterApiKey ?? "",
      model: cfg.openrouterModel || "anthropic/claude-haiku-5.5",
      db,
      firstRunCapUsd: cfg.openrouterMonthlyCapUsd,
    });
  }
  if (cfg.aiProvider === "anthropic")
    return anthropicProvider({
      apiKey: cfg.anthropicApiKey,
      model: cfg.aiModel,
      db,
      firstRunCapUsd: cfg.openrouterMonthlyCapUsd,
    });
  if (cfg.aiProvider === "mock") return mockProvider;
  throw new Error(`unknown AI_PROVIDER "${cfg.aiProvider}" (use mock, anthropic or openrouter)`);
}

export function aiRoutes(ai: AiProvider, db?: BetterSQLite3Database, firstRunCapUsd?: number) {
  const r = new Hono();
  if (db) r.get("/usage", async (c) => c.json(await usage(db, Date.now(), firstRunCapUsd)));
  r.post("/chat", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body || !Array.isArray(body.messages) || !body.messages.length) {
      return c.json({ error: "messages[] required" }, 400);
    }
    try {
      return c.json(
        await ai.chat({ system: body.system, messages: body.messages, tools: body.tools }),
      );
    } catch (e) {
      if (e instanceof AiCapError) return c.json({ error: e.message, code: e.code }, 429);
      if (e instanceof AiConsentError) return c.json({ error: e.message, code: e.code }, 403);
      if (e instanceof AiUnavailableError) return c.json({ error: e.message }, 503);
      return c.json({ error: (e as Error).message }, 502);
    }
  });
  return r;
}
