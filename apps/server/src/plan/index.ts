import { PlanProposal } from "@openphysio/core";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { Hono } from "hono";
import { AiCapError, AiConsentError, AiUnavailableError, type AiProvider } from "../ai/index.ts";
import { rawSetting, usage } from "../ai/ledger.ts";
import { proposePlan } from "./propose.ts";

const ASK_MAX = 500;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** POST /propose { scope, ask?, weekStart? } (TP-005 5.4). */
export function planRoutes(db: BetterSQLite3Database, ai: AiProvider, firstRunCapUsd?: number) {
  const r = new Hono();
  r.post("/propose", async (c) => {
    const b = (await c.req.json().catch(() => null)) as { scope?: unknown; ask?: unknown; weekStart?: unknown } | null;
    const scope = PlanProposal.shape.scope.safeParse(b?.scope);
    const ask = typeof b?.ask === "string" && b.ask.trim() ? b.ask.trim() : undefined;
    const weekStart = typeof b?.weekStart === "string" ? b.weekStart : undefined;
    if (!scope.success || (b?.ask !== undefined && (!ask || ask.length > ASK_MAX)) || (weekStart && !DATE.test(weekStart)))
      return c.json({ error: `scope (outline|week|day|session), ask (1-${ASK_MAX} chars) and weekStart (YYYY-MM-DD) expected` }, 400);
    // Typed refusals carry `fallback: "rules"`: the phone drafts with the knowledge rules instead (AC-7, AC-11).
    const refuse = (e: unknown) => {
      const message = (e as Error).message;
      if (e instanceof AiCapError) return c.json({ error: message, code: e.code, fallback: "rules" }, 429);
      if (e instanceof AiConsentError) return c.json({ error: message, code: e.code, fallback: "rules" }, 403);
      if (e instanceof AiUnavailableError) return c.json({ error: message, fallback: "rules" }, 503);
      return c.json({ error: message, fallback: "rules" }, 502);
    };
    try {
      // Before any work: AI is switched on, and the monthly cap has room (any provider; the ledger is shared).
      if ((await rawSetting(db, "ai.enabled").catch(() => undefined))?.value !== true)
        throw new AiConsentError("AI is switched off");
      const u = await usage(db, Date.now(), firstRunCapUsd);
      if (u.capReached) throw new AiCapError(`monthly AI cap of $${u.capUsd} reached`);
      const out = await proposePlan({ db, ai }, { scope: scope.data, ask, weekStart });
      return c.json(out, out.ok ? 200 : 422);
    } catch (e) {
      return refuse(e);
    }
  });
  return r;
}
