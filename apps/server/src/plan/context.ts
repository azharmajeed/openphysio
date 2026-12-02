import { exerciseFacts, historyLookup } from "@openphysio/catalog";
import {
  buildHistory,
  finding,
  hardSetMinRpeOf,
  injury,
  morningCheck,
  morningContextFromOutcome,
  normaliseExperience,
  painEntry,
  planningContext,
  plannedSession,
  planOutline,
  profile,
  screeningAnswer,
  selectDose,
  sessionOfRow,
  setLog,
  stageDoseOf,
  workout,
  type MorningContext,
  type MorningOutcome,
  type PlannedSessionRow,
  type ValidationContext,
} from "@openphysio/core";
import { allRecords, composeRecords, select } from "@openphysio/knowledge";
import { clinicianFindings } from "../scans/physio-report.ts";
import { and, desc, eq, gte, inArray, isNull } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { recordVersion, selectRecords, type Situation } from "./records.ts";

const DAY_MS = 86_400_000;
/** Spike-guard history, as the chat validator reads it. */
const HISTORY_DAYS = 30;
/** How far back the model sees sessions, pain and morning answers. */
const RECENT_DAYS = 28;

const facts = exerciseFacts();
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const mondayOf = (now: number) => day(now - ((new Date(now).getUTCDay() + 6) % 7) * DAY_MS);
const ageBand = (birthYear: number | null | undefined, now: number) => {
  if (birthYear == null) return null;
  const age = new Date(now).getUTCFullYear() - birthYear;
  return age < 18 ? "under-18" : age < 40 ? "18-39" : age < 60 ? "40-59" : "60-plus";
};

/** The red-flag screening items the person's latest answer stops on. */
function openRedFlags(rows: { itemId: string; answer: unknown; at: number }[]) {
  const latest = new Map<string, unknown>();
  for (const r of [...rows].sort((a, b) => a.at - b.at)) latest.set(r.itemId, r.answer);
  const is = (a: unknown, word: "yes" | "no") => a === (word === "yes") || (typeof a === "string" && a.toLowerCase() === word);
  return allRecords.screeningItems
    .filter((i) => {
      if (i.kind !== "red-flag" || !latest.has(i.id)) return false;
      const a = latest.get(i.id);
      return "atLeast" in i.stopWhen ? Number(a) >= i.stopWhen.atLeast : is(a, i.stopWhen.answer);
    })
    .map((i) => i.id);
}

export type PlanScope = "outline" | "week" | "day" | "session";
export type PlanRequest = { scope: PlanScope; ask?: string; weekStart?: string };

/**
 * Everything the loop needs: the validator's context, and `payload`, the only thing that leaves the laptop.
 * Not in the payload (TP-005 5.4): name, birth year (age band only), free-text descriptions, notes and transcripts,
 * Strava data, scan images. Only the columns named below are read into it.
 */
export async function buildPlanInput(db: BetterSQLite3Database, req: PlanRequest, now: number) {
  const weekStart = req.weekStart ?? mondayOf(now);
  const prof = db.select().from(profile).all()[0];
  const injuries = db.select().from(injury).where(isNull(injury.deletedAt)).all();
  const planned = db.select().from(plannedSession).where(isNull(plannedSession.deletedAt)).all() as unknown as PlannedSessionRow[];
  const findings = db.select().from(finding).where(and(isNull(finding.deletedAt), eq(finding.source, "app"))).all();
  // Confirmed physio-report items are used (journeys principle 14) but stay apart from the app's own findings: they
  // are never test results or progress (P10), and each carries source, who and when.
  const clinician = clinicianFindings(db);
  const screening = db.select().from(screeningAnswer).where(isNull(screeningAnswer.deletedAt)).all();
  const outline = db.select().from(planOutline).where(isNull(planOutline.deletedAt)).orderBy(desc(planOutline.startDate)).all()[0];

  const recentSince = now - RECENT_DAYS * DAY_MS;
  const workouts = db
    .select()
    .from(workout)
    .where(and(isNull(workout.deletedAt), gte(workout.startedAt, now - Math.max(HISTORY_DAYS, RECENT_DAYS) * DAY_MS)))
    .all();
  const sets = workouts.length
    ? db.select().from(setLog).where(and(isNull(setLog.deletedAt), inArray(setLog.workoutId, workouts.map((w) => w.id)))).all()
    : [];
  const pain = db.select().from(painEntry).where(and(isNull(painEntry.deletedAt), gte(painEntry.at, recentSince))).all();
  const mornings = db.select().from(morningCheck).where(and(isNull(morningCheck.deletedAt), gte(morningCheck.dueAt, recentSince))).all();

  /** The latest answered check of each injury, as the validator reads it (AC-22). */
  const latestMorning = (): MorningContext[] => {
    const latest = new Map<string, (typeof mornings)[number]>();
    for (const m of [...mornings].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) if (m.answer !== null && m.at !== null) latest.set(m.injuryId, m);
    return [...latest.values()].flatMap((m) => {
      const inj = injuries.find((i) => i.id === m.injuryId);
      const model = inj && select("painModels", { bodyArea: inj.bodyArea, ...(inj.injuryType ? { injuryType: inj.injuryType as never } : {}), ...(inj.stageId ? { stageId: inj.stageId } : {}), injured: true }).record;
      return model ? [morningContextFromOutcome(m.answer as MorningOutcome, inj, model)] : [];
    });
  };
  const records = composeRecords();
  const ctx: ValidationContext = {
    ...planningContext(
      {
        profile: prof,
        injuries,
        planned,
        history: buildHistory(workouts, sets, historyLookup, hardSetMinRpeOf(records.validator.loadLimits)),
        exercises: facts,
      },
      records.validator,
      now,
      outline?.startDate ?? weekStart,
    ),
    openRedFlagIds: openRedFlags(screening),
    morning: latestMorning(),
    findingIds: [...findings, ...clinician].map((f) => f.id),
  };
  // A clinician restriction on a body area binds like an active injury's avoid area (exercises avoiding it are blocked).
  for (const r of clinician)
    if (r.kind === "clinician-restriction" && typeof r.bodyArea === "string")
      ctx.injuries = [...ctx.injuries, { id: `restriction:${r.id}`, status: "active", bodyArea: r.bodyArea, avoidAreas: [r.bodyArea], stageId: null }];

  // What is true of the person, for record selection.
  const live = injuries.filter((i) => i.status !== "resolved");
  const goalIds = prof?.goals ?? [];
  const goals = allRecords.goals.filter((g) => goalIds.includes(g.id));
  const rules = allRecords.findingRules.filter((r) => findings.some((f) => f.ruleId === r.id));
  const stages = allRecords.rehabStages.filter((r) => live.some((i) => i.stageId === r.id));
  const needs = [...goals.flatMap((g) => g.needs), ...rules.flatMap((r) => r.implies), ...stages.flatMap((s) => s.include)];
  const set = (xs: (string | null | undefined)[]) => new Set(xs.filter((x): x is string => !!x));
  const band = ageBand(prof?.birthYear, now);
  const situation: Situation = {
    goalIds,
    quality: set(needs.map((n) => n.quality)),
    muscleGroupId: set(needs.map((n) => n.muscleGroupId)),
    modality: set(["mobility", ...goals.flatMap((g) => g.modalities)]),
    bodyArea: set([...live.flatMap((i) => [i.bodyArea, ...i.avoidAreas]), ...clinician.map((c) => (typeof c.bodyArea === "string" ? c.bodyArea : null)), ...needs.map((n) => ("bodyArea" in n ? n.bodyArea : undefined))]),
    injuryType: set(live.map((i) => i.injuryType)),
    stageId: set(live.map((i) => i.stageId)),
    ageBand: band,
    experience: prof?.experience ?? null,
    injured: live.length > 0,
    findingRuleIds: rules.map((r) => r.id),
  };
  // Exercises the person may use: owned equipment, none an active injury says to avoid.
  const avoid = new Set<string>([...live.flatMap((i) => [i.bodyArea, ...i.avoidAreas]), ...ctx.injuries.filter((i) => i.id.startsWith("restriction:")).flatMap((i) => i.avoidAreas)]);
  const have = new Set(["bodyweight", ...ctx.profile.equipment]);
  const exercises = facts
    .filter((e) => e.equipment.some((q) => have.has(q)) && !e.avoidIf.some((a) => avoid.has(a)))
    .map((e) => ({
      id: e.id,
      sessionTypes: e.sessionTypes,
      pattern: e.pattern,
      loadType: e.loadType,
      impact: e.impact,
      unit: e.unit,
      muscleGroupIds: e.muscleGroupIds,
      level: e.level,
      regressionId: e.regressionId,
    }));

  // Dose records the composer would pick for these exercises and qualities, so the model sees (and may cite) them.
  const exp = normaliseExperience(prof?.experience);
  const byId = new Map(records.validator.doseGuidelines.map((r) => [r.id, r]));
  const stageOfInjury = (i: { stageId: string | null }) => records.validator.rehabStages.find((r) => r.id === i.stageId);
  const doseIds = new Set<string>();
  for (const e of facts.filter((f) => exercises.some((x) => x.id === f.id)))
    for (const quality of e.qualities?.filter((q) => situation.quality.has(q)) ?? [])
      for (const id of selectDose(e, records.validator, { base: { injured: live.length > 0, ...(exp ? { experience: exp } : {}) }, quality, preferred: [stageDoseOf(e, live, stageOfInjury, byId)] })?.ids ?? []) doseIds.add(id);
  const selected = selectRecords(situation, allRecords, doseIds);

  const recentSessions = workouts
    .filter((w) => w.startedAt >= recentSince)
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((w) => {
      const mine = sets.filter((s) => s.workoutId === w.id);
      const rpes = mine.flatMap((s) => (s.rpe === null ? [] : [s.rpe]));
      return {
        date: day(w.startedAt),
        type: w.type,
        minutes: w.durationS === null ? null : Math.round(w.durationS / 60),
        distanceKm: w.distanceM === null ? null : Math.round(w.distanceM / 100) / 10,
        plannedSessionId: w.plannedSessionId,
        sets: mine.length,
        avgRpe: rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null,
        exerciseIds: [...new Set(mine.map((s) => s.exerciseId))],
      };
    });

  const payload = {
    today: day(now),
    scope: req.scope,
    weekStart,
    ...(req.ask ? { ask: req.ask } : {}),
    profile: {
      ageBand: band,
      experience: prof?.experience ?? null,
      rankedGoalIds: goalIds,
      trainingWeekdays: prof?.trainingDays ?? [],
      poolWeekdays: prof?.poolDays ?? [],
      sessionMinutes: prof?.sessionMinutes ?? null,
      equipment: prof?.equipment ?? [],
    },
    injuries: live.map((i) => ({
      id: i.id,
      area: i.bodyArea,
      side: i.side,
      status: i.status,
      injuryType: i.injuryType,
      stageId: i.stageId,
      irritability: i.irritability,
      behaviour: i.behaviour,
    })),
    findings: [
      ...findings.map((f) => ({ id: f.id, ruleId: f.ruleId, status: f.status, source: "app" })),
      // The clinician's name is a third person's data and the plan does not need it: source and date only.
      ...clinician.map((c) => {
        const rest: Record<string, unknown> = { ...c };
        delete rest.who;
        return rest;
      }),
    ],
    recentSessions,
    painReports: pain.map((p) => ({ date: day(p.at), area: p.bodyArea, score: p.score, kind: p.kind, exerciseId: p.exerciseId })),
    morningChecks: mornings.flatMap((m) => (m.answer === null ? [] : [{ injuryId: m.injuryId, outcome: m.answer, date: day(m.at ?? m.dueAt) }])),
    currentPlan: planned
      .filter((r) => r.date >= day(Date.parse(weekStart) - 7 * DAY_MS))
      .map((r) => {
        const s = sessionOfRow(r);
        return {
          sessionId: s.sessionId,
          date: s.date,
          type: s.type,
          status: r.status,
          items: s.items.map((i) => ({ exerciseId: i.exerciseId, sets: i.sets, amount: i.amount, unit: i.unit, restSec: i.restSec })),
        };
      }),
    exercises,
    records: selected.records,
    recordVersion: recordVersion(),
  };
  return { ctx, payload, recordIds: selected.ids, recordVersion: recordVersion() };
}
