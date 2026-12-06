import { morningOutcome, type MorningOutcome, type PainModelRecord } from "../safety/pain-monitor.ts";
import { DAYS_PER_WEEK, HOURS_PER_DAY, MS_PER_DAY } from "../units.ts";
import type { RetestRuleRecord } from "./types.ts";

export * from "./types.ts";

const HOUR_MS = MS_PER_DAY / HOURS_PER_DAY;

/** A morning_check row, as far as this logic reads it. `answer` holds a MorningOutcome. */
export interface MorningCheckLike {
  injuryId: string;
  sessionId: string | null;
  dueAt: number;
  answer: string | null;
  at: number | null;
  deletedAt?: number | null;
}
export interface InjuryLike {
  id: string;
  status: string;
  deletedAt?: number | null;
  bodyArea: string;
  /** When the app first learned of the injury or symptom (ms); read by the re-test trigger. */
  reportedAt?: number | null;
}
/** A finished session and the body areas its exercises load. */
export interface LoadedSession {
  id: string;
  endedAt: number;
  areas: readonly string[];
}

const live = <T extends { deletedAt?: number | null }>(xs: readonly T[]) => xs.filter((x) => x.deletedAt == null);
const activeInjuries = (injuries: readonly InjuryLike[]) => live(injuries).filter((i) => i.status === "active");
type Window = Pick<PainModelRecord, "nextMorning">;
const windowMs = (m: Window) => (m.nextMorning.askAfterHours.max - m.nextMorning.askAfterHours.min) * HOUR_MS;

/** Answered checks of one injury, oldest first. */
const answered = (checks: readonly MorningCheckLike[], injuryId: string) =>
  live(checks)
    .filter((c) => c.injuryId === injuryId && c.answer != null && c.at != null)
    .sort((a, b) => a.at! - b.at!);

/** Injuries whose latest answer was a flare. Settled or same answers end it. */
export function injuriesInFlare(checks: readonly MorningCheckLike[], injuries: readonly InjuryLike[]): string[] {
  return activeInjuries(injuries)
    .filter((i) => answered(checks, i.id).at(-1)?.answer === "flare")
    .map((i) => i.id);
}

/**
 * Checks to create now (the caller saves them): one per finished session that loaded an active injury's area, asked
 * the record's hours after it ended, while that window is still open; plus one a day for every injury in a flare.
 * With no active injury this is always empty.
 */
export function scheduleMorningChecks(input: {
  now: number;
  injuries: readonly InjuryLike[];
  sessions: readonly LoadedSession[];
  checks: readonly MorningCheckLike[];
  model: Window;
}): { injuryId: string; sessionId: string | null; dueAt: number }[] {
  const { now, model } = input;
  const injuries = activeInjuries(input.injuries);
  const checks = live(input.checks);
  const out: { injuryId: string; sessionId: string | null; dueAt: number }[] = [];
  const { min } = model.nextMorning.askAfterHours;
  for (const inj of injuries) {
    for (const s of input.sessions) {
      const dueAt = s.endedAt + min * HOUR_MS;
      const open = now <= dueAt + windowMs(model);
      const had = checks.some((c) => c.injuryId === inj.id && c.sessionId === s.id);
      if (s.areas.includes(inj.bodyArea) && open && !had) out.push({ injuryId: inj.id, sessionId: s.id, dueAt });
    }
  }
  for (const id of injuriesInFlare(checks, injuries)) {
    const last = Math.max(...checks.filter((c) => c.injuryId === id).map((c) => c.dueAt));
    const dueAt = Math.max(last + MS_PER_DAY, now);
    const pending = checks.some((c) => c.injuryId === id && c.answer == null);
    if (!pending) out.push({ injuryId: id, sessionId: null, dueAt });
  }
  return out;
}

/** Unanswered checks to ask about now: past their time, inside the window, for an active injury. */
export function dueMorningChecks<T extends MorningCheckLike>(checks: readonly T[], injuries: readonly InjuryLike[], now: number, model: Window): T[] {
  const ids = new Set(activeInjuries(injuries).map((i) => i.id));
  return live(checks).filter((c) => c.answer == null && ids.has(c.injuryId) && c.dueAt <= now && now <= c.dueAt + windowMs(model));
}

/** What the next proposal and the validator should know after an answer. */
export interface MorningContext {
  injuryId: string;
  outcome: MorningOutcome;
  /** Sets taken off the last planned level of work on the injured area (0 = unchanged). */
  stepBackSets: number;
  /** Flare: only protected work of the stage stays. */
  protectedOnly: boolean;
  /** Worse or flare: nothing progresses on this area. */
  holdProgress: boolean;
  /** Flare: re-test once settled, when the record says so. */
  retestAfterSettling: boolean;
}

/**
 * What planning should know for an outcome that is already stored (a morning_check row keeps the outcome, not the two
 * pain readings). The one place the outcome becomes factors from the pain model record.
 */
export function morningContextFromOutcome(outcome: MorningOutcome, injury: Pick<InjuryLike, "id">, model: PainModelRecord): MorningContext {
  const flare = outcome === "flare";
  return {
    injuryId: injury.id,
    outcome,
    stepBackSets: flare ? model.flare.stepBackSets : 0,
    protectedOnly: flare && model.flare.protectedOnly,
    holdProgress: flare || outcome === "worse",
    retestAfterSettling: flare && model.flare.retest,
  };
}

/** The row update for an answer (pain now against pain before the session) and what it means for planning. */
export function applyMorningCheck(
  input: { check: Pick<MorningCheckLike, "injuryId">; painBefore: number; painNow: number; now: number },
  model: PainModelRecord,
): { patch: { answer: MorningOutcome; at: number }; context: MorningContext } {
  const outcome = morningOutcome({ before: input.painBefore, now: input.painNow }, model);
  return {
    patch: { answer: outcome, at: input.now },
    context: morningContextFromOutcome(outcome, { id: input.check.injuryId }, model),
  };
}

export type RetestDue =
  | { due: false }
  | { due: true; scope: "short"; reason: "cadence" | "flare"; testIds: readonly string[] }
  | { due: true; scope: "full"; reason: "new-injury"; injuryIds: readonly string[] };

/**
 * Offer the full assessment again when the record says a new injury or symptom asks for it and one was reported since
 * the last finished assessment. Otherwise offer the short re-test when the record's cadence has passed since then, or
 * when a flare has settled since then. A first assessment is an offer elsewhere, never a re-test.
 */
export function retestDue(input: {
  now: number;
  rule: RetestRuleRecord;
  assessments: readonly { completedAt: number | null; deletedAt?: number | null }[];
  checks: readonly MorningCheckLike[];
  injuries: readonly InjuryLike[];
}): RetestDue {
  const { now, rule } = input;
  const last = Math.max(...live(input.assessments).map((a) => a.completedAt ?? -Infinity));
  if (last === -Infinity) return { due: false };
  const testIds = rule.testIds;
  const fresh = live(input.injuries).filter((i) => i.reportedAt != null && i.reportedAt > last);
  if (rule.onNewInjury && fresh.length) return { due: true, scope: "full", reason: "new-injury", injuryIds: fresh.map((i) => i.id) };
  if (now >= last + rule.cadenceWeeks.min * DAYS_PER_WEEK * MS_PER_DAY) return { due: true, scope: "short", reason: "cadence", testIds };
  if (!rule.onFlare) return { due: false };
  const settledAfterFlare = activeInjuries(input.injuries).some((i) => {
    const a = answered(input.checks, i.id);
    const flareAt = a.filter((c) => c.answer === "flare").at(-1)?.at;
    return flareAt != null && flareAt > last && a.at(-1)?.answer === "settled";
  });
  return settledAfterFlare ? { due: true, scope: "short", reason: "flare", testIds } : { due: false };
}
