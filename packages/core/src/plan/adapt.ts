import type { ProgressionRuleRecord } from "../checks/types.ts";
import { painAdvice, spikeGuard, type PainModelRecord, type SpikeMetric } from "../safety/index.ts";
import { DAYS_PER_WEEK, MINUTES_PER_HOUR, MS_PER_DAY } from "../units.ts";
import type { LoadLimitRecord } from "../validate/types.ts";
import type { BodyArea, PainKind } from "../types/index.ts";
import type { PlanExercise, PlanHistory, PlanItem, PlannedSessionRow } from "./types.ts";

/** The knowledge records adaptation reads; callers pick the ones that apply and pass them in. */
export interface AdaptRules {
  progression: ProgressionRuleRecord;
  painModel: PainModelRecord;
  /** For the spike guard on growth steps. */
  loadLimits: readonly LoadLimitRecord[];
}

export type ChangeKind = "regress" | "progress" | "remove" | "lower_intensity" | "keep" | "swap" | "volume" | "move";

export interface AdaptChange {
  sessionId: string;
  kind: ChangeKind;
  exerciseId?: string;
  from: string;
  to: string;
  /** Plain words. */
  reason: string;
  /** Pain stop: the user should see a physio, not just train around it. */
  flag?: boolean;
  sourceIds?: readonly string[];
  grade?: string;
}

export type AdaptExercise = PlanExercise & { loads: readonly BodyArea[]; progressionId?: string };

export interface AdaptInput {
  /** All planned sessions; the engine picks this week and next week itself. */
  block: readonly PlannedSessionRow[];
  /** Logged sets in this week. */
  logs: readonly { exerciseId: string; rpe: number | null; at: number }[];
  pain: readonly { bodyArea: BodyArea; score: number; kind: PainKind; exerciseId?: string | null; at: number }[];
  recovery: readonly { date: string; sleepMin?: number | null; restingHr?: number | null }[];
  /** Catalogue (structural; core does not import it). */
  exercises: readonly AdaptExercise[];
  history: PlanHistory;
  now: number;
  rules: AdaptRules;
}

export interface WeekWindow {
  /** The plan's own 7-day weeks counted from its first session. YYYY-MM-DD, inclusive. */
  current: { start: string; end: string };
  next: { start: string; end: string };
}

export interface AdaptResult {
  changes: AdaptChange[];
  /** Next-week sessions with the changes applied (updatedAt bumped), ready to save. */
  sessions: PlannedSessionRow[];
  week: WeekWindow | null;
}

const DAY_MS = MS_PER_DAY;
const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().split("T")[0]!;
const plus = (d: string, n: number) => iso(day(d) + n * DAY_MS);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const words = (s: string) => s.replace(/[-_]/g, " ");

/** Plan weeks are 7-day chunks from the first session; null when today is outside the plan or no later week exists. */
export function weekWindow(block: readonly { date: string }[], today: string): WeekWindow | null {
  const dates = block.map((s) => s.date).sort();
  if (!dates.length) return null;
  const n = Math.floor((day(today) - day(dates[0]!)) / (DAYS_PER_WEEK * DAY_MS));
  if (n < 0) return null;
  const start = plus(dates[0]!, n * DAYS_PER_WEEK);
  const next = plus(start, DAYS_PER_WEEK);
  if (next > dates.at(-1)!) return null;
  return { current: { start, end: plus(start, DAYS_PER_WEEK - 1) }, next: { start: next, end: plus(next, DAYS_PER_WEEK - 1) } };
}

/** Days left in the current plan week, today included. */
export const daysLeftInWeek = (w: WeekWindow, today: string) => Math.round((day(w.current.end) - day(today)) / DAY_MS) + 1;

type Readiness = AdaptRules["progression"]["readiness"][number];
type Tired = { note: string; action: Readiness["action"] };

/** The rule's comparison of a value with a threshold. */
const crosses = (v: number, t: number, r: Readiness) =>
  r.direction === "below" ? v < t : r.direction === "at-or-below" ? v <= t : r.direction === "above" ? v > t : v >= t;
const sdOf = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) * (x - m))));
};

/** First readiness rule of the record that fires on the recent recovery rows. */
function recoveryNote(recovery: AdaptInput["recovery"], today: string, rules: AdaptRules): Tired | null {
  const c = rules.progression.readinessWindow;
  const rows = recovery
    .filter((r) => r.date <= today && day(today) - day(r.date) < c.lookbackDays * DAY_MS)
    .sort((a, b) => b.date.localeCompare(a.date));
  const vals = (k: "sleepMin" | "restingHr", from: number, to?: number) =>
    rows.slice(from, to).map((r) => r[k]).filter((v): v is number => v != null);
  for (const r of rules.progression.readiness) {
    if (r.metric === "sleep-hours") {
      const sleep = vals("sleepMin", 0, c.sleepDays);
      const hours = mean(sleep) / MINUTES_PER_HOUR;
      if (sleep.length === c.sleepDays && crosses(hours, r.threshold, r))
        return { action: r.action, note: `you slept about ${hours.toFixed(1)} h a night lately` };
    } else if (r.metric === "resting-hr-above-baseline-bpm") {
      // a rolling mean against the person's own earlier baseline, over the threshold (bpm or SDs) on each latest day
      const hr = vals("restingHr", 0);
      const base = hr.slice(c.hrRollingDays + c.hrSustainDays - 1);
      if (base.length < c.hrBaselineMinDays) continue;
      const rolling = Array.from({ length: c.hrSustainDays }, (_, k) => mean(hr.slice(k, k + c.hrRollingDays)));
      const sd = sdOf(base);
      const over = (m: number) => crosses(m - mean(base), r.threshold, r) || (r.thresholdSd != null && sd > 0 && crosses(m - mean(base), r.thresholdSd * sd, r));
      if (rolling.every(over))
        return { action: r.action, note: `your resting heart rate is up (${Math.round(rolling[0]!)} vs about ${Math.round(mean(base))})` };
    }
  }
  return null;
}

const PAIN_ORDER = ["continue", "easier_variant", "stop_see_physio"] as const;
const PAIN_RANK = Object.fromEntries(PAIN_ORDER.map((a, i) => [a, i])) as Record<(typeof PAIN_ORDER)[number], number>;

/** Adjusts next week's planned sessions from what this week actually looked like. Pure; never mutates the input. */
export function adaptNextWeek(input: AdaptInput): AdaptResult {
  const { progression: pr, painModel } = input.rules;
  const lower = pr.steps.removeSets ?? 0;
  const today = iso(input.now);
  const week = weekWindow(input.block, today);
  if (!week) return { changes: [], sessions: [], week };
  const meta = { sourceIds: pr.sourceIds, grade: pr.grade };
  const ex = new Map(input.exercises.map((e) => [e.id, e]));
  const inWeek = (s: { date: string }, w: { start: string; end: string }) => s.date >= w.start && s.date <= w.end;
  const live = input.block.filter((s) => !s.deletedAt);
  const cur = live.filter((s) => inWeek(s, week.current));
  const next = live.filter((s) => s.status === "planned" && inWeek(s, week.next));
  const changes: AdaptChange[] = [];

  // Missed sessions are dropped, never stacked onto next week.
  for (const s of cur.filter((s) => s.status !== "done" && s.date < today))
    changes.push({ sessionId: s.id, kind: "keep", from: s.title, to: s.title, reason: `You missed "${s.title}" (${s.date}). It is not added to next week, so the week stays doable.` });

  const done = cur.filter((s) => s.status === "done").length;
  const due = cur.filter((s) => s.status === "done" || s.date <= today).length;
  const goodWeek = due >= pr.progress.minSessions && done / due >= pr.progress.completionMin;

  const rpes = new Map<string, number[]>();
  for (const l of input.logs) if (l.rpe != null) rpes.set(l.exerciseId, [...(rpes.get(l.exerciseId) ?? []), l.rpe]);
  const rpeAvg = (id: string) => {
    const r = rpes.get(id) ?? [];
    return r.length >= pr.progress.minSets ? mean(r) : null;
  };

  // Worst advice per body area, plus the exercises the pain was logged on.
  const areas = new Map<BodyArea, { level: keyof typeof PAIN_RANK; ids: Set<string> }>();
  for (const p of input.pain) {
    const level = painAdvice({ score: p.score, kind: p.kind }, painModel);
    const a = areas.get(p.bodyArea) ?? { level: "continue" as const, ids: new Set<string>() };
    if (PAIN_RANK[level] > PAIN_RANK[a.level]) a.level = level;
    if (p.exerciseId && level !== "continue") a.ids.add(p.exerciseId);
    areas.set(p.bodyArea, a);
  }
  /** Body area whose pain is at `level` and either was logged on this exercise or is loaded by it. */
  const painFor = (id: string, level: "easier_variant" | "stop_see_physio") =>
    [...areas].find(([area, a]) => a.level === level && (a.ids.has(id) || ex.get(id)?.loads.includes(area)))?.[0];

  const tired = recoveryNote(input.recovery, today, input.rules);
  const out: PlannedSessionRow[] = [];

  for (const s of next) {
    const log = (ch: Omit<AdaptChange, "sessionId">) => changes.push({ sessionId: s.id, ...meta, ...ch });
    let items: PlanItem[] = [];
    for (const i of s.items) {
      const stop = painFor(i.exerciseId, "stop_see_physio");
      if (stop) {
        log({ kind: "remove", exerciseId: i.exerciseId, flag: true, from: words(i.exerciseId), to: "removed", reason: `You logged pain in your ${words(stop)} that needs a physio. ${words(i.exerciseId)} loads it, so it is out until you have had it checked.` });
        continue;
      }
      const easier = painFor(i.exerciseId, "easier_variant");
      const hard = rpeAvg(i.exerciseId);
      if (easier || (hard != null && hard >= pr.regress.rpeMin)) {
        const why = easier ? `You logged ${words(easier)} pain above the comfortable level` : `This felt like RPE ${hard!.toFixed(1)} on average (limit ${pr.regress.rpeMin})`;
        const reg = ex.get(ex.get(i.exerciseId)?.regressionId ?? "");
        if (reg) {
          log({ kind: "regress", exerciseId: i.exerciseId, from: words(i.exerciseId), to: words(reg.id), reason: `${why}, so next week uses the easier version.` });
          items.push({ ...i, exerciseId: reg.id, unit: reg.unit, muscles: [...reg.primaryMuscles] });
          continue;
        }
        if (lower > 0 && i.sets > 1) {
          log({ kind: "lower_intensity", exerciseId: i.exerciseId, from: `${i.sets} sets`, to: `${i.sets - lower} sets`, reason: `${why} and there is no easier version, so one set fewer.` });
          items.push({ ...i, sets: i.sets - lower });
          continue;
        }
      }
      items.push({ ...i });
    }

    if (tired?.action === "regress") {
      const n = lower > 0 ? items.filter((i) => i.sets > 1).length : 0;
      if (n) {
        items = items.map((i) => (i.sets > 1 ? { ...i, sets: i.sets - lower } : i));
        log({ kind: "lower_intensity", from: "planned volume", to: `${lower} set fewer on ${n} exercise(s)`, reason: `Recovery looks low: ${tired.note}. One notch easier this session (a coaching convention, grade ${pr.grade}, not a medical rule).` });
      }
    } else if (tired?.action === "hold") {
      log({ kind: "keep", from: "planned volume", to: "planned volume", reason: `Recovery looks low: ${tired.note}. Nothing is added this session (a coaching convention, grade ${pr.grade}, not a medical rule).` });
    } else {
      // a nudge only prompts; the plan goes on as it would have
      if (tired) log({ kind: "keep", from: "planned volume", to: "planned volume", reason: `Recovery may be low: ${tired.note}. If you feel run down, take this session easier; the plan is not changed for it (a coaching convention, grade ${pr.grade}, not a medical rule).` });
      if (goodWeek) {
        const orig = new Set(s.items.map((i) => i.exerciseId));
        items = items.map((i) => {
          const avg = rpeAvg(i.exerciseId);
          if (!orig.has(i.exerciseId) || painFor(i.exerciseId, "easier_variant") || avg == null || avg > pr.progress.rpeMax) return i;
          const up = grow(i, items, input, s.date);
          if (!up) return i;
          log({ kind: "progress", exerciseId: i.exerciseId, from: describe(i), to: describe(up), reason: `You did ${done} of ${due} sessions and this felt manageable (RPE ${avg.toFixed(1)}), so a little more, within the safe weekly increase.` });
          return up;
        });
      }
    }

    if (JSON.stringify(items) !== JSON.stringify(s.items)) out.push({ ...s, items, updatedAt: input.now });
  }
  return { changes, sessions: out, week };
}

const describe = (i: PlanItem) => (i.distanceM ? `${i.amount} min` : `${i.sets} sets`);

/** One step up for an item, or null when the spike guard says no (no recent history, no step size or no spike record also means no). */
function grow(i: PlanItem, all: PlanItem[], input: AdaptInput, date: string): PlanItem | null {
  const { steps } = input.rules.progression;
  const at = Date.parse(`${date}T12:00:00Z`);
  const capped = (metric: SpikeMetric, planned: number, history: { at: number; value: number }[]) => {
    const spike = input.rules.loadLimits.find((l) => l.metric === LIMIT_OF[metric] && l.spike)?.spike;
    return !spike || spikeGuard({ metric, planned, history, now: at, starter: 0, ...spike }).capped;
  };
  if (i.distanceM) {
    const amount = Math.round(i.amount * (steps.runTimeRatio ?? 1));
    const m = (i.distanceM * amount) / i.amount;
    return amount > i.amount && !capped("run_distance_m", m, input.history.runs.map((r) => ({ at: r.at, value: r.distanceM }))) ? { ...i, amount, distanceM: m } : null;
  }
  const add = steps.addSets ?? 0;
  if (add <= 0) return null;
  const sets = i.sets + add;
  if (i.footContacts) {
    const fc = (i.footContacts / i.sets) * sets;
    return capped("foot_contacts", fc, input.history.plyoContacts.map((p) => ({ at: p.at, value: p.contacts }))) ? null : { ...i, sets, footContacts: fc };
  }
  for (const m of i.muscles) {
    const total = all.reduce((n, x) => n + (x.muscles.includes(m) ? x.sets : 0), 0) + add;
    if (capped("hard_sets", total, (input.history.hardSetsByMuscle[m] ?? []).map((h) => ({ at: h.at, value: h.sets })))) return null;
  }
  return { ...i, sets };
}

/** Load-limit metric the spike guard's metric reads. */
const LIMIT_OF: Record<SpikeMetric, LoadLimitRecord["metric"]> = { run_distance_m: "run-distance", foot_contacts: "foot-contacts", hard_sets: "hard-sets" };
