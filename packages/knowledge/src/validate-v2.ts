// Schema and cross-reference checks for the v2 record types (K20). Called from validate().
import { BODY_AREAS, IMPACT_LEVELS, LOAD_TYPES, MOVEMENT_PATTERNS, PAIN_KINDS } from "@openphysio/core";
import type { Ctx } from "./publish.ts";
import {
  AGE_BANDS,
  ASSESSMENT_KIT,
  BALANCE_UNITS,
  CAMERA_PLANES,
  CAMERA_VIEWS,
  EXPERIENCE_LEVELS,
  FINDING_CONDITIONS,
  FLAG_DIRECTIONS,
  GRADES,
  INJURY_TYPES,
  IRRITABILITY,
  LANDMARKS,
  LOAD_METRICS,
  LOG_METRICS,
  METRIC_UNITS,
  MEASURE_KINDS,
  MEASURE_UNITS,
  MODALITIES,
  PAIN_ADVICE,
  PARK_CONDITIONS,
  PHASES,
  PHONE_ORIENTATIONS,
  QUALITIES,
  READINESS_ACTIONS,
  READINESS_DIRECTIONS,
  READINESS_METRICS,
  REP_SIDES,
  REFERENCE_DIRECTIONS,
  REFERENCE_SEXES,
  SCREENING_KINDS,
  SEE_PHYSIO_PATTERNS,
  PHASE_FOCUSES,
  SESSION_ORDER_STAGES,
  SESSION_RULE_KINDS,
  SIDE_HANDLING,
  SIGN_DIRECTIONS,
  STARTER_PLACES,
  SUGGESTION_AXES,
  TALK_LEVELS,
  TEST_CATEGORIES,
  TEST_STAGES,
  TIME_UNITS,
  UNITS,
} from "./types.ts";
import type { Amount, FieldGrade, KnowledgeData, Need, Range, Scope, Unit } from "./types.ts";

/** Dose words in prose: doses are structured fields, never text (D-23, from the #62 library check). */
export const DOSE_WORDS = /\b\d+\s*(x|sets?|reps?|seconds?|secs?|s|minutes?|mins?)\b/i;

const has = (set: readonly unknown[], v: unknown) => set.includes(v);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function validateV2(d: KnowledgeData, ctx: Ctx): string[] {
  const errs: string[] = [];
  const bad = (cond: boolean, msg: string) => cond || errs.push(msg);

  const dup = (name: string, list: { id: string }[]) =>
    bad(new Set(list.map((r) => r.id)).size === list.length, `${name}: duplicate ids`);
  const set = (list: { id: string }[]) => new Set(list.map((r) => r.id));
  const src = set(d.sources);
  const groups = set(d.muscleGroups);
  const stages = set(d.rehabStages);
  const tests = set(d.assessmentTests);
  const doses = set(d.doseGuidelines);
  const rules = set(d.progressionRules);
  const goals = new Set([...ctx.goalIds, ...d.goals.map((g) => g.id)]);
  const methods = new Map(d.measurementMethods.map((m) => [m.id, m]));
  const testById = new Map(d.assessmentTests.map((t) => [t.id, t]));
  const areaOk = (v: unknown) => has(BODY_AREAS, v);

  const range = (id: string, label: string, r: Range | undefined, lo: number, hi: number) => {
    if (!r || !num(r.min) || !num(r.max)) return bad(false, `${id}: ${label} must be { min, max } numbers`);
    bad(r.min <= r.max, `${id}: ${label} is not ordered (min ${r.min} > max ${r.max})`);
    bad(r.min >= lo && r.max <= hi, `${id}: ${label} must be within ${lo} to ${hi}`);
  };
  const amount = (id: string, label: string, a: Amount | undefined, units: readonly Unit[] = UNITS) => {
    if (!a) return bad(false, `${id}: ${label} is missing`);
    bad(has(units, a.unit), `${id}: ${label} unit ${a.unit} is not valid here (${units.join(", ")})`);
    range(id, label, a, 0, Infinity);
  };
  const within = (id: string, label: string, v: unknown, lo: number, hi: number) =>
    bad(num(v) && v >= lo && v <= hi, `${id}: ${label} must be a number from ${lo} to ${hi}`);
  const nonEmpty = (id: string, label: string, s: unknown) =>
    bad(typeof s === "string" && s.trim() !== "", `${id}: ${label} is empty`);
  const prose = (id: string, label: string, s: string | undefined) =>
    bad(!s || !DOSE_WORDS.test(s), `${id}: ${label} has a dose in words, use a structured field`);
  const all = (id: string, label: string, vals: unknown[], set: readonly unknown[]) =>
    bad(vals.every((v) => has(set, v)), `${id}: ${label} has an unknown value`);

  const need = (id: string, n: Need) => {
    bad(has(QUALITIES, n.quality), `${id}: unknown quality ${n.quality}`);
    within(id, "need weight", n.weight, 0.000001, 1);
    if (n.muscleGroupId) bad(groups.has(n.muscleGroupId), `${id}: muscle group ${n.muscleGroupId} unknown`);
    if (n.bodyArea) bad(areaOk(n.bodyArea), `${id}: need body area ${n.bodyArea} unknown`);
  };

  const at = (r: unknown, path: string) => path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), r);
  const cited = (id: string, r: { sourceIds: string[]; grade: string; fieldGrades?: FieldGrade[] }) => {
    bad(Array.isArray(r.sourceIds) && r.sourceIds.length > 0, `${id}: needs at least one source`);
    for (const s of r.sourceIds ?? []) bad(src.has(s), `${id}: source ${s} unknown`);
    bad(has(GRADES, r.grade), `${id}: grade must be A, B or C`);
    for (const f of r.fieldGrades ?? []) {
      bad(at(r, f.path) !== undefined, `${id}: fieldGrades path ${f.path} is not in the record`);
      bad(has(GRADES, f.grade), `${id}: fieldGrades ${f.path} grade must be A, B or C`);
      bad(f.sourceIds.length > 0 && f.sourceIds.every((s) => r.sourceIds.includes(s)), `${id}: fieldGrades ${f.path} needs sources that are also the record's`);
    }
  };

  const checkScope = (id: string, s: Scope | undefined) => {
    if (!s || typeof s !== "object") return bad(false, `${id}: scope is missing`);
    const known: Record<keyof Scope, (v: unknown) => boolean> = {
      goalId: (v) => goals.has(v as string),
      quality: (v) => has(QUALITIES, v),
      muscleGroupId: (v) => groups.has(v as string),
      modality: (v) => has(MODALITIES, v),
      bodyArea: areaOk,
      injuryType: (v) => has(INJURY_TYPES, v),
      stageId: (v) => stages.has(v as string),
      sessionType: (v) => ctx.sessionTypes.has(v as string),
      testId: (v) => tests.has(v as string),
      ageBand: (v) => has(AGE_BANDS, v),
      experience: (v) => has(EXPERIENCE_LEVELS, v),
      sex: (v) => has(REFERENCE_SEXES, v),
      injured: (v) => typeof v === "boolean",
    };
    for (const [k, v] of Object.entries(s)) {
      if (v === undefined) continue;
      const ok = known[k as keyof Scope];
      bad(!!ok, `${id}: unknown scope key ${k}`);
      if (ok) bad(ok(v), `${id}: scope ${k} ${JSON.stringify(v)} is unknown`);
    }
  };

  const lists = {
    goals: d.goals,
    doseGuidelines: d.doseGuidelines,
    progressionRules: d.progressionRules,
    sessionRules: d.sessionRules,
    loadLimits: d.loadLimits,
    nutritionRules: d.nutritionRules,
    rehabStages: d.rehabStages,
    painModels: d.painModels,
    screeningItems: d.screeningItems,
    assessmentTests: d.assessmentTests,
    measurementMethods: d.measurementMethods,
    referenceValues: d.referenceValues,
    findingRules: d.findingRules,
    retestRules: d.retestRules,
    repDetections: d.repDetections,
    suggestionRules: d.suggestionRules,
  };
  for (const [name, list] of Object.entries(lists)) {
    dup(name, list);
    for (const r of list) cited(r.id, r);
  }
  dup("notes", d.notes);
  for (const n of d.notes) {
    nonEmpty(n.id, "topic", n.topic);
    nonEmpty(n.id, "body", n.body);
    // 8 of the moved notes cite no source yet (general guidance); they may stay empty until reviewed, but ids must resolve.
    for (const s of n.sourceIds) bad(src.has(s), `${n.id}: source ${s} unknown`);
    bad(has(GRADES, n.grade), `${n.id}: grade must be A, B or C`);
  }
  for (const r of [...d.doseGuidelines, ...d.progressionRules, ...d.sessionRules, ...d.loadLimits, ...d.nutritionRules, ...d.rehabStages, ...d.painModels, ...d.referenceValues, ...d.findingRules, ...d.retestRules, ...d.suggestionRules])
    checkScope(r.id, r.scope);

  for (const g of d.goals) {
    nonEmpty(g.id, "label", g.label);
    nonEmpty(g.id, "description", g.description);
    prose(g.id, "description", g.description);
    bad(g.needs.length > 0, `${g.id}: needs at least one need`);
    for (const n of g.needs) need(g.id, n);
    for (const p of g.progressMeasures)
      bad(p.kind === "test" ? tests.has(p.testId) : has(LOG_METRICS, p.metric), `${g.id}: progress measure ${JSON.stringify(p)} unknown`);
    bad(g.modalities.length > 0, `${g.id}: needs at least one modality`);
    all(g.id, "modalities", g.modalities, MODALITIES);
    if (g.nutrition?.energyBalance) range(g.id, "energy balance (percent)", g.nutrition.energyBalance, -50, 50);
    if (g.nutrition?.proteinGramsPerKg) range(g.id, "protein (g per kg)", g.nutrition.proteinGramsPerKg, 0, 5);
    if (g.nutrition?.weightChangePercentPerWeek) range(g.id, "weight change (percent per week)", g.nutrition.weightChangePercentPerWeek, -5, 5);
  }

  const intensity = (id: string, i: KnowledgeData["doseGuidelines"][number]["intensity"]) => {
    if (i.kind === "rpe") range(id, "intensity (RPE)", i.range, 0, 10);
    else if (i.kind === "percent-1rm") range(id, "intensity (percent of 1RM)", i.range, 0, 100);
    else if (i.kind === "talk-test") bad(has(TALK_LEVELS, i.level), `${id}: unknown talk-test level`);
    else bad(false, `${id}: unknown intensity kind`);
  };
  for (const r of d.doseGuidelines) {
    range(r.id, "sets", r.sets, 1, 50);
    const w = r.work ?? {};
    bad(!!(w.reps || w.time || w.contacts || w.distance), `${r.id}: work needs reps, time, contacts or distance`);
    if (w.reps) range(r.id, "reps", w.reps, 1, 1000);
    if (w.contacts) range(r.id, "contacts", w.contacts, 1, 1000);
    if (w.time) amount(r.id, "work time", w.time, TIME_UNITS);
    if (w.distance) amount(r.id, "work distance", w.distance, ["meters", "kilometers"]);
    intensity(r.id, r.intensity);
    range(r.id, "sessions per week", r.sessionsPerWeek, 0, 14);
    if (r.restBetweenSets) amount(r.id, "rest between sets", r.restBetweenSets, TIME_UNITS);
    for (const [k, v] of Object.entries(r.tempo ?? {})) within(r.id, `tempo ${k}`, v, 0, 60);
    if (r.progressionRuleId) bad(rules.has(r.progressionRuleId), `${r.id}: progression rule ${r.progressionRuleId} unknown`);
  }

  for (const r of d.progressionRules) {
    within(r.id, "progress.rpeMax", r.progress.rpeMax, 0, 10);
    within(r.id, "progress.completionMin", r.progress.completionMin, 0, 1);
    bad(Number.isInteger(r.progress.minSessions) && r.progress.minSessions >= 1, `${r.id}: minSessions must be a whole number of at least 1`);
    within(r.id, "regress.rpeMin", r.regress.rpeMin, 0, 10);
    for (const [k, v] of Object.entries({ ...r.readinessWindow, "progress.minSets": r.progress.minSets, "weeklyReview.offerDaysLeft": r.weeklyReview.offerDaysLeft }))
      bad(Number.isInteger(v) && v >= 1, `${r.id}: ${k} must be a whole number of at least 1`);
    bad(r.progress.rpeMax < r.regress.rpeMin, `${r.id}: progress RPE band must sit below the regress band`);
    bad(Object.values(r.steps).some((v) => v !== undefined), `${r.id}: needs at least one step size`);
    for (const [k, v] of Object.entries(r.steps)) bad(num(v) && v > 0, `${r.id}: step ${k} must be above 0`);
    for (const x of r.readiness) {
      bad(has(READINESS_METRICS, x.metric), `${r.id}: unknown readiness metric`);
      bad(has(READINESS_DIRECTIONS, x.direction), `${r.id}: readiness direction unknown`);
      bad(num(x.threshold) && has(READINESS_ACTIONS, x.action), `${r.id}: readiness needs a number threshold and an action`);
      if (x.thresholdSd !== undefined) {
        bad(x.metric === "resting-hr-above-baseline-bpm", `${r.id}: thresholdSd only applies to resting heart rate`);
        within(r.id, "readiness thresholdSd", x.thresholdSd, 0.000001, 5);
      }
    }
  }

  for (const r of d.sessionRules) {
    bad(has(SESSION_RULE_KINDS, r.kind), `${r.id}: unknown session rule kind ${r.kind}`);
    if (r.kind === "session") {
      bad(r.order.length > 0 && new Set(r.order).size === r.order.length, `${r.id}: order must be non-empty without repeats`);
      all(r.id, "order", r.order, SESSION_ORDER_STAGES);
      amount(r.id, "rest between hard sessions", r.restBetweenHardSessions, TIME_UNITS);
      bad(Number.isInteger(r.maxSessionsPerDay) && r.maxSessionsPerDay >= 1, `${r.id}: maxSessionsPerDay must be a whole number of at least 1`);
      bad(Number.isInteger(r.maxHardSessionsPerDay) && r.maxHardSessionsPerDay >= 0 && r.maxHardSessionsPerDay <= r.maxSessionsPerDay, `${r.id}: maxHardSessionsPerDay must be from 0 to maxSessionsPerDay`);
      bad(Number.isInteger(r.maxExercisesPerSession) && r.maxExercisesPerSession >= 1, `${r.id}: maxExercisesPerSession must be a whole number of at least 1`);
      bad(typeof r.secondsPerRep === "number" && r.secondsPerRep > 0 && r.secondsPerRep <= 30, `${r.id}: secondsPerRep must be above 0 and at most 30`);
      for (const pair of r.keepApart ?? []) {
        all(r.id, "keepApart", pair, SESSION_ORDER_STAGES);
        bad(pair.length === 2 && pair[0] !== pair[1], `${r.id}: keepApart pairs name two different stages`);
      }
      if (r.warmup) {
        range(r.id, "warm-up minutes", r.warmup.minutes, 0, 120);
        for (const e of r.warmup.exerciseIds) bad(ctx.exerciseIds.has(e), `${r.id}: exercise ${e} not in catalogue`);
      }
    } else if (r.kind === "priority") {
      bad(r.rankWeights.length > 0, `${r.id}: needs at least one rank weight`);
      for (const w of [...r.rankWeights, r.beyondWeight]) within(r.id, "rank weight", w, 0, 1);
      const ws = [...r.rankWeights, r.beyondWeight];
      bad(ws.every((w, i) => i === 0 || w <= ws[i - 1]!), `${r.id}: rank weights must not rise with rank`);
      if (r.maintenanceSessionsPerWeek !== undefined)
        bad(Number.isInteger(r.maintenanceSessionsPerWeek) && r.maintenanceSessionsPerWeek >= 0 && r.maintenanceSessionsPerWeek <= 7, `${r.id}: maintenanceSessionsPerWeek must be a whole number from 0 to 7`);
    } else if (r.kind === "periodisation") {
      bad(Number.isInteger(r.blockWeeks) && r.blockWeeks >= 2, `${r.id}: blockWeeks must be a whole number of at least 2`);
      bad(r.phases.length === r.blockWeeks && r.phases.every((p, i) => p.week === i + 1), `${r.id}: needs one phase per week, numbered 1 to blockWeeks`);
      for (const p of r.phases) {
        nonEmpty(r.id, "phase name", p.name);
        bad(has(PHASE_FOCUSES, p.focus), `${r.id}: phase ${p.week} focus unknown`);
        within(r.id, `phase ${p.week} doseFraction`, p.doseFraction, 0, 1);
      }
      bad(r.phases.some((p) => p.focus === "deload"), `${r.id}: needs a deload week`);
      bad(Number.isInteger(r.retestWeek) && r.retestWeek >= 1 && r.retestWeek <= r.blockWeeks, `${r.id}: retestWeek must fall inside the block`);
    } else if (r.kind === "light-session") {
      bad(num(r.doseFraction) && r.doseFraction > 0 && r.doseFraction < 1, `${r.id}: doseFraction must be between 0 and 1`);
    }
  }

  for (const r of d.loadLimits) {
    bad(has(LOAD_METRICS, r.metric), `${r.id}: unknown metric ${r.metric}`);
    const units = METRIC_UNITS[r.metric] ?? UNITS;
    if (r.weeklyMax) amount(r.id, "weekly maximum", r.weeklyMax, units);
    if (r.weeklyMin) amount(r.id, "weekly minimum", r.weeklyMin, units);
    if (r.starter) amount(r.id, "starter", r.starter, units);
    if (r.weeklyMin && r.weeklyMax && r.weeklyMin.unit === r.weeklyMax.unit) bad(r.weeklyMin.max <= r.weeklyMax.min, `${r.id}: weekly minimum must not exceed the weekly maximum`);
    bad(!!(r.weeklyMax || r.weeklyMin || r.starter || r.spike || r.deload || r.assumedPace), `${r.id}: needs a weekly maximum or minimum, starter, spike guard, deload or pace`);
    if (r.assumedPace) {
      bad(r.metric === "run-distance", `${r.id}: assumedPace only applies to run-distance`);
      bad(num(r.assumedPace.minutesPerKilometer) && r.assumedPace.minutesPerKilometer >= 2 && r.assumedPace.minutesPerKilometer <= 20, `${r.id}: assumedPace must be 2 to 20 minutes per kilometer`);
    }
    if (r.spike) {
      bad(num(r.spike.maxRatio) && r.spike.maxRatio > 1, `${r.id}: spike maxRatio must be above 1`);
      bad(Number.isInteger(r.spike.windowDays) && r.spike.windowDays >= 1, `${r.id}: spike windowDays must be a whole number of at least 1`);
    }
    if (r.deload) {
      const { blockWeeks, week, factor } = r.deload;
      bad(Number.isInteger(blockWeeks) && blockWeeks >= 2, `${r.id}: deload blockWeeks must be a whole number of at least 2`);
      bad(Number.isInteger(week) && week >= 1 && week <= blockWeeks, `${r.id}: deload week must fall inside the block`);
      bad(num(factor) && factor > 0 && factor < 1, `${r.id}: deload factor must be between 0 and 1`);
    }
  }

  for (const r of d.nutritionRules) {
    within(r.id, "trendAdjustKcal", r.trendAdjustKcal, 1, 1000);
    within(r.id, "proteinPerMealGramsPerKg", r.proteinPerMealGramsPerKg, 0.05, 1);
    within(r.id, "maintainTolerancePercentPerWeek", r.maintainTolerancePercentPerWeek, 0, 2);
  }

  const seenStage = new Set<string>();
  for (const r of d.rehabStages) {
    bad(areaOk(r.scope?.bodyArea), `${r.id}: scope.bodyArea is required`);
    const key = `${r.scope?.bodyArea}/${r.scope?.injuryType ?? "general"}/${r.order}`;
    bad(!seenStage.has(key), `${r.id}: another stage already has order ${r.order} for ${key}`);
    seenStage.add(key);
    bad(Number.isInteger(r.order) && r.order >= 1, `${r.id}: order must be a whole number of at least 1`);
    nonEmpty(r.id, "name", r.name);
    nonEmpty(r.id, "aim", r.aim);
    prose(r.id, "name", r.name);
    prose(r.id, "aim", r.aim);
    bad(r.include.length > 0, `${r.id}: needs at least one include`);
    for (const i of r.include) {
      bad(!!(i.muscleGroupId || i.pattern || i.loadType), `${r.id}: an include must name a muscle group, pattern or load type, not only a quality`);
      bad(!!(i.quality || i.pattern || i.loadType || i.muscleGroupId), `${r.id}: an include needs a quality, pattern, load type or muscle group`);
      if (i.quality) bad(has(QUALITIES, i.quality), `${r.id}: unknown include quality`);
      if (i.pattern) bad(has(MOVEMENT_PATTERNS, i.pattern), `${r.id}: unknown include pattern`);
      if (i.loadType) bad(has(LOAD_TYPES, i.loadType), `${r.id}: unknown include load type`);
      if (i.muscleGroupId) bad(groups.has(i.muscleGroupId), `${r.id}: muscle group ${i.muscleGroupId} unknown`);
      bad(i.doseGuidelineIds.length > 0, `${r.id}: an include needs at least one dose guideline`);
      for (const x of i.doseGuidelineIds) bad(doses.has(x), `${r.id}: dose guideline ${x} unknown`);
      bad(typeof i.protected === "boolean", `${r.id}: include.protected must be true or false`);
    }
    all(r.id, "exclude.loadTypes", r.exclude.loadTypes, LOAD_TYPES);
    all(r.id, "exclude.impacts", r.exclude.impacts, IMPACT_LEVELS);
    all(r.id, "exclude.patterns", r.exclude.patterns, MOVEMENT_PATTERNS);
    all(r.id, "exclude.equipment", r.exclude.equipment ?? [], [...ctx.equipment]);
    within(r.id, "pain.duringMax", r.pain.duringMax, 0, 10);
    within(r.id, "pain.afterMax", r.pain.afterMax, 0, 10);
    bad(r.progressCriteria.length > 0, `${r.id}: needs progress criteria`);
    for (const c of r.progressCriteria) {
      if (c.kind === "pain") within(r.id, "criterion maxPain", c.maxPain, 0, 10);
      else if (c.kind === "time") bad(num(c.minDays) && c.minDays >= 1, `${r.id}: criterion minDays must be at least 1`);
      else if (c.kind === "test") {
        bad(tests.has(c.testId), `${r.id}: criterion test ${c.testId} unknown`);
        bad(has(MEASURE_UNITS, c.unit), `${r.id}: criterion unit ${c.unit} is not a measurement unit`);
        bad(num(c.min) || num(c.symmetryMinPercent), `${r.id}: a test criterion needs min or symmetryMinPercent`);
        if (c.symmetryMinPercent !== undefined) within(r.id, "symmetryMinPercent", c.symmetryMinPercent, 0, 100);
      } else bad(false, `${r.id}: unknown criterion kind`);
    }
  }

  for (const r of d.painModels) {
    bad(r.bands.length > 0, `${r.id}: needs at least one band`);
    for (const b of r.bands) {
      range(r.id, "pain band", b.pain, 0, 10);
      bad(has(PAIN_ADVICE, b.advice), `${r.id}: unknown advice ${b.advice}`);
      all(r.id, "band kinds", b.kinds ?? [], PAIN_KINDS);
    }
    within(r.id, "acceptable.duringMax", r.acceptable.duringMax, 0, 10);
    within(r.id, "acceptable.afterMax", r.acceptable.afterMax, 0, 10);
    const m = r.nextMorning;
    range(r.id, "next-morning ask window (hours)", m.askAfterHours, 0, 72);
    within(r.id, "settledMaxPain", m.settledMaxPain, 0, 10);
    within(r.id, "worseRise", m.worseRise, 0, 10);
    within(r.id, "flareRise", m.flareRise, 0, 10);
    bad(m.worseRise <= m.flareRise, `${r.id}: worseRise must not exceed flareRise`);
    bad(Number.isInteger(r.flare.stepBackSets) && r.flare.stepBackSets >= 1 && r.flare.stepBackSets <= 10, `${r.id}: flare.stepBackSets must be a whole number from 1 to 10`);
    for (const s of r.seePhysio) bad(has(SEE_PHYSIO_PATTERNS, s.pattern), `${r.id}: unknown see-a-physio pattern`);
  }

  for (const r of d.screeningItems) {
    bad(has(SCREENING_KINDS, r.kind), `${r.id}: unknown kind`);
    nonEmpty(r.id, "question", r.question);
    nonEmpty(r.id, "advice", r.advice);
    prose(r.id, "question", r.question);
    prose(r.id, "advice", r.advice);
    bad(r.answerType === "yes-no" || r.answerType === "scale", `${r.id}: answerType must be yes-no or scale`);
    const w = r.stopWhen as { answer?: string; atLeast?: number };
    bad(r.answerType === "scale" ? num(w.atLeast) : w.answer === "yes" || w.answer === "no", `${r.id}: stopWhen does not fit the answer type`);
    for (const p of r.phrases ?? [])
      for (const re of [p.pattern, p.requires]) {
        if (re === undefined) continue;
        try {
          new RegExp(re);
        } catch {
          bad(false, `${r.id}: phrase pattern ${re} is not a valid regular expression`);
        }
      }
  }

  dup("negationLists", d.negationLists);
  for (const r of d.negationLists) {
    bad(r.words.length > 0 && r.words.every((w) => typeof w === "string" && w.trim() === w && w !== ""), `${r.id}: needs words, none empty or padded`);
    bad(new Set(r.words).size === r.words.length, `${r.id}: words repeat`);
  }

  type Camera = NonNullable<KnowledgeData["assessmentTests"][number]["methods"][number]["camera"]>;
  const camera = (id: string, c: Camera) => {
    within(id, "camera minConfidence", c.minConfidence, 0, 1);
    within(id, "camera minHoldSeconds", c.minHoldSeconds, 0, 600);
    within(id, "camera framingMargin", c.framingMargin, 0, 0.5);
    bad(Array.isArray(c.measures) && c.measures.length > 0, `${id}: camera needs at least one measure`);
    bad(new Set((c.measures ?? []).map((m) => m.id)).size === (c.measures ?? []).length, `${id}: camera measure ids repeat`);
    (c.measures ?? []).forEach((m, i) => {
      const mid = `${id}/${m.id}`;
      nonEmpty(mid, "id", m.id);
      nonEmpty(mid, "label", m.label);
      prose(mid, "label", m.label);
      bad(has(CAMERA_VIEWS, m.view), `${mid}: unknown camera view`);
      bad(Array.isArray(m.angle) && m.angle.length === 3 && m.angle.every((l) => has(LANDMARKS, l)), `${mid}: camera angle needs three known landmarks`);
      bad(m.angle?.[1] !== "vertical-up" && m.angle?.[1] !== "horizontal-forward", `${mid}: the middle landmark must be a body landmark`);
      bad(has(CAMERA_PLANES, m.plane), `${mid}: plane must be sagittal or frontal (a camera cannot read rotation)`);
      bad(has(PHASES, m.phase), `${mid}: unknown phase`);
      if (m.signed) {
        bad(has(SIGN_DIRECTIONS, m.signed.positiveToward), `${mid}: unknown sign direction`);
        bad(m.angle?.[2] !== "vertical-up" && m.angle?.[2] !== "horizontal-forward", `${mid}: a signed angle needs a body landmark last (the sign follows that limb)`);
      }
      bad(i === 0 || !!m.threshold, `${mid}: a form measure needs a threshold`);
      if (m.threshold) {
        bad(has(FLAG_DIRECTIONS, m.threshold.flagWhen), `${mid}: threshold must flag above or below`);
        within(mid, "threshold degrees", m.threshold.degrees, -180, 180);
        cited(`${mid} threshold`, m.threshold);
      }
    });
  };
  for (const t of d.assessmentTests) {
    nonEmpty(t.id, "name", t.name);
    bad(has(TEST_CATEGORIES, t.category), `${t.id}: unknown category`);
    if (t.bodyArea) bad(areaOk(t.bodyArea), `${t.id}: unknown body area`);
    bad(has(SIDE_HANDLING, t.sides), `${t.id}: unknown side handling`);
    bad(t.steps.length > 0, `${t.id}: needs steps`);
    bad(t.safetyNotes.length > 0, `${t.id}: needs safety notes`);
    for (const s of [t.name, ...t.steps, ...t.safetyNotes]) prose(t.id, "text", s);
    for (const k of t.kit) bad(ctx.equipment.has(k) || has(ASSESSMENT_KIT, k), `${t.id}: kit ${k} is not catalogue equipment or assessment kit`);
    bad(new Set(t.kit).size === t.kit.length, `${t.id}: kit repeats`);
    bad(t.methods.length > 0, `${t.id}: needs at least one method`);
    t.methods.forEach((m, i) => {
      const def = methods.get(m.methodId);
      bad(!!def, `${t.id}: method ${m.methodId} unknown`);
      bad(!!m.camera === (def?.kind === "camera-pose-angle"), `${t.id}: ${m.methodId} needs a camera spec exactly when it is a camera method`);
      bad(!!m.inclinometer === (def?.kind === "phone-inclinometer"), `${t.id}: ${m.methodId} needs an inclinometer spec exactly when it is an inclinometer method`);
      bad(def?.kind !== "camera-pose-angle" || i === 0, `${t.id}: the camera method goes first`);
      if (m.camera) camera(t.id, m.camera);
      if (m.holdSeconds !== undefined) within(t.id, "holdSeconds", m.holdSeconds, 0, 3600);
      if (m.targetReps !== undefined) within(t.id, "targetReps", m.targetReps, 1, 1000);
    });
    // A contraindication is the injured area plus stages OR irritability (either one skips the test); see the type.
    for (const c of t.contraindications) {
      bad(areaOk(c.bodyArea), `${t.id}: contraindication area unknown`);
      bad(c.stageIds === undefined || c.stageIds.length > 0, `${t.id}: contraindication stageIds is empty, leave it out`);
      bad(c.irritability === undefined || c.irritability.length > 0, `${t.id}: contraindication irritability is empty, leave it out`);
      for (const s of c.stageIds ?? []) {
        bad(stages.has(s), `${t.id}: contraindication stage ${s} unknown`);
        const stage = d.rehabStages.find((x) => x.id === s);
        if (stage) bad(stage.scope.bodyArea === c.bodyArea, `${t.id}: contraindication stage ${s} is not a ${c.bodyArea} stage`);
      }
      all(t.id, "irritability", c.irritability ?? [], IRRITABILITY);
    }
    if (t.cameraUnsupported) {
      bad(t.cameraUnsupported === "rotation", `${t.id}: unknown cameraUnsupported reason`);
      bad(!t.methods.some((m) => m.camera), `${t.id}: a camera-unsupported test has no camera method`);
    }
    bad(has(TEST_STAGES, t.order?.stage) && typeof t.order.uninjuredSideFirst === "boolean", `${t.id}: order needs a stage and uninjuredSideFirst`);
    within(t.id, "stopAtPain", t.stopAtPain, 0, 10);
  }

  const methodUnit: Record<string, string> = {
    "camera-pose-angle": "degrees",
    "phone-inclinometer": "degrees",
    tape: "centimeters",
    distance: "meters",
    count: "reps",
    timer: "seconds",
    "self-rating": "points",
  };
  for (const m of d.measurementMethods) {
    bad(has(MEASURE_KINDS, m.kind), `${m.id}: unknown kind`);
    bad(has(MEASURE_UNITS, m.unit), `${m.id}: unknown unit`);
    bad(methodUnit[m.kind] === m.unit, `${m.id}: ${m.kind} is measured in ${methodUnit[m.kind]}`);
    if (m.errorBand !== undefined) within(m.id, "errorBand", m.errorBand, 0, Infinity);
    all(m.id, "weakAt", m.weakAt, BODY_AREAS);
  }

  for (const r of d.referenceValues) {
    const t = testById.get(r.scope?.testId ?? "");
    bad(!!r.scope?.testId && !!t, `${r.id}: scope.testId must name a test`);
    bad(has(MEASURE_UNITS, r.unit), `${r.id}: unknown unit`);
    if (t) bad(t.methods.some((m) => methods.get(m.methodId)?.unit === r.unit), `${r.id}: no method of ${t.id} measures in ${r.unit}`);
    bad(has(REFERENCE_DIRECTIONS, r.direction), `${r.id}: direction must be higher-is-better or lower-is-better`);
    if (r.symmetryOnly) {
      bad(r.symmetryOnly === true, `${r.id}: symmetryOnly must be true when present`);
      bad(r.limitedBelow === undefined && r.limitedAbove === undefined && r.typical === undefined, `${r.id}: a symmetry-only record has no bands`);
      bad(r.asymmetryPercent !== undefined, `${r.id}: a symmetry-only record needs asymmetryPercent`);
    } else {
      range(r.id, "typical band", r.typical, 0, Infinity);
      const higher = r.direction === "higher-is-better";
      bad((higher ? r.limitedAbove : r.limitedBelow) === undefined, `${r.id}: ${r.direction} uses ${higher ? "limitedBelow" : "limitedAbove"} only`);
      const limit = higher ? r.limitedBelow : r.limitedAbove;
      within(r.id, higher ? "limitedBelow" : "limitedAbove", limit, 0, Infinity);
      if (r.typical && num(limit)) bad(higher ? limit <= r.typical.min : limit >= r.typical.max, `${r.id}: ${higher ? "limitedBelow must not exceed the typical minimum" : "limitedAbove must not be below the typical maximum"}`);
    }
    if (r.asymmetryPercent !== undefined) within(r.id, "asymmetryPercent", r.asymmetryPercent, 0, 100);
  }

  for (const r of d.findingRules) {
    bad(!!r.scope?.testId, `${r.id}: scope.testId is required`);
    bad(has(FINDING_CONDITIONS, r.when), `${r.id}: unknown condition`);
    const measures = (testById.get(r.scope?.testId ?? "")?.methods ?? []).flatMap((m) => m.camera?.measures ?? []);
    if (r.when === "form-flag") bad(measures.some((m) => m.id === r.measureId && !!m.threshold), `${r.id}: a form-flag names a camera measure with a threshold on its test`);
    else bad(r.measureId === undefined, `${r.id}: measureId is only for form-flag`);
    nonEmpty(r.id, "label", r.label);
    nonEmpty(r.id, "meaning", r.meaning);
    prose(r.id, "label", r.label);
    prose(r.id, "meaning", r.meaning);
    bad(r.implies.length > 0, `${r.id}: needs at least one implication`);
    for (const n of r.implies) {
      need(r.id, n);
      if (n.rehabBodyArea) bad(areaOk(n.rehabBodyArea), `${r.id}: rehab body area unknown`);
    }
    all(r.id, "park", r.park, PARK_CONDITIONS);
  }

  for (const r of d.retestRules) {
    range(r.id, "cadence (weeks)", r.cadenceWeeks, 1, 52);
    bad(typeof r.onFlare === "boolean", `${r.id}: onFlare must be true or false`);
    bad(typeof r.onNewInjury === "boolean", `${r.id}: onNewInjury must be true or false`);
    bad(r.testIds.length > 0, `${r.id}: needs at least one test`);
    for (const t of r.testIds) bad(tests.has(t), `${r.id}: test ${t} unknown`);
  }

  const targetedIds = new Map<string, string>();
  const targetedPatterns = new Map<string, string>();
  for (const r of d.repDetections) {
    nonEmpty(r.id, "label", r.label);
    const t = r.target ?? {};
    bad(!!t.pattern || (t.exerciseIds?.length ?? 0) > 0, `${r.id}: target needs exercise ids or a pattern`);
    if (t.pattern) {
      bad(has(MOVEMENT_PATTERNS, t.pattern), `${r.id}: unknown movement pattern`);
      bad(!targetedPatterns.has(t.pattern), `${r.id}: pattern ${t.pattern} is also the target of ${targetedPatterns.get(t.pattern)}`);
      targetedPatterns.set(t.pattern, r.id);
    }
    for (const e of t.exerciseIds ?? []) {
      bad(ctx.exerciseIds.has(e), `${r.id}: exercise ${e} not in catalogue`);
      bad(!targetedIds.has(e), `${r.id}: exercise ${e} is also the target of ${targetedIds.get(e)}`);
      targetedIds.set(e, r.id);
    }
    bad(!t.excludeExerciseIds || !!t.pattern, `${r.id}: excludeExerciseIds only goes with a pattern`);
    for (const e of t.excludeExerciseIds ?? []) bad(ctx.exerciseIds.has(e), `${r.id}: excluded exercise ${e} not in catalogue`);
    bad(has(CAMERA_VIEWS, r.view), `${r.id}: unknown camera view`);
    bad(has(CAMERA_PLANES, r.plane), `${r.id}: plane must be sagittal or frontal (a camera cannot read rotation)`);
    bad(Array.isArray(r.angle) && r.angle.length === 3 && r.angle.every((l) => has(LANDMARKS, l)), `${r.id}: angle needs three known landmarks`);
    bad(r.angle?.[1] !== "vertical-up" && r.angle?.[1] !== "horizontal-forward", `${r.id}: the middle landmark must be a body landmark`);
    if (r.signed) {
      bad(has(SIGN_DIRECTIONS, r.signed.positiveToward), `${r.id}: unknown sign direction`);
      bad(r.angle?.[2] !== "vertical-up" && r.angle?.[2] !== "horizontal-forward", `${r.id}: a signed angle needs a body landmark last`);
    }
    const lo = r.signed ? -180 : 0;
    const th = r.thresholds;
    within(r.id, "top threshold", th?.top, lo, 180);
    within(r.id, "bottom threshold", th?.bottom, lo, 180);
    within(r.id, "hysteresis", th?.hysteresis, 0, 90);
    if (num(th?.top) && num(th?.bottom) && num(th?.hysteresis))
      bad(Math.abs(th.top - th.bottom) > 2 * th.hysteresis, `${r.id}: top and bottom must be more than twice the hysteresis apart`);
    range(r.id, "rep seconds", r.repSeconds, 0.2, 60);
    within(r.id, "minConfidence", r.minConfidence, 0, 1);
    bad(has(REP_SIDES, r.sides), `${r.id}: sides must be bilateral or unilateral`);
    range(r.id, "phone height (cm)", r.phone?.heightCm, 0, 250);
    range(r.id, "phone distance (m)", r.phone?.distanceM, 0.3, 8);
    bad(has(PHONE_ORIENTATIONS, r.phone?.orientation), `${r.id}: phone orientation must be portrait or landscape`);
    nonEmpty(r.id, "placement hint", r.phone?.hint);
    prose(r.id, "placement hint", r.phone?.hint);
  }

  for (const r of d.suggestionRules) {
    within(r.id, "weight", r.weight, 0, 1);
    nonEmpty(r.id, "reason", r.reason);
    prose(r.id, "reason", r.reason);
    const x = r.rule;
    if (x.kind === "balance") {
      bad(has(SUGGESTION_AXES, x.axis), `${r.id}: unknown axis`);
      bad(num(x.maxRatio) && x.maxRatio > 1, `${r.id}: maxRatio must be above 1`);
      bad(has(BALANCE_UNITS, x.unit), `${r.id}: balance unit must be one of ${BALANCE_UNITS.join(", ")}`);
    } else if (x.kind === "gap") {
      bad(groups.has(x.muscleGroupId), `${r.id}: muscle group ${x.muscleGroupId} unknown`);
      bad(Number.isInteger(x.afterDays) && x.afterDays >= 1, `${r.id}: afterDays must be a whole number of at least 1`);
    } else if (x.kind === "pairs-with") {
      bad(groups.has(x.muscleGroupId) && groups.has(x.withMuscleGroupId), `${r.id}: muscle group unknown`);
    } else if (x.kind === "starter") {
      bad(x.exerciseIds.length > 0, `${r.id}: a starter needs exercises`);
      for (const e of x.exerciseIds) bad(ctx.exerciseIds.has(e), `${r.id}: exercise ${e} not in catalogue`);
      nonEmpty(r.id, "label", x.label);
      prose(r.id, "label", x.label);
      bad(has(STARTER_PLACES, x.place), `${r.id}: unknown place`);
      all(r.id, "equipment", x.equipment ?? [], [...ctx.equipment]);
      within(r.id, "durationMinutes", x.durationMinutes, 1, 180);
    } else if (x.kind === "limit") {
      bad(Number.isInteger(x.maxShown) && x.maxShown >= 1 && x.maxShown <= 3, `${r.id}: maxShown must be a whole number from 1 to 3 (P14)`);
    } else bad(false, `${r.id}: unknown rule kind`);
  }

  bad(d.suggestionRules.filter((r) => r.rule.kind === "limit").length <= 1, "suggestionRules: at most one limit rule");

  return errs;
}
