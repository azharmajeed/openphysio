import { spikeGuard, type SpikeMetric } from "../safety/spike-guard.ts";
import type { PlanProposal, ProposalItem, ProposalSession, ValidatorVerdict } from "../proposal/index.ts";
import { DAYS_PER_WEEK, FLOAT_EPSILON, HOURS_PER_DAY, METERS_PER_KM } from "../units.ts";
import { baseRange, dateOf, dayNum, hoursOf, normaliseExperience, pick, stageOf, weekdayOf, weekIndex } from "./scope.ts";
import { amountRange, appliesTo, includeMatches, injuryConflict, itemMinutes, selectDose, stageDoseOf, type ResolvedDose } from "./shared.ts";
import type {
  ExerciseFacts,
  Hist,
  LoadLimitRecord,
  RangeLike,
  ValidationContext,
  ValidatorMode,
  ValidatorRecords,
} from "./types.ts";

export * from "./types.ts";
export { normaliseExperience, pick } from "./scope.ts";
export { doseQueries, includeMatches, injuryConflict, resolveDose, selectDose, stageDoseOf, timingFromRecords } from "./shared.ts";

export type ValidatorResult = ValidatorVerdict & { proposal: PlanProposal };

type Kind = "redflag" | "injury" | "other";
/** A problem found. `fix` changes the proposal and returns the repair text, or null when it cannot. */
type Problem = { recordId: string; text: string; kind: Kind; fix?: () => string | null; swap?: string };

/**
 * TP-005 5.2. Pure: no clock, no storage. Limits come from `records`; nothing here is a plan number.
 * auto, chat, review: repair or block. manual: warn, block only red flags and injury conflicts.
 * routine: caution with a safer swap, block only red flags.
 *
 * One repair can change what another check sees (a smaller session lowers the next session's spike cap, a moved
 * session lands in another week), so repairs run until a pass finds nothing to repair. The result is therefore
 * idempotent: validating a repaired proposal again returns "passed".
 */
export function validate(
  proposal: PlanProposal,
  ctx: ValidationContext,
  records: ValidatorRecords,
  mode: ValidatorMode,
): ValidatorResult {
  const seen = new Set<string>();
  const issues: ValidatorVerdict["issues"] = [];
  const repairs: ValidatorVerdict["repairs"] = [];
  let current = proposal;
  for (;;) {
    const r = once(current, ctx, records, mode);
    for (const n of r.issues) if (!issues.some((x) => x.recordId === n.recordId && x.message === n.message)) issues.push(n);
    repairs.push(...r.repairs);
    const key = JSON.stringify(r.proposal);
    if (r.verdict === "blocked") return { verdict: "blocked", issues, repairs, proposal: r.proposal };
    if (r.repairs.length === 0 || seen.has(key)) return { verdict: repairs.length > 0 ? "repaired" : "passed", issues, repairs, proposal: r.proposal };
    seen.add(key);
    current = r.proposal;
  }
}

function once(
  proposal: PlanProposal,
  ctx: ValidationContext,
  records: ValidatorRecords,
  mode: ValidatorMode,
): ValidatorResult {
  const p: PlanProposal = structuredClone(proposal);
  const issues: ValidatorVerdict["issues"] = [];
  const repairs: ValidatorVerdict["repairs"] = [];
  let blocked = false;

  const exById = new Map(ctx.exercises.map((e) => [e.id, e]));
  const exOf = (i: ProposalItem) => exById.get(i.exerciseId);
  const doseById = new Map(records.doseGuidelines.map((r) => [r.id, r]));
  const knownIds = new Set<string>([
    ...records.doseGuidelines.map((r) => r.id),
    ...records.loadLimits.map((r) => r.id),
    ...records.sessionRules.map((r) => r.id),
    ...records.rehabStages.map((r) => r.id),
    ...(records.otherRecordIds ?? []),
  ]);
  const injured = ctx.injuries.filter((i) => i.status !== "resolved" && i.deletedAt == null);
  const stageOfInjury = (i: (typeof injured)[number]) => records.rehabStages.find((s) => s.id === i.stageId);
  const base = { injured: injured.length > 0, ...(normaliseExperience(ctx.profile.experience) ? { experience: normaliseExperience(ctx.profile.experience)! } : {}) };
  const have = new Set(["bodyweight", ...ctx.profile.equipment]);
  const gaps = new Set<string>();

  const own = () => p.changes.flatMap((c) => (c.after ? [c.after] : []));
  const ownIds = new Set(p.changes.flatMap((c) => (c.before?.sessionId ? [c.before.sessionId] : [])));
  const effective = () => [...ctx.plan.filter((s) => !s.sessionId || !ownIds.has(s.sessionId)), ...own()];
  const dropSession = (s: ProposalSession) => {
    for (const c of p.changes) if (c.after === s) c.after = null;
    p.changes = p.changes.filter((c) => c.before || c.after);
  };
  const removeItem = (s: ProposalSession, i: ProposalItem) => {
    s.items = s.items.filter((x) => x !== i);
  };

  function raise(v: Problem) {
    const message = v.swap ? `${v.text} Safer swap: ${v.swap}.` : v.text;
    issues.push({ recordId: v.recordId, message });
    if (v.kind === "redflag") blocked = true;
    else if (mode === "routine" || (mode === "manual" && v.kind === "other")) return;
    else if (mode === "manual") blocked = true;
    else {
      const done = v.fix?.() ?? null;
      if (done === null) blocked = true;
      else repairs.push({ recordId: v.recordId, message: done });
    }
  }
  const gap = (id: string, text: string) => {
    if (gaps.has(id)) return;
    gaps.add(id);
    issues.push({ recordId: id, message: `Knowledge missing: ${text}` });
  };

  // ---- 8. Integrity (first: later checks need real exercises) ----
  const relevant = (id: string, ex: ExerciseFacts) => {
    const r = doseById.get(id) ?? records.loadLimits.find((l) => l.id === id);
    if (!r) return true;
    return appliesTo(r.scope, ex);
  };
  for (const s of own())
    for (const i of [...s.items]) {
      const ex = exOf(i);
      if (i.sets < 1 || i.amount <= 0 || i.restSec < 0) {
        raise({
          recordId: `item:${i.exerciseId}`,
          text: `${i.exerciseId} has no workable dose (sets ${i.sets}, amount ${i.amount}).`,
          kind: "other",
          fix: () => {
            removeItem(s, i);
            return `Removed ${i.exerciseId}: no workable dose.`;
          },
        });
        continue;
      }
      if (!ex) {
        raise({
          recordId: i.exerciseId,
          text: `Exercise ${i.exerciseId} is not in the catalogue.`,
          kind: "other",
          fix: () => {
            removeItem(s, i);
            return `Removed unknown exercise ${i.exerciseId}.`;
          },
        });
        continue;
      }
      const bad = i.reason.recordIds.filter((id) => !knownIds.has(id) || !relevant(id, ex));
      for (const id of bad)
        raise({
          recordId: id,
          text: `${i.exerciseId} cites ${id}, which ${knownIds.has(id) ? "does not apply to it" : "does not exist"}.`,
          kind: "other",
          fix: () => {
            i.reason.recordIds = i.reason.recordIds.filter((x) => x !== id);
            return `Removed citation ${id} from ${i.exerciseId}.`;
          },
        });
      if (i.reason.recordIds.length === 0 && mode !== "manual" && mode !== "routine")
        issues.push({ recordId: `item:${i.exerciseId}`, message: `${i.exerciseId} has no source record.` });
    }
  for (const id of p.recordIds.filter((x) => !knownIds.has(x)))
    raise({
      recordId: id,
      text: `Proposal cites unknown record ${id}.`,
      kind: "other",
      fix: () => {
        p.recordIds = p.recordIds.filter((x) => x !== id);
        return `Removed unknown record ${id} from the proposal.`;
      },
    });
  const findings = new Set(ctx.findingIds);
  const badFindings = new Set([...p.findingIds, ...own().flatMap((s) => [...s.reason.findingIds, ...s.items.flatMap((i) => i.reason.findingIds)])].filter((f) => !findings.has(f)));
  for (const f of badFindings)
    raise({
      recordId: f,
      text: `Finding ${f} does not exist.`,
      kind: "other",
      fix: () => {
        p.findingIds = p.findingIds.filter((x) => x !== f);
        for (const s of own()) {
          s.reason.findingIds = s.reason.findingIds.filter((x) => x !== f);
          for (const i of s.items) i.reason.findingIds = i.reason.findingIds.filter((x) => x !== f);
        }
        return `Removed unknown finding ${f}.`;
      },
    });

  // ---- 1. Red flags ----
  for (const id of ctx.openRedFlagIds) raise({ recordId: id, text: `Open red flag ${id}: stop self-guided planning.`, kind: "redflag" });
  if (blocked && ctx.openRedFlagIds.length > 0) return { verdict: "blocked", issues, repairs, proposal: p };

  // ---- shared lookups: the dose that governs an exercise (stage dose first, then the record the item cites, then a match) ----
  const matches = includeMatches;
  const stageDose = (ex: ExerciseFacts) => stageDoseOf(ex, injured, stageOfInjury, doseById);
  /** The scope (quality, muscle group) of the dose record an item cites, so the same dose is selected as when it was drafted. */
  const citedScope = (i: ProposalItem) => i.reason.recordIds.map((id) => doseById.get(id)).find(Boolean)?.scope;
  /** The dose that governs an exercise: the stage dose first, then the selection for the quality the item cites (or `quality`). */
  const doseFor = (ex: ExerciseFacts, quality?: string, groupId?: string) =>
    selectDose(ex, records, { base, quality, groupId, preferred: [stageDose(ex)] });
  /** The item's amount range: the dose's amount in the exercise's unit, else the governing record's work in the item's own unit. */
  const amountIn = (g: ResolvedDose, i: ProposalItem) => (exOf(i)?.unit === i.unit ? g.amount : amountRange(g.record.work, i.unit));
  const doseOf = (ex: ExerciseFacts, i: ProposalItem) => {
    const sc = citedScope(i);
    return doseFor(ex, typeof sc?.quality === "string" ? sc.quality : undefined, typeof sc?.muscleGroupId === "string" ? sc.muscleGroupId : undefined);
  };

  // ---- 2. Injury exclusions ----
  const conflict = (ex: ExerciseFacts) => injuryConflict(ex, injured, stageOfInjury);
  const usable = (ex: ExerciseFacts, date: string) =>
    ex.equipment.some((q) => have.has(q)) && (!ex.equipment.every((q) => q === "pool") || ctx.profile.poolWeekdays.includes(weekdayOf(date)));
  /** First exercise on the regression chain (self excluded) that passes `ok`. */
  const swapFor = (ex: ExerciseFacts, ok: (e: ExerciseFacts) => boolean) => {
    const seen = new Set([ex.id]);
    for (let e = exById.get(ex.regressionId ?? ""); e && !seen.has(e.id); e = exById.get(e.regressionId ?? "")) {
      if (ok(e)) return e;
      seen.add(e.id);
    }
  };
  /** Quality of the dose the item cites: narrows the dose lookup for a swap target. */
  const qualityOf = (i: ProposalItem) => {
    const q = citedScope(i)?.quality;
    return typeof q === "string" ? q : undefined;
  };
  /** The swap takes its dose from records (the stage dose or a matching guideline); a target with none is not offered. */
  const replace = (s: ProposalSession, i: ProposalItem, to: ExerciseFacts | undefined) => {
    const d = to && doseFor(to, qualityOf(i));
    if (!to || !d) removeItem(s, i);
    else {
      i.exerciseId = to.id;
      i.unit = to.unit;
      i.sets = d.sets.min;
      i.amount = d.amount.min;
      i.restSec = d.restSec?.min ?? 0;
      i.reason = { ...i.reason, recordIds: [...d.ids, ...i.reason.recordIds.filter((r) => !d.ids.includes(r) && !doseById.has(r))] };
    }
    return s.items.length > 0;
  };
  const swapOrRemove = (s: ProposalSession, i: ProposalItem, ex: ExerciseFacts, ok: (e: ExerciseFacts) => boolean, why: string) => {
    const to = swapFor(ex, (e) => ok(e) && !!doseFor(e, qualityOf(i)));
    return replace(s, i, to) ? (to ? `Swapped ${ex.id} for ${to.id} (${why}).` : `Removed ${ex.id} (${why}).`) : null;
  };
  for (const s of own())
    for (const i of [...s.items]) {
      const ex = exOf(i);
      const rec = ex && conflict(ex);
      if (!ex || !rec) continue;
      const ok = (e: ExerciseFacts) => !conflict(e) && usable(e, s.date);
      raise({
        recordId: rec,
        text: `${ex.id} conflicts with an active injury (${rec}).`,
        kind: "injury",
        swap: swapFor(ex, (e) => ok(e) && !!doseFor(e, qualityOf(i)))?.id,
        fix: () => swapOrRemove(s, i, ex, ok, `injury, ${rec}`),
      });
    }

  // ---- 3. Injury inclusions: protected stage work present at the stage dose (week and outline scope) ----
  if (p.scope === "week" || p.scope === "outline")
    for (const inj of injured) {
      const stage = stageOfInjury(inj);
      for (const inc of stage?.include ?? []) {
        if (!stage || !inc.protected || effective().some((s) => s.items.some((i) => { const e = exOf(i); return e && matches(inc, e); }))) continue;
        raise({
          recordId: stage.id,
          text: `Protected stage work is missing for ${inj.bodyArea} (${stage.id}).`,
          kind: "other",
          fix: () => {
            const fits = (e: ExerciseFacts, s: ProposalSession) =>
              matches(inc, e) && e.sessionTypes.includes(s.type) && !conflict(e) && usable(e, s.date) && !!doseFor(e, inc.quality);
            const target = own().find((s) => ctx.exercises.some((e) => fits(e, s)));
            const ex = target && ctx.exercises.filter((e) => fits(e, target)).sort((a, b) => a.id.localeCompare(b.id))[0];
            const d = ex && doseFor(ex, inc.quality);
            if (!target || !ex || !d) return null;
            target.items.push({
              exerciseId: ex.id,
              sets: d.sets.min,
              amount: d.amount.min,
              unit: ex.unit,
              restSec: d.restSec?.min ?? 0,
              notes: null,
              reason: { text: "Protected work for the current rehab stage.", recordIds: [stage.id, ...d.ids], findingIds: [] },
            });
            return `Added protected stage work ${ex.id} to ${target.date} (${stage.id}).`;
          },
        });
      }
    }

  // ---- 3b. Next-morning answers (AC-22): worse holds progress, flare also cuts load and keeps protected work only ----
  for (const m of (ctx.morning ?? []).filter((x) => x.holdProgress)) {
    const inj = injured.find((i) => i.id === m.injuryId);
    if (!inj) continue;
    const stage = stageOfInjury(inj);
    const protectedWork = (e: ExerciseFacts) => !!stage?.include.some((inc) => inc.protected && matches(inc, e));
    const rid = stage?.id ?? `morning:${m.injuryId}`;
    /** The most of this exercise the current plan already asks for, per set count and amount. */
    const before = (id: string) => {
      const items = ctx.plan.flatMap((s) => s.items.filter((x) => x.exerciseId === id));
      return items.length ? { sets: Math.max(...items.map((x) => x.sets)), amount: Math.max(...items.map((x) => x.amount)) } : undefined;
    };
    for (const s of own())
      for (const i of [...s.items]) {
        const ex = exOf(i);
        if (!ex || !ex.loads.includes(inj.bodyArea)) continue;
        if (m.protectedOnly && !protectedWork(ex)) {
          raise({
            recordId: rid,
            text: `${ex.id} loads ${inj.bodyArea} after a flare; only protected stage work stays.`,
            kind: "injury",
            fix: () => {
              removeItem(s, i);
              if (s.items.length === 0) dropSession(s);
              return `Removed ${ex.id}: ${inj.bodyArea} flare, protected work only.`;
            },
          });
          continue;
        }
        const prev = before(i.exerciseId);
        const planned = prev ?? { sets: doseOf(ex, i)?.sets.max ?? i.sets, amount: i.amount };
        // flare: back to the last tolerated level, the record's step below what the plan last asked for
        const cap = m.stepBackSets > 0 ? { sets: Math.max(1, planned.sets - m.stepBackSets), amount: prev?.amount ?? i.amount } : prev;
        if (cap && (i.sets > cap.sets || i.amount > cap.amount + FLOAT_EPSILON))
          raise({
            recordId: rid,
            text: `${ex.id} loads ${inj.bodyArea} and the next-morning answer was ${m.outcome}; no more than ${cap.sets} sets of ${cap.amount}.`,
            kind: "injury",
            fix: () => {
              i.sets = Math.min(i.sets, cap.sets);
              i.amount = Math.min(i.amount, cap.amount);
              return `Held ${ex.id} at ${i.sets} sets of ${i.amount} (${inj.bodyArea}, ${m.outcome}).`;
            },
          });
      }
  }

  // ---- 7a. Fit: available days ----
  const free = (date: string, extra: (d: string) => boolean = () => true) => {
    const taken = new Set(effective().map((s) => s.date));
    return ctx.profile.availableWeekdays.includes(weekdayOf(date)) && !taken.has(date) && extra(date);
  };
  /** Nearest date (earlier or later, up to a week away) where `ok` holds. */
  const nearest = (date: string, ok: (d: string) => boolean) => {
    const n = dayNum(date);
    for (let k = 1; k < DAYS_PER_WEEK; k++) for (const d of [dateOf(n + k), dateOf(n - k)]) if (ok(d)) return d;
  };
  const relocate = (s: ProposalSession, ok: (d: string) => boolean, why: string) => {
    const to = nearest(s.date, ok);
    if (!to) return null;
    const from = s.date;
    s.date = to;
    return `Moved ${s.title} from ${from} to ${to} (${why}).`;
  };
  for (const s of own())
    if (!ctx.profile.availableWeekdays.includes(weekdayOf(s.date)))
      raise({
        recordId: "profile:days",
        text: `${s.title} is on ${s.date}, which is not an available day.`,
        kind: "other",
        fix: () => relocate(s, (d) => free(d), "available days"),
      });

  const isHard = (s: ProposalSession) => s.items.some((i) => exOf(i)?.countsTowardLoad);
  // ---- 6. Session rules: sessions a day and rest between hard sessions (before loads: moving changes weeks) ----
  const general = pick(records.sessionRules, base);
  if (own().length && !general) gap("gap:session-rule", "no session rule");
  const byDate = (date: string) => effective().filter((s) => s.date === date);
  if (general)
    for (const date of [...new Set(own().map((s) => s.date))].sort()) {
      for (const [label, count, max] of [
        ["sessions", () => byDate(date).length, general.maxSessionsPerDay],
        ["hard sessions", () => byDate(date).filter(isHard).length, general.maxHardSessionsPerDay],
      ] as const) {
        if (count() <= max) continue;
        raise({
          recordId: general.id,
          text: `${count()} ${label} on ${date}; the limit is ${max} (${general.id}).`,
          kind: "other",
          fix: () => {
            for (const s of own().filter((x) => x.date === date).reverse()) {
              if (count() <= max) break;
              if (label === "sessions" || isHard(s)) {
                const room = (d: string) =>
                  ctx.profile.availableWeekdays.includes(weekdayOf(d)) &&
                  byDate(d).length < general.maxSessionsPerDay &&
                  (!isHard(s) || byDate(d).filter(isHard).length < general.maxHardSessionsPerDay);
                const done = relocate(s, room, general.id);
                if (!done) return null;
              }
            }
            return `Moved sessions off ${date} (${label}, ${general.id}).`;
          },
        });
      }
    }
  if (general) {
    const gapOk = (s: ProposalSession, d: string) =>
      effective().filter((x) => x !== s && isHard(x)).every((x) => Math.abs(dayNum(d) - dayNum(x.date)) * HOURS_PER_DAY >= hoursOf(general.restBetweenHardSessions) || x.date === d);
    const tooClose = (s: ProposalSession) =>
      isHard(s) && effective().some((x) => x !== s && isHard(x) && x.date !== s.date && Math.abs(dayNum(s.date) - dayNum(x.date)) * HOURS_PER_DAY < hoursOf(general.restBetweenHardSessions));
    for (const s of own().filter((x) => x.items.length))
      if (tooClose(s))
        raise({
          recordId: general.id,
          text: `${s.title} on ${s.date} is too soon after another hard session (${general.id}).`,
          kind: "other",
          fix: () => relocate(s, (d) => free(d, (x) => gapOk(s, x)), general.id),
        });
  }
  // ---- 5. Dose ranges ----
  // After a flare the pain model's reduced load wins over the dose's lower bound on sets (3b).
  const reducedByFlare = (ex: ExerciseFacts) =>
    (ctx.morning ?? []).some((m) => m.holdProgress && m.stepBackSets > 0 && injured.some((i) => i.id === m.injuryId && ex.loads.includes(i.bodyArea)));
  const clamp = (v: number, r: RangeLike) => Math.min(r.max, Math.max(r.min, v));
  for (const s of own())
    for (const i of s.items) {
      const ex = exOf(i);
      const g = ex && doseOf(ex, i);
      if (!ex || !g) continue;
      const fields: [string, number, RangeLike | undefined, (n: number) => void][] = [
        ["sets", i.sets, reducedByFlare(ex) ? { ...g.sets, min: Math.min(g.sets.min, 1) } : g.sets, (n) => (i.sets = n)],
        [i.unit, i.amount, amountIn(g, i), (n) => (i.amount = n)],
        ["rest seconds", i.restSec, g.restSec, (n) => (i.restSec = n)],
      ];
      for (const [name, value, range, set] of fields) {
        if (!range || (value >= range.min && value <= range.max)) continue;
        const to = clamp(value, range);
        raise({
          recordId: g.ids[0]!,
          text: `${ex.id} ${name} ${value} is outside ${range.min} to ${range.max} (${g.ids.join(", ")}).`,
          kind: "other",
          fix: () => {
            set(to);
            return `Set ${ex.id} ${name} to ${to} (${g.ids.join(", ")}).`;
          },
        });
      }
    }

  // ---- 4. Load limits ----
  const runOf = (i: ProposalItem, ex: ExerciseFacts) =>
    !(ex.loadType === "cardio" && ex.sessionTypes.includes("run"))
      ? 0
      : i.unit === "meters"
        ? i.sets * i.amount
        : i.unit === "minutes"
          ? (i.sets * i.amount * METERS_PER_KM) / ctx.timing.minutesPerKm
          : 0;
  const contactsOf = (i: ProposalItem, ex: ExerciseFacts) => (ex.footContactsPerRep ?? 0) * i.sets * i.amount;
  const limitFor = (metric: LoadLimitRecord["metric"], extra: Record<string, string> = {}) =>
    pick(records.loadLimits.filter((l) => l.metric === metric), { ...base, ...extra });
  type Entry = { s: ProposalSession; i: ProposalItem };
  type Value = (i: ProposalItem) => number;
  const weekOf = (date: string) => weekIndex(date, ctx.weekAnchor);
  /** Weekly ceiling x deload for the week of `date`, in base units. */
  const weeklyCap = (l: LoadLimitRecord, date: string) => {
    if (!l.weeklyMax) return Infinity;
    const d = l.deload;
    const deload = d && (weekOf(date) % d.blockWeeks) + 1 === d.week ? d.factor : 1;
    return baseRange(l.weeklyMax).max * deload;
  };
  const sessionCap = (l: LoadLimitRecord, metric: SpikeMetric, hist: Hist, date: string) => {
    if (!l.spike) return Infinity;
    const starter = l.starter ? baseRange(l.starter).min : 0;
    return spikeGuard({ metric, planned: Infinity, history: hist, now: Date.parse(date), starter, ...l.spike }).value;
  };
  const sum = (es: Entry[], value: Value) => es.reduce((n, e) => n + value(e.i), 0);
  const floor = (i: ProposalItem) => {
    const ex = exOf(i);
    const g = ex && doseOf(ex, i);
    return { sets: g?.sets.min ?? 1, amount: (g && amountIn(g, i)?.min) ?? 1 };
  };
  const protectedItem = (i: ProposalItem) => {
    const ex = exOf(i);
    return !!ex && !!stageDose(ex);
  };
  /** What the entries' protected stage work comes to at its dose minimum. A load cap never cuts protected work, so it never binds below this (C26). */
  const protectedFloor = (es: Entry[], value: Value) => es.filter((e) => protectedItem(e.i)).reduce((n, e) => n + value({ ...e.i, ...floor(e.i) }), 0);
  /**
   * Shrink the entries so their total is at most `allowed`: trim whole sets, or scale the amount. Never goes below the
   * item's dose minimum (it would only be raised again); an item that cannot fit at its minimum is removed.
   * Protected stage work is never removed: false means the cap cannot be met.
   */
  const shrink = (entries: Entry[], value: Value, allowed: number, bySets: boolean) => {
    const limit = Math.max(0, allowed, protectedFloor(entries, value)) + FLOAT_EPSILON;
    for (;;) {
      const top = entries.filter((e) => e.i.sets > floor(e.i).sets).sort((a, b) => b.i.sets - a.i.sets)[0];
      if (!top || sum(entries, value) <= limit) break;
      top.i.sets--;
    }
    if (!bySets && sum(entries, value) > limit) {
      const f = Math.max(0, allowed) / sum(entries, value);
      for (const e of entries) e.i.amount = Math.floor(e.i.amount * f + FLOAT_EPSILON);
    }
    const below = (e: Entry) => e.i.sets < floor(e.i).sets || e.i.amount < floor(e.i).amount;
    for (const e of entries.filter(below)) {
      if (protectedItem(e.i)) return false;
      removeItem(e.s, e.i);
      e.i.sets = 0;
    }
    for (const e of [...entries].reverse()) {
      if (sum(entries, value) <= limit) break;
      if (protectedItem(e.i)) continue;
      removeItem(e.s, e.i);
      e.i.sets = 0;
    }
    return sum(entries, value) <= limit;
  };
  const capCheck = (
    l: LoadLimitRecord | undefined,
    label: string,
    metric: SpikeMetric,
    value: Value,
    hist: Hist,
    bySets = false,
  ) => {
    const entries = own().flatMap((s) => s.items.filter((i) => value(i) > 0).map((i) => ({ s, i })));
    if (!entries.length) return;
    if (!l) return gap(`gap:load-limit:${label}`, `no load limit for ${label}`);
    // per session, in date order; each capped session counts as history for the next
    const run = [...hist];
    for (const date of [...new Set(entries.map((e) => e.s.date))].sort()) {
      const here = entries.filter((e) => e.s.date === date);
      const total = sum(here, value);
      const cap = Math.max(sessionCap(l, metric, run, date), protectedFloor(here, value));
      if (total > cap)
        raise({
          recordId: l.id,
          text: `${label} ${total} on ${date} is above the cap ${cap} (${l.id}).`,
          kind: "other",
          fix: () => {
            return shrink(here, value, cap, bySets) ? `Reduced ${label} on ${date} to at most ${cap} (${l.id}).` : null;
          },
        });
      run.push({ at: Date.parse(date), value: Math.min(total, cap) });
    }
    for (const w of new Set(entries.map((e) => weekOf(e.s.date)))) {
      const mine = entries.filter((e) => weekOf(e.s.date) === w);
      const cap = weeklyCap(l, mine[0]!.s.date);
      const fixed = effective().filter((s) => weekOf(s.date) === w && !own().includes(s)).flatMap((s) => s.items.map((i) => ({ s, i })));
      const allowed = Math.max(cap - sum(fixed, value), protectedFloor(mine, value));
      if (sum(mine, value) > allowed)
        raise({
          recordId: l.id,
          text: `${label} ${sum(mine, value)} in week ${w + 1} is above the weekly cap ${cap} (${l.id}).`,
          kind: "other",
          fix: () => {
            return shrink(mine, value, allowed, bySets) ? `Reduced ${label} in week ${w + 1} to at most ${cap} (${l.id}).` : null;
          },
        });
    }
  };
  const withEx = (f: (i: ProposalItem, ex: ExerciseFacts) => number): Value => (i) => {
    const ex = exOf(i);
    return ex ? f(i, ex) : 0;
  };
  capCheck(limitFor("run-distance", { modality: "run" }), "run distance", "run_distance_m", withEx(runOf), ctx.history.runs);
  capCheck(limitFor("foot-contacts", { modality: "plyometric" }), "foot contacts", "foot_contacts", withEx(contactsOf), ctx.history.contacts);
  const groups = new Set(own().flatMap((s) => s.items.flatMap((i) => (exOf(i)?.countsTowardLoad ? exOf(i)!.muscleGroupIds : []))));
  for (const g of [...groups].sort())
    capCheck(
      limitFor("hard-sets", { modality: "strength", muscleGroupId: g }),
      `hard sets for ${g}`,
      "hard_sets",
      withEx((i, ex) => (ex.countsTowardLoad && ex.muscleGroupIds.includes(g) ? i.sets : 0)),
      ctx.history.hardSets[g] ?? [],
      true,
    );

  const hardLimit = limitFor("hard-sessions");
  const restLimit = limitFor("rest-days");
  for (const w of new Set(own().map((s) => weekOf(s.date)))) {
    const inWeek = (s: ProposalSession) => weekOf(s.date) === w;
    if (hardLimit?.weeklyMax) {
      const cap = weeklyCap(hardLimit, own().find(inWeek)!.date);
      const over = () => effective().filter((s) => inWeek(s) && isHard(s)).length - cap;
      if (over() > 0)
        raise({
          recordId: hardLimit.id,
          text: `${over() + cap} hard sessions in week ${w + 1}; the limit is ${cap} (${hardLimit.id}).`,
          kind: "other",
          fix: () => {
            for (const s of own().filter((x) => inWeek(x) && isHard(x)).sort((a, b) => b.date.localeCompare(a.date))) if (over() > 0) dropSession(s);
            return `Dropped the latest hard sessions in week ${w + 1} to keep ${cap} (${hardLimit.id}).`;
          },
        });
    }
    if (restLimit?.weeklyMin) {
      // the fewest rest days a week must keep
      const need = restLimit.weeklyMin.min;
      const rest = () => DAYS_PER_WEEK - new Set(effective().filter(inWeek).map((s) => s.date)).size;
      if (rest() < need)
        raise({
          recordId: restLimit.id,
          text: `${rest()} rest days in week ${w + 1}; at least ${need} are needed (${restLimit.id}).`,
          kind: "other",
          fix: () => {
            for (const s of own().filter(inWeek).sort((a, b) => b.date.localeCompare(a.date))) if (rest() < need) dropSession(s);
            return `Dropped the latest sessions in week ${w + 1} to keep ${need} rest days (${restLimit.id}).`;
          },
        });
    }
  }

  // ---- 6. Session rules, continued: order and warm-up ----
  for (const s of own()) {
    const rule = pick(records.sessionRules, { ...base, sessionType: s.type }) ?? general;
    if (!rule) continue;
    const warmIds = rule.warmup?.exerciseIds ?? [];
    // the warm-up always comes first, whatever the stage order says about mobility work
    const idx = (i: ProposalItem) => {
      if (warmIds.includes(i.exerciseId)) return -1;
      const ex = exOf(i);
      const st = ex && (stageDose(ex) ? "rehab" : stageOf(ex));
      const n = rule.order.indexOf(st ?? "");
      return n < 0 ? rule.order.length : n;
    };
    const sorted = [...s.items].sort((a, b) => idx(a) - idx(b));
    if (rule.order.length && sorted.some((x, n) => x !== s.items[n]))
      raise({
        recordId: rule.id,
        text: `${s.title} is out of order (${rule.id}).`,
        kind: "other",
        fix: () => {
          s.items = sorted;
          return `Reordered ${s.title} (${rule.id}).`;
        },
      });
    const warm = warmIds;
    if (warm.length && !s.items.some((i) => warm.includes(i.exerciseId)))
      raise({
        recordId: rule.id,
        text: `${s.title} has no warm-up (${rule.id}).`,
        kind: "other",
        fix: () => {
          const ex = warm.map((id) => exById.get(id)).find((e) => e && !conflict(e) && usable(e, s.date));
          const d = ex && selectDose(ex, records, { base, quality: "mobility", scope: { sessionType: "warmup", modality: "mobility" } });
          if (!ex || !d) return null;
          s.items.unshift({
            exerciseId: ex.id,
            sets: d.sets.min,
            amount: d.amount.min,
            unit: ex.unit,
            restSec: 0,
            notes: null,
            reason: { text: "Warm-up.", recordIds: [rule.id], findingIds: [] },
          });
          return `Added warm-up ${ex.id} to ${s.title} (${rule.id}).`;
        },
      });
  }

  // ---- 6. Session rules, continued: most exercises in a session (the warm-up and protected stage work stay) ----
  for (const s of own()) {
    const rule = pick(records.sessionRules, { ...base, sessionType: s.type }) ?? general;
    const max = rule?.maxExercisesPerSession;
    if (!rule || max === undefined) continue;
    const warmIds = rule.warmup?.exerciseIds ?? [];
    const counted = () => s.items.filter((i) => !warmIds.includes(i.exerciseId));
    const removable = () => counted().filter((i) => { const e = exOf(i); return !(e && stageDose(e)); });
    if (counted().length <= max || removable().length === 0) continue;
    raise({
      recordId: rule.id,
      text: `${s.title} has ${counted().length} exercises; the limit is ${max} (${rule.id}).`,
      kind: "other",
      fix: () => {
        for (const i of [...removable()].reverse()) if (counted().length > max) removeItem(s, i);
        return `Removed the last exercises from ${s.title} to keep ${max} (${rule.id}).`;
      },
    });
  }

  // ---- 7b. Fit: equipment, pool days, session length ----
  for (const s of own())
    for (const i of [...s.items]) {
      const ex = exOf(i);
      if (!ex || usable(ex, s.date)) continue;
      const ok = (e: ExerciseFacts) => !conflict(e) && usable(e, s.date);
      raise({
        recordId: "profile:equipment",
        text: `${ex.id} needs equipment or a pool day the profile does not have on ${s.date}.`,
        kind: "other",
        swap: swapFor(ex, ok)?.id,
        fix: () => swapOrRemove(s, i, ex, ok, "equipment or pool"),
      });
    }
  const length = (s: ProposalSession) => s.items.reduce((n, i) => n + itemMinutes(i, ctx.timing), 0);
  for (const s of own()) {
    const max = ctx.profile.sessionMinutes;
    if (length(s) <= max) continue;
    raise({
      recordId: "profile:session-minutes",
      text: `${s.title} runs about ${Math.round(length(s))} minutes; the limit is ${max}.`,
      kind: "other",
      fix: () => {
        const warm = (pick(records.sessionRules, { ...base, sessionType: s.type }) ?? general)?.warmup?.exerciseIds ?? [];
        const keep = (i: ProposalItem) => {
          const e = exOf(i);
          return warm.includes(i.exerciseId) || (!!e && !!stageDose(e));
        };
        for (const i of [...s.items].reverse()) {
          if (length(s) <= max) break;
          if (!keep(i)) removeItem(s, i);
        }
        return length(s) <= max ? `Trimmed ${s.title} to fit ${max} minutes.` : null;
      },
    });
  }

  // sessions emptied by repairs go
  for (const s of own())
    if (s.items.length === 0 && !blocked) {
      dropSession(s);
      repairs.push({ recordId: "session", message: `Dropped ${s.title}: nothing left after repairs.` });
    }

  const verdict = blocked ? "blocked" : repairs.length > 0 ? "repaired" : "passed";
  return { verdict, issues, repairs, proposal: p };
}
