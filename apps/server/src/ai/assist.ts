import { exerciseFacts, getExercise } from "@openphysio/catalog";
import { VOICE_SCHEMAS, isVoiceSchemaName, resolveDose, validate, type ProposalSession } from "@openphysio/core";
import { allRecords, composeRecords } from "@openphysio/knowledge";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { RED_FLAG_REPLY, detectRedFlag } from "../coach/redflags.ts";
import { buildPlanInput } from "../plan/context.ts";
import { AiCapError, AiConsentError, AiUnavailableError, type AiProvider } from "./types.ts";

/** Provider errors as HTTP: the phone falls back to its own parser or knowledge rules on any of these. */
export function aiFail(c: Context, e: unknown) {
  if (e instanceof AiCapError) return c.json({ error: e.message, code: e.code }, 429);
  if (e instanceof AiConsentError) return c.json({ error: e.message, code: e.code }, 403);
  if (e instanceof AiUnavailableError) return c.json({ error: e.message }, 503);
  return c.json({ error: (e as Error).message }, 502);
}

const MAX_TRANSCRIPT = 2000;
const toJson = (s: z.ZodType) => {
  const j = z.toJSONSchema(s) as Record<string, unknown>;
  delete j.$schema;
  return j;
};

const EXTRACT_SYSTEM = `You fill form fields from a spoken transcript for a training app. Return only fields the person actually said; leave the rest out. Never guess a number. List in "uncertain" every field you filled with any doubt (unclear words, a guess, units you converted). Weights in kg, durations in seconds, dates as YYYY-MM-DD.`;

export function extractRoutes(ai: AiProvider) {
  const r = new Hono();
  r.post("/extract", async (c) => {
    const b = await c.req.json().catch(() => null);
    const name: unknown = b?.schemaName;
    if (!isVoiceSchemaName(name) || typeof b?.transcript !== "string" || !b.transcript.trim() || b.transcript.length > MAX_TRANSCRIPT)
      return c.json({ error: `schemaName (${Object.keys(VOICE_SCHEMAS).join(", ")}) and a transcript of up to ${MAX_TRANSCRIPT} characters required` }, 400);
    // Red flags first: nothing is sent to a model.
    if (detectRedFlag(b.transcript)) return c.json({ redFlag: true, reply: RED_FLAG_REPLY, fields: {}, uncertain: [] });
    const shape = VOICE_SCHEMAS[name];
    try {
      const raw = (await ai.extract({
        system: EXTRACT_SYSTEM,
        input: JSON.stringify({ screen: typeof b.screen === "string" ? b.screen.slice(0, 60) : name, transcript: b.transcript }),
        schema: { type: "object", properties: { fields: toJson(shape), uncertain: { type: "array", items: { type: "string" } } }, required: ["fields", "uncertain"] },
        feature: "extract",
        maxTokens: 400,
      })) as { fields?: Record<string, unknown>; uncertain?: unknown };
      const fields: Record<string, unknown> = {};
      const uncertain = new Set(Array.isArray(raw.uncertain) ? raw.uncertain.map(String) : []);
      for (const [k, v] of Object.entries(raw.fields ?? {})) {
        const one = (shape.shape as Record<string, z.ZodType>)[k]?.safeParse(v);
        if (one?.success) fields[k] = one.data;
        else uncertain.delete(k); // unknown or invalid: dropped, the person fills it by hand
      }
      return c.json({ redFlag: false, fields, uncertain: [...uncertain].filter((k) => k in fields) });
    } catch (e) {
      return aiFail(c, e);
    }
  });
  return r;
}

// --- suggestions (TP-005 6): AI adds to the knowledge suggestions, same cap, cautions from the routine-mode validator

const Item = z.object({ exerciseId: z.string().max(80), sets: z.number().min(1).max(20), amount: z.number().min(1).max(10_000), unit: z.enum(["reps", "seconds", "meters", "minutes"]) });
const Log = z.object({ exerciseId: z.string().max(80), date: z.string().max(10), reps: z.number().optional(), loadKg: z.number().optional(), durationS: z.number().optional(), rpe: z.number().optional() });
const SuggestBody = z.object({ routine: z.object({ name: z.string().max(80).optional(), items: z.array(Item).max(30) }), recentLogs: z.array(Log).max(200) });

const SUGGEST_SYSTEM = `You suggest exercises to add to a person's routine, from their recent training. Choose only ids from "candidates", never ones already in the routine. Give each a one-sentence reason in plain words tied to what they have or have not trained. The injuries listed are always in force: never suggest anything that loads an injured area. At most "max" suggestions, best first.`;
const SUGGEST_SCHEMA = {
  type: "object",
  properties: { suggestions: { type: "array", items: { type: "object", properties: { exerciseId: { type: "string" }, reason: { type: "string" } }, required: ["exerciseId", "reason"] } } },
  required: ["suggestions"],
};

/** How many suggestions show at once: the K28 `limit` record. */
export const maxShown = () => {
  for (const r of allRecords.suggestionRules) if (r.rule.kind === "limit") return r.rule.maxShown;
  return 3;
};

const facts = exerciseFacts();

export type AiSuggestion = { exerciseId: string; reason: string; cautions: string[]; sets: number; amount: number; unit: string };

export function suggestRoutes(db: BetterSQLite3Database, ai: AiProvider) {
  const r = new Hono();
  r.post("/suggest", async (c) => {
    const parsed = SuggestBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "routine.items[] and recentLogs[] required" }, 400);
    const { routine, recentLogs } = parsed.data;
    const now = Date.now();
    const built = await buildPlanInput(db, { scope: "week" }, now);
    const ctx = built.ctx;
    // Red flags first: nothing is sent to a model.
    if (ctx.openRedFlagIds.length > 0) return c.json({ redFlag: true, reply: RED_FLAG_REPLY, suggestions: [] });

    const inRoutine = new Set(routine.items.map((i) => i.exerciseId));
    const have = new Set(["bodyweight", ...ctx.profile.equipment]);
    const candidates = facts.filter((f) => !inRoutine.has(f.id) && f.equipment.every((e) => have.has(e))).map((f) => f.id);
    const max = maxShown();
    const lastDone = new Map<string, string>();
    for (const l of recentLogs) if (!((lastDone.get(l.exerciseId) ?? "") >= l.date)) lastDone.set(l.exerciseId, l.date);
    const active = ctx.injuries.filter((i) => i.status !== "resolved");
    const injuries = active.map((i) => ({ bodyArea: i.bodyArea, avoidAreas: i.avoidAreas, stageId: i.stageId }));
    try {
      const raw = (await ai.extract({
        system: SUGGEST_SYSTEM,
        input: JSON.stringify({ max, injuries, routine: [...inRoutine], lastDone: Object.fromEntries(lastDone), candidates }),
        schema: SUGGEST_SCHEMA,
        feature: "suggest",
        maxTokens: 800,
      })) as { suggestions?: { exerciseId?: unknown; reason?: unknown }[] };

      const today = new Date(now).toISOString().slice(0, 10);
      const records = { ...composeRecords().validator, otherRecordIds: built.recordIds };
      const out: AiSuggestion[] = [];
      for (const s of Array.isArray(raw.suggestions) ? raw.suggestions : []) {
        if (out.length >= max) break;
        const ex = typeof s?.exerciseId === "string" ? getExercise(s.exerciseId) : undefined;
        const f = ex && facts.find((x) => x.id === ex.id);
        if (!ex || !f || inRoutine.has(ex.id) || out.some((o) => o.exerciseId === ex.id) || typeof s.reason !== "string" || !s.reason.trim()) continue;
        // a starting dose from the dose records, then the routine-mode check: cautions with a safer swap, never a block
        const d = resolveDose(f, records, [undefined, ...f.muscleGroupIds].map((g) => ({ injured: active.length > 0, ...(g ? { muscleGroupId: g } : {}) })));
        const sets = d?.sets.min ?? 2;
        const amount = d?.amount.min ?? 10;
        const none = { text: "", recordIds: [], findingIds: [] };
        const session: ProposalSession = { sessionId: null, date: today, type: "gym", title: routine.name ?? "Routine", items: [{ exerciseId: ex.id, sets, amount, unit: ex.unit, restSec: 60, notes: null, reason: none }], reason: none };
        const v = validate({ scope: "session", changes: [{ before: null, after: session }], recordIds: [], findingIds: [], recordVersion: built.recordVersion, source: "chat", model: null }, ctx, records, "routine");
        if (v.verdict === "blocked") continue; // routine mode blocks only red flags
        out.push({ exerciseId: ex.id, reason: s.reason.trim().slice(0, 300), cautions: v.issues.filter((i) => i.message.includes(ex.id)).map((i) => i.message), sets, amount, unit: ex.unit });
      }
      return c.json({ redFlag: false, suggestions: out });
    } catch (e) {
      return aiFail(c, e);
    }
  });
  return r;
}
