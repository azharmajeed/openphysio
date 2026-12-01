import { exerciseFacts, getExercise, historyLookup, type Exercise } from "@openphysio/catalog";
import {
  buildHistory,
  hardSetMinRpeOf,
  injury,
  normaliseExperience,
  pick,
  planningContext,
  plannedSession,
  profile,
  resolveDose,
  rowsOfProposal,
  sessionOfRow,
  setLog,
  validate,
  workout,
  type AdaptChange,
  type PlanItem,
  type PlanProposal,
  type ProposalChange,
  type ValidatorResult,
  type PlannedSessionRow,
} from "@openphysio/core";
import { composeRecords } from "@openphysio/knowledge";
import { and, eq, gte, inArray, isNull } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { ToolDef } from "../ai/index.ts";
import { recordVersion } from "../plan/records.ts";

/** A validated change, in C4's AdaptChange shape, plus the session as it would look so the phone can save it as is. */
export type Proposal = { change: AdaptChange; session: PlannedSessionRow };
export type Outcome = { ok: true; proposal: Proposal } | { ok: false; reason: string };

export const PROPOSE_TOOL: ToolDef = {
  name: "propose_plan_change",
  description:
    "Propose one change to a planned session. Nothing changes until the user taps Apply; the server refuses unsafe proposals and tells you why. kind swap: needs sessionId, exerciseId (planned one), toExerciseId. kind volume: sessionId, exerciseId, sets and/or amount. kind move: sessionId, toDate.",
  input_schema: {
    type: "object",
    properties: {
      kind: { type: "string", enum: ["swap", "volume", "move"] },
      sessionId: { type: "string" },
      exerciseId: { type: "string" },
      toExerciseId: { type: "string" },
      sets: { type: "number" },
      amount: { type: "number" },
      toDate: { type: "string", description: "YYYY-MM-DD" },
      reason: { type: "string", description: "Plain words for the user" },
    },
    required: ["kind", "sessionId", "reason"],
  },
};

const DAY_MS = 86_400_000;
const HISTORY_DAYS = 30;
const words = (s: string) => s.replace(/[-_]/g, " ");
const refuse = (reason: string): Outcome => ({ ok: false, reason: `refused: ${reason}` });
const noReason = { text: "", recordIds: [], findingIds: [] };

async function history(db: BetterSQLite3Database, now: number) {
  const ws = db
    .select()
    .from(workout)
    .where(and(isNull(workout.deletedAt), gte(workout.startedAt, now - HISTORY_DAYS * DAY_MS)))
    .all();
  const sets = ws.length
    ? db
        .select()
        .from(setLog)
        .where(and(isNull(setLog.deletedAt), inArray(setLog.workoutId, ws.map((w) => w.id))))
        .all()
    : [];
  return buildHistory(ws, sets, historyLookup, hardSetMinRpeOf(records.validator.loadLimits));
}

const facts = exerciseFacts();
const records = composeRecords();
const minutesPerKm = records.validator.loadLimits.find((l) => l.metric === "run-distance")?.assumedPace?.minutesPerKilometer ?? 1;

const vr = { ...records.validator, otherRecordIds: records.goals.map((g) => g.id) };

/** The chat-mode validator (TP-005 5.2) over `changes`; `sessionMinutes` overrides the profile's length limit. */
export async function chatValidate(db: BetterSQLite3Database, now: number, changes: ProposalChange[], sessionMinutes?: number): Promise<ValidatorResult> {
  const planned = db.select().from(plannedSession).where(isNull(plannedSession.deletedAt)).all() as unknown as PlannedSessionRow[];
  const injuries = db.select().from(injury).where(isNull(injury.deletedAt)).all();
  const ctx = planningContext(
    { profile: db.select().from(profile).all()[0], injuries, planned, history: await history(db, now), exercises: facts },
    records.validator,
    now,
    planned.map((p) => p.date).sort()[0] ?? changes[0]?.before?.date ?? changes[0]?.after?.date ?? "",
  );
  if (sessionMinutes) ctx.profile = { ...ctx.profile, sessionMinutes };
  return validate(
    { scope: "session", changes, recordIds: [], findingIds: [], recordVersion: recordVersion(), source: "chat", model: null },
    ctx,
    vr,
    "chat",
  );
}

/** Dose records are scoped by quality, muscle group and experience (the composer's scope); most specific query first. */
function doseQueries(db: BetterSQLite3Database, ex: { qualities?: readonly string[]; muscleGroupIds: readonly string[] }, injured: boolean) {
  const exp = normaliseExperience(db.select().from(profile).all()[0]?.experience);
  const base = { injured, ...(exp ? { experience: exp } : {}) };
  return [undefined, ...(ex.qualities ?? [])]
    .flatMap((q) => [undefined, ...ex.muscleGroupIds].map((g) => ({ ...base, ...(q ? { quality: q } : {}), ...(g ? { muscleGroupId: g } : {}) })))
    .sort((a, b) => Object.keys(b).length - Object.keys(a).length);
}

/**
 * Sources for one exercise (R9, AC-2): the dose records its dose came from, and the rehab stage when an active injury
 * touches it. Stage doses come first, as the validator clamps to them.
 */
function sourcesOf(db: BetterSQLite3Database, exerciseId: string): string[] {
  const ex = facts.find((f) => f.id === exerciseId);
  if (!ex) return [];
  const injuries = db.select().from(injury).where(isNull(injury.deletedAt)).all().filter((i) => i.status !== "resolved");
  const stages = injuries.flatMap((inj) => {
    const st = records.validator.rehabStages.find((s) => s.id === inj.stageId);
    if (!st) return [];
    const inc = st.include.filter(
      (i) =>
        (i.pattern !== undefined || i.loadType !== undefined || i.muscleGroupId !== undefined) &&
        (i.pattern === undefined || i.pattern === ex.pattern) &&
        (i.loadType === undefined || i.loadType === ex.loadType) &&
        (i.muscleGroupId === undefined || ex.muscleGroupIds.includes(i.muscleGroupId)),
    );
    const touches = ex.loads.includes(inj.bodyArea) || ex.avoidIf.includes(inj.bodyArea);
    return inc.length || touches ? [{ id: st.id, preferred: inc.flatMap((i) => i.doseGuidelineIds) }] : [];
  });
  const byId = new Map(records.validator.doseGuidelines.map((r) => [r.id, r]));
  const preferred = stages.flatMap((s) => s.preferred).map((id) => byId.get(id));
  const queries = doseQueries(db, ex, injuries.length > 0);
  const dose = resolveDose(ex, records.validator, queries, preferred);
  return [...new Set([...(dose?.ids ?? []), ...stages.map((s) => s.id)])];
}

/**
 * Fills the reasons the chat tools used to leave empty, so the phone shows a source for every changed item. Items the
 * change did not touch keep the reason stored with the session. Move and shorten also cite the session rule.
 */
export function citeProposal(db: BetterSQLite3Database, proposal: PlanProposal, before: PlannedSessionRow, why: string, sessionRule = false): void {
  const s = proposal.changes[0]?.after;
  if (!s) return;
  const old = [...before.warmup, ...before.items];
  const reasons = (before.reasons ?? []) as { scope?: string; exerciseId?: string; text?: string; recordIds?: string[] }[];
  const rule = pick(records.validator.sessionRules, {})?.id;
  const changed: string[] = [];
  for (const i of s.items) {
    const same = old.some((o) => o.exerciseId === i.exerciseId && o.sets === i.sets && o.amount === i.amount);
    const kept = same && reasons.find((r) => r.scope === "item" && r.exerciseId === i.exerciseId && r.recordIds?.length);
    if (kept) i.reason = { text: kept.text ?? "", recordIds: kept.recordIds!, findingIds: [] };
    else {
      // no dose record fits (warm-up work the checks added): the session rule that asks for it
      const found = sourcesOf(db, i.exerciseId);
      const ids = found.length || !rule ? found : [rule];
      i.reason = { text: same ? "" : why, recordIds: ids, findingIds: [] };
      if (!same) changed.push(...ids);
    }
  }
  s.reason = { text: why, recordIds: [...new Set([...(sessionRule && rule ? [rule] : []), ...changed])], findingIds: [] };
  proposal.recordIds = [...new Set([...proposal.recordIds, ...s.reason.recordIds, ...s.items.flatMap((i) => i.reason.recordIds)])];
}

/** The change as a PlanProposal for the phone's proposal review, with its chat-mode verdict. */
export async function proposalOf(db: BetterSQLite3Database, now: number, before: PlannedSessionRow, after: PlannedSessionRow, why: string, sessionMinutes?: number, sessionRule = false) {
  const b = sessionOfRow(before);
  const a = { ...sessionOfRow(after), reason: { ...noReason, text: why } };
  const { proposal, ...verdict } = await chatValidate(db, now, [{ before: b, after: a }], sessionMinutes);
  citeProposal(db, proposal, before, why, sessionRule);
  return { proposal, verdict };
}

/**
 * What the validator says about the changed session: anything it would repair or block. Problems the session already
 * had are not held against the change: only new ones count.
 */
async function check(db: BetterSQLite3Database, now: number, before: PlannedSessionRow, after: PlannedSessionRow): Promise<string | undefined> {
  const run = (row: PlannedSessionRow) => chatValidate(db, now, [{ before: sessionOfRow(before), after: sessionOfRow(row) }]);
  const had = new Set((await run(before)).repairs.map((r) => r.message));
  const res = await run(after);
  const fresh = res.repairs.find((r) => !had.has(r.message));
  if (fresh) return fresh.message;
  if (res.verdict === "blocked") return res.issues.find((i) => !i.message.includes("no source record"))?.message ?? "the plan checks block this change";
}

/** The stored item for exercise `e` at the given dose. */
function build(old: PlanItem, e: Exercise, sets: number, amount: number): PlanItem {
  const item = rowsOfProposal(
    {
      scope: "session",
      changes: [{ before: null, after: { sessionId: null, date: "", type: "gym", title: "", items: [{ exerciseId: e.id, sets, amount, unit: e.unit, restSec: old.restSec, notes: old.intensity ?? null, reason: noReason }], reason: noReason } }],
      recordIds: [],
      findingIds: [],
      recordVersion: "",
      source: "chat",
      model: null,
    },
    facts,
    { minutesPerKm, warmupIds: new Set() },
  )[0]!.items[0]!;
  return { ...item, block: old.block, notes: old.notes };
}

export async function validateProposal(db: BetterSQLite3Database, input: Record<string, unknown>, now = Date.now()): Promise<Outcome> {
  const s = db
    .select()
    .from(plannedSession)
    .where(and(eq(plannedSession.id, String(input.sessionId)), isNull(plannedSession.deletedAt)))
    .all()[0] as PlannedSessionRow | undefined;
  if (!s) return refuse("that session is not in your plan");
  if (s.status !== "planned") return refuse(`that session is already ${s.status}`);
  const reason = typeof input.reason === "string" ? input.reason : "";
  const mk = (change: Omit<AdaptChange, "sessionId" | "reason">, session: PlannedSessionRow): Outcome => ({
    ok: true,
    proposal: { change: { sessionId: s.id, reason, ...change }, session: { ...session, updatedAt: now } },
  });

  if (input.kind === "move") {
    const to = typeof input.toDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.toDate) ? input.toDate : "";
    if (!to) return refuse("toDate must be YYYY-MM-DD");
    if (to < new Date(now).toISOString().slice(0, 10)) return refuse("that date is in the past");
    if (to === s.date) return refuse("the session is already on that date");
    const moved = { ...s, date: to };
    const why = await check(db, now, s, moved);
    return why ? refuse(why) : mk({ kind: "move", from: s.date, to }, moved);
  }

  const idx = s.items.findIndex((i) => i.exerciseId === input.exerciseId);
  if (idx < 0) return refuse(`${input.exerciseId} is not in that session`);
  const old = s.items[idx]!;
  let target: Exercise | undefined;
  let sets = old.sets;
  let amount = old.amount;
  if (input.kind === "swap") {
    target = getExercise(String(input.toExerciseId));
    if (!target) return refuse(`${input.toExerciseId} is not in the exercise catalogue`);
  } else if (input.kind === "volume") {
    target = getExercise(old.exerciseId);
    if (!target) return refuse(`${old.exerciseId} is not in the exercise catalogue`);
    const num = (v: unknown, d: number) => (v === undefined ? d : typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.round(v) : NaN);
    sets = num(input.sets, old.sets);
    amount = num(input.amount, old.amount);
    if (Number.isNaN(sets) || Number.isNaN(amount)) return refuse("sets and amount must be whole numbers of at least 1");
    if (sets === old.sets && amount === old.amount) return refuse("that is the current volume");
  } else return refuse("kind must be swap, volume or move");

  if (input.kind === "swap") {
    // the new exercise starts inside the dose records' ranges (same unit: the planned amount, clamped)
    const t = facts.find((f) => f.id === target.id)!;
    const injured = db.select().from(injury).where(isNull(injury.deletedAt)).all().some((i) => i.status !== "resolved");
    const d = resolveDose(t, records.validator, doseQueries(db, t, injured));
    if (d) {
      sets = Math.min(d.sets.max, Math.max(d.sets.min, sets));
      amount = old.unit === target.unit ? Math.min(d.amount.max, Math.max(d.amount.min, amount)) : d.amount.min;
    }
  }
  const nu = build(old, target, sets, amount);
  const changed = { ...s, items: s.items.map((i, k) => (k === idx ? nu : i)) };
  // Injuries always apply. A change that eases the load is not held to the checks.
  const why = await check(db, now, s, changed);
  if (why && (input.kind === "swap" || sets > old.sets || amount > old.amount)) return refuse(why);

  const dose = (i: PlanItem) => (i.distanceM || i.sets === 1 ? `${i.amount} ${i.unit}` : `${i.sets} x ${i.amount} ${i.unit}`);
  return mk(
    input.kind === "swap"
      ? { kind: "swap", exerciseId: old.exerciseId, from: words(old.exerciseId), to: words(nu.exerciseId) }
      : { kind: "volume", exerciseId: old.exerciseId, from: dose(old), to: dose(nu) },
    changed,
  );
}
