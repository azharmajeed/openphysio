import { getExercise } from "@openphysio/catalog";
import {
  injury,
  plannedSession,
  sessionOfRow,
  type PlanProposal,
  type PlannedSessionRow,
  type ValidatorVerdict,
} from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { and, eq, isNull } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { AiCapError, AiConsentError, AiUnavailableError, type AiProvider, type ToolDef } from "../ai/index.ts";
import { proposePlan } from "../plan/propose.ts";
import { chatValidate, citeProposal, proposalOf, type Proposal } from "./propose.ts";

/**
 * What the phone gets for each chat tool (TP-005 5.4, journeys principle 13). The server applies nothing:
 * - proposal: a validated PlanProposal, opened in the proposal review (the phone validates again, user taps Apply);
 * - confirm: a pending action the phone shows as a confirm card and writes locally only when the user taps Confirm.
 */
export type ChatAction =
  | { type: "proposal"; tool: string; summary: string; proposal: PlanProposal; verdict: ValidatorVerdict }
  | { type: "confirm"; action: "set_injury_stage" | "start_retest" | "log_set"; summary: string; args: Record<string, unknown> };
export type ActionOutcome = { ok: true; action: ChatAction } | { ok: false; reason: string };
type Run = (db: BetterSQLite3Database, ai: AiProvider, input: Record<string, unknown>, now: number) => Promise<ActionOutcome>;

const refuse = (reason: string): ActionOutcome => ({ ok: false, reason: `refused: ${reason}` });
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const today = (now: number) => new Date(now).toISOString().slice(0, 10);
const session = (db: BetterSQLite3Database, id: string) =>
  db.select().from(plannedSession).where(and(eq(plannedSession.id, id), isNull(plannedSession.deletedAt))).all()[0] as
    | PlannedSessionRow
    | undefined;

/** A move, swap or dose change from propose_plan_change, as a PlanProposal for review. */
export async function actionOfChange(db: BetterSQLite3Database, p: Proposal, now: number): Promise<ChatAction> {
  const before = session(db, p.change.sessionId)!;
  return {
    type: "proposal",
    tool: "propose_plan_change",
    summary: `${p.change.kind}: ${p.change.from} to ${p.change.to}`,
    ...(await proposalOf(db, now, before, p.session, p.change.reason, undefined, p.change.kind === "move")),
  };
}

/** Bigger changes go through S22's loop with the user's words as `ask`. */
const redraft = (scopes: readonly ("outline" | "week" | "day" | "session")[], tool: string): Run => async (db, ai, i, now) => {
  const scope = scopes.find((s) => s === i.scope) ?? scopes[0]!;
  const ask = typeof i.ask === "string" ? i.ask.trim().slice(0, 500) : "";
  if (!ask) return refuse("ask must say what the user wants changed");
  try {
    const r = await proposePlan({ db, ai, now: () => now }, { scope, ask });
    if (!r.ok) return refuse(r.failure === "red_flag" ? r.message : `${r.message} The user can use the knowledge rules instead.`);
    return { ok: true, action: { type: "proposal", tool, summary: ask, proposal: r.proposal, verdict: r.verdict } };
  } catch (e) {
    if (e instanceof AiCapError || e instanceof AiConsentError || e instanceof AiUnavailableError) return refuse(e.message);
    throw e;
  }
};

const shorten: Run = async (db, _ai, i, now) => {
  const minutes = num(i.minutes);
  if (!minutes || minutes < 5 || minutes > 240) return refuse("minutes must be between 5 and 240");
  const rows = db.select().from(plannedSession).where(isNull(plannedSession.deletedAt)).all() as unknown as PlannedSessionRow[];
  const s = typeof i.sessionId === "string" ? session(db, i.sessionId) : rows.find((r) => r.date === today(now) && r.status === "planned");
  if (!s) return refuse("no planned session to shorten (give a sessionId, or plan one for today)");
  if (s.status !== "planned") return refuse(`that session is already ${s.status}`);
  // The validator's own length repair trims to the limit and keeps warm-up and protected rehab work.
  const before = sessionOfRow(s);
  const { proposal, ...verdict } = await chatValidate(db, now, [{ before, after: before }], Math.round(minutes));
  const after = proposal.changes[0]?.after;
  if (!after || after.items.length >= before.items.length)
    return refuse(verdict.issues[0]?.message ?? `${s.title} already fits ${minutes} minutes`);
  citeProposal(db, proposal, s, `Shortened to about ${minutes} minutes`, true);
  return { ok: true, action: { type: "proposal", tool: "shorten_session", summary: `${s.title} to about ${minutes} minutes`, proposal, verdict } };
};

const setStage: Run = async (db, _ai, i) => {
  const inj = db.select().from(injury).where(and(eq(injury.id, String(i.injuryId)), isNull(injury.deletedAt))).all()[0];
  if (!inj) return refuse("that injury is not in your profile");
  if (inj.status === "resolved") return refuse("that injury is resolved");
  const stage = allRecords.rehabStages.find((r) => r.id === i.stageId);
  if (!stage || stage.scope.bodyArea !== inj.bodyArea) return refuse(`${i.stageId} is not a rehab stage for the ${inj.bodyArea}`);
  if (inj.stageId === stage.id) return refuse("the injury is already at that stage");
  // The user decides the stage; the card shows the criteria the record sets.
  return {
    ok: true,
    action: {
      type: "confirm",
      action: "set_injury_stage",
      summary: `Set ${inj.bodyArea} to stage ${stage.order}: ${stage.name}`,
      args: { injuryId: inj.id, stageId: stage.id, from: inj.stageId, name: stage.name, aim: stage.aim, pain: stage.pain, progressCriteria: stage.progressCriteria, sourceIds: stage.sourceIds },
    },
  };
};

const retest: Run = async (_db, _ai, i) => {
  const rule = allRecords.retestRules[0];
  if (!rule) return refuse("there is no re-test record");
  const testIds = Array.isArray(i.testIds) && i.testIds.length ? i.testIds.map(String) : [...rule.testIds];
  const bad = testIds.find((t) => !rule.testIds.includes(t));
  if (bad) return refuse(`${bad} is not part of the re-test`);
  return { ok: true, action: { type: "confirm", action: "start_retest", summary: `Start a re-test (${testIds.length} tests)`, args: { retestRuleId: rule.id, testIds } } };
};

const logSet: Run = async (_db, _ai, i) => {
  const ex = getExercise(String(i.exerciseId));
  if (!ex) return refuse(`${i.exerciseId} is not in the exercise catalogue`);
  const v = { reps: num(i.reps), loadKg: num(i.loadKg), durationS: num(i.durationS), rpe: num(i.rpe) };
  const within = (x: number | undefined, lo: number, hi: number) => x === undefined || (x >= lo && x <= hi);
  if (v.reps === undefined && v.loadKg === undefined && v.durationS === undefined) return refuse("reps, loadKg or durationS is needed");
  if (!within(v.reps, 1, 500) || !within(v.loadKg, 0, 600) || !within(v.durationS, 1, 14_400) || !within(v.rpe, 1, 10))
    return refuse("a value is out of range (reps 1-500, loadKg 0-600, durationS up to 4 h, rpe 1-10)");
  const args = { exerciseId: ex.id, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined)) };
  return { ok: true, action: { type: "confirm", action: "log_set", summary: `Log ${ex.id.replace(/_/g, " ")}`, args } };
};

const askSchema = { type: "string", description: "The user's request in their words" };
export const ACTION_TOOLS: (ToolDef & { run: Run })[] = [
  {
    name: "redraft_plan",
    description: "For bigger changes ('more knee work', 'I only have 30 minutes this week'): re-plan a week, day or session from the user's words through the validated planner. Returns a proposal for review; nothing changes until the user applies it.",
    input_schema: { type: "object", properties: { scope: { type: "string", enum: ["week", "day", "session"] }, ask: askSchema }, required: ["scope", "ask"] },
    run: redraft(["week", "day", "session"], "redraft_plan"),
  },
  {
    name: "edit_outline",
    description: "Change the 4-week outline (phases and focus) from the user's words. Returns a proposal for review.",
    input_schema: { type: "object", properties: { ask: askSchema }, required: ["ask"] },
    run: redraft(["outline"], "edit_outline"),
  },
  {
    name: "shorten_session",
    description: "Shorten a planned session (default: today's) to about N minutes. Protected rehab work and warm-up stay; the plan checks trim the rest. Returns a proposal for review.",
    input_schema: { type: "object", properties: { minutes: { type: "number" }, sessionId: { type: "string" } }, required: ["minutes"] },
    run: shorten,
  },
  {
    name: "set_injury_stage",
    description: "Set an injury's rehab stage. The user decides the stage; the app shows the stage's criteria on a confirm card. Needs the user to tap Confirm.",
    input_schema: { type: "object", properties: { injuryId: { type: "string" }, stageId: { type: "string" } }, required: ["injuryId", "stageId"] },
    run: setStage,
  },
  {
    name: "start_retest",
    description: "Start the short re-test (default: all the retest record's tests). Needs the user to tap Confirm.",
    input_schema: { type: "object", properties: { testIds: { type: "array", items: { type: "string" } } } },
    run: retest,
  },
  {
    name: "log_set",
    description: "Log a set the user just did (they confirm first). Needs exerciseId and at least one of reps, loadKg, durationS; rpe 1-10 optional.",
    input_schema: { type: "object", properties: { exerciseId: { type: "string" }, reps: { type: "number" }, loadKg: { type: "number" }, durationS: { type: "number" }, rpe: { type: "number" } }, required: ["exerciseId"] },
    run: logSet,
  },
];
