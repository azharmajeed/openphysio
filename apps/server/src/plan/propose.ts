import {
  PlanProposal,
  toStrictJsonSchema,
  validate,
  type ValidationContext,
  type ValidatorResult,
} from "@openphysio/core";
import { composeRecords } from "@openphysio/knowledge";
import { and, eq, gt, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { AiProvider } from "../ai/index.ts";
import { aiUsage } from "../db.ts";
import { detectRedFlag, RED_FLAG_REPLY } from "../coach/redflags.ts";
import { buildPlanInput, type PlanRequest } from "./context.ts";

/** A proposal is long; the adapters' small default would cut it off mid-JSON. */
const MAX_TOKENS = 16_000;
const FEATURE = "planner";
const SCHEMA = toStrictJsonSchema(PlanProposal);

const SYSTEM = `You are the planning engine of a physio and training coach app. Draft a PlanProposal as JSON that matches the given schema exactly.
Rules:
- Use only exercise ids from "exercises". Use only record ids from "records" (each record has an id), and only finding ids from "findings".
- Every session and every exercise needs a reason: plain words for the user, the record ids it rests on, and the finding ids it serves. Do not cite a record that does not apply to that exercise.
- Injuries always apply: respect each injury's stage (protected work stays in, excluded loads stay out), irritability, recent pain and morning answers.
- Doses, weekly limits and rest come from the records. Do not invent numbers outside them.
- Only use dates inside the requested scope, on the person's training weekdays, within sessionMinutes, with owned equipment.
- Set scope to the requested scope, source to the given source, model to null and recordVersion to the given recordVersion.
- If "ask" is present it is the person's own request; serve it inside these rules.`;

export type Flag = { recordId: string; where: string };
type Issues = ValidatorResult["issues"];

export type ProposeOk = {
  ok: true;
  proposal: PlanProposal;
  verdict: { verdict: ValidatorResult["verdict"]; issues: Issues; repairs: ValidatorResult["repairs"] };
  /** Citations removed because the model was never given that record (fabricated or guessed). */
  strippedCitations: Flag[];
  recordVersion: string;
  costUsd: number;
  model: string | null;
  repairTurn: boolean;
};
export type ProposeFailure = {
  ok: false;
  failure: "red_flag" | "blocked" | "invalid_output";
  message: string;
  /** The phone offers "use knowledge rules instead". */
  fallback: "rules";
  issues: Issues;
  costUsd: number;
  repairTurn: boolean;
};

const summary = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** Adapter errors for an answer that was not JSON, or lacked required keys: the model's fault, not the network's. */
const badAnswer = (e: unknown) => e instanceof SyntaxError || /missing keys/.test(summary(e));

/** Remove citations the model was not given. Only the proposed (`after`) side: `before` echoes stored state. */
function stripCitations(p: PlanProposal, sent: Set<string>): Flag[] {
  const flags: Flag[] = [];
  const keep = (ids: string[], where: string) =>
    ids.filter((id) => sent.has(id) || (flags.push({ recordId: id, where }), false));
  p.recordIds = keep(p.recordIds, "proposal");
  for (const c of p.changes)
    if (c.after) {
      const s = c.after;
      s.reason.recordIds = keep(s.reason.recordIds, `${s.date} ${s.type} session`);
      for (const i of s.items) i.reason.recordIds = keep(i.reason.recordIds, `${s.date} ${i.exerciseId}`);
    }
  return flags;
}

async function spent(db: BetterSQLite3Database, afterId: number) {
  const rows = await db
    .select()
    .from(aiUsage)
    .where(and(gt(aiUsage.id, afterId), eq(aiUsage.feature, FEATURE)));
  return { costUsd: rows.reduce((n, r) => n + r.costUsd, 0), model: rows.at(-1)?.model ?? null };
}

/** TP-005 5.4. Throws the provider's typed errors (cap, consent, unavailable); everything else is a result. */
export async function proposePlan(
  deps: { db: BetterSQLite3Database; ai: AiProvider; now?: () => number },
  req: PlanRequest,
): Promise<ProposeOk | ProposeFailure> {
  const { db, ai } = deps;
  const now = (deps.now ?? Date.now)();
  const built = await buildPlanInput(db, req, now);
  const noCost = { costUsd: 0, repairTurn: false, issues: [] as Issues, fallback: "rules" as const };

  // Red flags are checked before any model call (the same rule as the coach).
  if (built.ctx.openRedFlagIds.length > 0 || (req.ask && detectRedFlag(req.ask)))
    return { ok: false, failure: "red_flag", message: RED_FLAG_REPLY, ...noCost };

  const [{ last }] = await db.select({ last: sql<number>`coalesce(max(${aiUsage.id}), 0)` }).from(aiUsage);
  const source = req.ask ? "chat" : "auto";
  const input = JSON.stringify({ ...built.payload, source });
  const sent = new Set(built.recordIds);
  const records = { ...composeRecords().validator, otherRecordIds: built.recordIds };
  const ctx: ValidationContext = built.ctx;

  /** One model turn, parsed, citation-checked and validated. `problem` is set when the answer was unusable. */
  async function turn(prompt: string) {
    let raw: unknown;
    try {
      raw = await ai.extract({ system: SYSTEM, input: prompt, schema: SCHEMA, feature: FEATURE, maxTokens: MAX_TOKENS });
    } catch (e) {
      if (!badAnswer(e)) throw e;
      return { problem: `The reply was not valid JSON for the schema (${summary(e)}).` };
    }
    const parsed = PlanProposal.safeParse(raw);
    if (!parsed.success)
      return { problem: `Schema errors: ${parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
    const { model } = await spent(db, last);
    const p: PlanProposal = { ...parsed.data, scope: req.scope, source, model, recordVersion: built.recordVersion };
    const flags = stripCitations(p, sent);
    return { result: validate(p, ctx, records, "auto"), flags };
  }

  const first = await turn(input);
  let second: Awaited<ReturnType<typeof turn>> | undefined;
  const blocked = first.result?.verdict === "blocked";
  if (first.problem || blocked) {
    // One repair turn: what was wrong, and the record ids that may be cited.
    const issues = first.problem ?? JSON.stringify(first.result!.issues);
    second = await turn(
      `${input}\n\nYour previous answer was rejected.\n${first.problem ? issues : `Validator issues: ${issues}`}\nReturn a corrected PlanProposal. Citable record ids: ${JSON.stringify(built.recordIds)}.`,
    );
  }
  const final = second ?? first;
  const cost = await spent(db, last);
  const common = { costUsd: cost.costUsd, repairTurn: second !== undefined };
  if (!final.result)
    return { ok: false, failure: "invalid_output", message: final.problem!, fallback: "rules", issues: [], ...common };
  const { proposal, ...verdict } = final.result;
  if (verdict.verdict === "blocked")
    return { ok: false, failure: "blocked", message: "The plan checks blocked this proposal.", fallback: "rules", issues: verdict.issues, ...common };
  return {
    ok: true,
    proposal,
    verdict,
    strippedCitations: final.flags ?? [],
    recordVersion: built.recordVersion,
    model: cost.model,
    ...common,
  };
}
