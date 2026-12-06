import type { PlanProposal, ProposalItem, ProposalSession } from "../proposal/index.ts";
import { DAYS_PER_WEEK, HOURS_PER_DAY, TITLE_TARGETS } from "../units.ts";
import { dateOf, dayNum, hoursOf, normaliseExperience, pick, stageOf, weekdayOf, weekIndex } from "../validate/scope.ts";
import { appliesTo, includeMatches, injuryConflict, itemMinutes, doseQueries, resolveDose, stageDoseOf, type ResolvedDose } from "../validate/shared.ts";
import { validate } from "../validate/index.ts";
import type { DoseRecord, ExerciseFacts, RehabStageRecord, ScopeLike, ValidationContext } from "../validate/types.ts";
import { composeOutline } from "./outline.ts";
import type { ComposeInput, ComposeWeekResult, FindingNeeds, NeedLike, Parked } from "./types.ts";

export * from "./types.ts";
export { composeOutline };
export * from "./context.ts";

// TP-005 5.3. Deterministic and pure. Every number comes from a record: weights from the priority rule, dose and
// weekly frequency from dose records, the week's ramp from the periodisation record, caps from load limits (the
// validator applies them to the draft), rest days and sessions a day from limits and session rules.
// Person's experience in knowledge terms, easiest first; it picks the exercise level closest to it.
const EXPERIENCE_ORDER = ["beginner", "intermediate", "advanced"];

type Injured = ValidationContext["injuries"][number];
type Include = RehabStageRecord["include"][number];

interface Slot {
  kind: "group" | "cardio" | "area" | "include";
  quality: string;
  groupId?: string;
  bodyArea?: string;
  include?: Include;
  weight: number;
  prot: boolean;
  goalIds: string[];
  findingIds: string[];
  recordIds: string[];
  /** Modalities the goals behind this need train through (cardio prefers them). */
  modalities: string[];
  label: string;
  /** Expanded from a need that named no muscle group: unserved ones are parked together. */
  general?: boolean;
}
interface Work {
  ex: ExerciseFacts;
  dose: ResolvedDose;
  slots: Slot[];
  prot: boolean;
  weight: number;
  freq: number;
  family: "lift" | "run" | "swim" | "cardio" | "mobility";
}
interface Bin {
  family: Work["family"];
  pool: boolean;
  works: { w: Work; item: ProposalItem }[];
  warms: { ex: ExerciseFacts; item: ProposalItem }[];
  minutes: number;
  light: boolean;
  date?: string;
}

export function composeWeek(input: ComposeInput): ComposeWeekResult {
  const { ctx, records, weekStart } = input;
  const v = records.validator;
  const gaps: string[] = [];
  const parked: Parked[] = [];
  const gap = (t: string) => void (gaps.includes(t) || gaps.push(t));

  const injured = ctx.injuries.filter((i) => i.status !== "resolved" && i.deletedAt == null);
  const stageOfInjury = (i: Injured) => v.rehabStages.find((s) => s.id === i.stageId);
  const doseById = new Map(v.doseGuidelines.map((r) => [r.id, r]));
  const experience = normaliseExperience(ctx.profile.experience);
  const base: ScopeLike = { injured: injured.length > 0, ...(experience ? { experience } : {}) };
  const have = new Set(["bodyweight", ...ctx.profile.equipment]);
  const dates = Array.from({ length: DAYS_PER_WEEK }, (_, k) => dateOf(dayNum(weekStart) + k));
  const avail = dates.filter((d) => ctx.profile.availableWeekdays.includes(weekdayOf(d)));
  const poolDates = avail.filter((d) => ctx.profile.poolWeekdays.includes(weekdayOf(d)));

  // ---- records the week reads ----
  const general = pick(v.sessionRules, base);
  if (!general) gap("session rule");
  const restLimit = pick(v.loadLimits.filter((l) => l.metric === "rest-days"), base);
  if (!restLimit?.weeklyMin) gap("load limit for rest days");
  const hardLimit = pick(v.loadLimits.filter((l) => l.metric === "hard-sessions"), base);
  const pr = records.priority;
  if (!pr) gap("priority rule: goals count equally");
  const per = records.periodisation;
  if (!per) gap("periodisation rule: the week uses its full dose");
  const blockWeeks = per?.blockWeeks ?? 1;
  const slotInBlock = ((weekIndex(weekStart, ctx.weekAnchor) % blockWeeks) + blockWeeks) % blockWeeks;
  const phase = per?.phases.find((p) => p.week === slotInBlock + 1);
  const fraction = phase?.doseFraction ?? 1;
  const lightFraction = records.lightSession?.doseFraction ?? fraction;
  if (!records.lightSession) gap("light-session rule: light sessions use the week's dose");
  const rankWeight = (rank: number) => (pr ? (pr.rankWeights[rank] ?? pr.beyondWeight) : 1);
  const topWeight = rankWeight(0);

  const cite = (ids: Iterable<string>) => [...new Set(ids)];

  // ---- exercises the person can actually use this week ----
  const poolOnly = (e: ExerciseFacts) => e.equipment.every((q) => q === "pool");
  const usable = ctx.exercises.filter(
    (e) => e.equipment.some((q) => have.has(q)) && (!poolOnly(e) || poolDates.length > 0) && !injuryConflict(e, injured, stageOfInjury),
  );
  const target = EXPERIENCE_ORDER.indexOf(experience ?? "") + 1;
  const levelGap = (e: ExerciseFacts) => Math.abs((e.level ?? 1) - target);
  const byId = (a: ExerciseFacts, b: ExerciseFacts) => a.id.localeCompare(b.id);

  // ---- 1. priorities: goal ranking x goal needs, findings, protected rehab work ----
  type Acc = { need: NeedLike; weight: number; goalIds: string[]; findingIds: string[]; recordIds: string[]; modalities: string[] };
  const acc = new Map<string, Acc>();
  const addNeed = (n: NeedLike, w: number, from: { goal?: string; finding?: FindingNeeds; modalities?: readonly string[] }) => {
    if (n.quality === "body-mass" || w <= 0) return;
    const key = [n.quality, n.muscleGroupId ?? "", n.bodyArea ?? ""].join("|");
    const a = acc.get(key) ?? { need: n, weight: 0, goalIds: [], findingIds: [], recordIds: [], modalities: [] };
    a.weight += w;
    if (from.goal) a.goalIds.push(from.goal);
    if (from.finding) a.findingIds.push(from.finding.id);
    if (from.finding?.ruleId) a.recordIds.push(from.finding.ruleId);
    a.modalities.push(...(from.modalities ?? []));
    acc.set(key, a);
  };
  input.goalIds.forEach((gid, rank) => {
    const g = records.goals.find((x) => x.id === gid);
    if (!g) return gap(`goal ${gid}`);
    for (const n of g.needs) addNeed(n, n.weight * rankWeight(rank), { goal: g.id, modalities: g.modalities });
  });
  for (const f of input.findings ?? []) for (const n of f.implies) addNeed(n, n.weight, { finding: f });

  const cardioQuality = (q: string) => {
    const withQ = ctx.exercises.filter((e) => e.qualities?.includes(q));
    return withQ.length > 0 && withQ.every((e) => e.loadType === "cardio");
  };
  const groupsFor = (q: string) => [...new Set(usable.filter((e) => e.qualities?.includes(q) && e.loadType !== "cardio").flatMap((e) => e.muscleGroupIds))].sort();
  const slots: Slot[] = [];
  for (const a of [...acc.entries()].sort((x, y) => x[0].localeCompare(y[0])).map((e) => e[1])) {
    const n = a.need;
    const common = { quality: n.quality, prot: false, goalIds: cite(a.goalIds), findingIds: cite(a.findingIds), recordIds: cite(a.recordIds), modalities: cite(a.modalities) };
    if (n.muscleGroupId) slots.push({ ...common, kind: "group", groupId: n.muscleGroupId, weight: a.weight, label: `${n.quality} for ${n.muscleGroupId}` });
    else if (n.bodyArea) slots.push({ ...common, kind: "area", bodyArea: n.bodyArea, weight: a.weight, label: `${n.quality} for the ${n.bodyArea}` });
    else if (cardioQuality(n.quality)) slots.push({ ...common, kind: "cardio", weight: a.weight, label: n.quality });
    else {
      const groups = groupsFor(n.quality);
      if (groups.length === 0) parked.push({ label: n.quality, reason: `No exercise you can use serves ${n.quality} (injury, equipment or knowledge).`, recordIds: [...common.goalIds, ...common.recordIds] });
      for (const g of groups) slots.push({ ...common, kind: "group", groupId: g, weight: a.weight / groups.length, label: `${n.quality} for ${g}`, general: true });
    }
  }

  // protected rehab work first (and the stage's other work competes like a first-ranked goal)
  const stageSlots: Slot[] = [];
  const stageDoses = new Map<Slot, (DoseRecord | undefined)[]>();
  for (const inj of injured) {
    const stage = stageOfInjury(inj);
    if (!stage) continue;
    for (const inc of stage.include) {
      const s: Slot = {
        kind: "include",
        quality: inc.quality ?? "",
        groupId: inc.muscleGroupId,
        include: inc,
        weight: topWeight,
        prot: inc.protected,
        goalIds: [],
        findingIds: [],
        recordIds: [stage.id],
        modalities: [],
        label: `${inc.protected ? "protected " : ""}${inj.bodyArea} stage work${inc.muscleGroupId ? ` for ${inc.muscleGroupId}` : ""}`,
      };
      stageSlots.push(s);
      stageDoses.set(s, inc.doseGuidelineIds.map((d) => doseById.get(d)));
    }
  }

  // ---- 2. choose exercises and doses ----
  const works: Work[] = [];
  const used = new Set<string>();
  /** Protected includes no exercise the person can use serves at all (their kit, their injuries): parked, and the checks do not demand them (C26). */
  const unservable = new Set<Include>();
  const familyOf = (e: ExerciseFacts): Work["family"] =>
    e.loadType === "cardio" ? (e.sessionTypes.includes("swim") ? "swim" : e.sessionTypes.includes("run") ? "run" : "cardio")
    : e.qualities?.includes("mobility") && !e.qualities.includes("strength") ? "mobility"
    : "lift";
  const fitsSlot = (s: Slot, e: ExerciseFacts) =>
    s.kind === "include" ? includeMatches(s.include!, e)
    : s.kind === "group" ? !!e.qualities?.includes(s.quality) && e.loadType !== "cardio" && !!s.groupId && e.muscleGroupIds.includes(s.groupId)
    : s.kind === "cardio" ? e.loadType === "cardio" && !!e.qualities?.includes(s.quality)
    : !!e.qualities?.includes(s.quality) && e.loadType !== "cardio" && !!s.bodyArea && e.loads.includes(s.bodyArea);
  const queriesFor = (e: ExerciseFacts, covered: Slot[], warm = false): ScopeLike[] => {
    // warm-up drills are dosed by the warm-up record
    const scope = warm ? { sessionType: "warmup", modality: "mobility" } : undefined;
    return covered.flatMap((s) => doseQueries(e, { base, scope, quality: s.quality, groupId: s.groupId }));
  };
  const doseFor = (e: ExerciseFacts, covered: Slot[]) =>
    resolveDose(e, v, queriesFor(e, covered), [stageDoseOf(e, injured, stageOfInjury, doseById), ...covered.flatMap((s) => stageDoses.get(s) ?? [])]);
  const weightOf = (ss: Slot[]) => ss.reduce((n, s) => n + s.weight, 0);
  const add = (e: ExerciseFacts, d: ResolvedDose, ss: Slot[]) => {
    used.add(e.id);
    works.push({ ex: e, dose: d, slots: ss, prot: ss.some((s) => s.prot), weight: weightOf(ss), freq: d.perWeek?.min ?? 1, family: familyOf(e) });
  };

  const warmSlot: Slot = { kind: "group", quality: "mobility", weight: 0, prot: false, goalIds: [], findingIds: [], recordIds: [], modalities: [], label: "warm-up" };
  const pending = slots.filter((s) => s.kind === "group");
  const place = (s: Slot, reason: string) => {
    const same = s.general ? parked.find((p) => p.label === `${s.quality} (general)`) : undefined;
    if (same) same.reason = same.reason.replace(/\.$/, `, ${s.groupId}.`);
    else
      parked.push({
        label: s.general ? `${s.quality} (general)` : s.label,
        reason: s.general ? `${reason.replace(/\.$/, "")} for: ${s.groupId}.` : reason,
        recordIds: cite([...s.goalIds, ...s.recordIds]),
      });
  };

  // stage work: protected first, each include is its own need
  for (const s of [...stageSlots].sort((a, b) => Number(b.prot) - Number(a.prot))) {
    const cands = usable
      .filter((e) => fitsSlot(s, e) && !used.has(e.id))
      .map((e) => ({ e, d: doseFor(e, [s]), cover: weightOf(pending.filter((p) => fitsSlot(p, e))) }))
      .filter((c) => !!c.d)
      .sort((a, b) => b.cover - a.cover || levelGap(a.e) - levelGap(b.e) || byId(a.e, b.e));
    const best = cands[0];
    if (best) add(best.e, best.d!, [s]);
    else {
      place(s, "No exercise you can use fits this stage work, or records give it no dose (stage include). It may need equipment you have not listed.");
      if (s.prot && !usable.some((e) => fitsSlot(s, e) && !!doseFor(e, [s]))) unservable.add(s.include!);
    }
  }

  // group needs: the exercise that serves the most pending weight, repeatedly (compound lifts first)
  for (;;) {
    if (pending.length === 0) break;
    const cands = usable
      .filter((e) => !used.has(e.id) && e.loadType !== "cardio")
      .map((e) => ({ e, covered: pending.filter((p) => fitsSlot(p, e)) }))
      .filter((c) => c.covered.length > 0)
      .map((c) => ({ ...c, d: doseFor(c.e, [...c.covered].sort((a, b) => b.weight - a.weight)) }))
      .filter((c) => !!c.d)
      .sort((a, b) => weightOf(b.covered) - weightOf(a.covered) || levelGap(a.e) - levelGap(b.e) || byId(a.e, b.e));
    const best = cands[0];
    if (!best) break;
    add(best.e, best.d!, best.covered);
    for (const c of best.covered) pending.splice(pending.indexOf(c), 1);
  }
  for (const s of pending) place(s, "No exercise you can use serves this, or records give it no dose in the exercise's unit.");

  // cardio and mobility-by-area needs: one exercise each, the goal's own modalities first
  const cardioKey = (e: ExerciseFacts) => (e.sessionTypes.includes("swim") ? "swim" : e.sessionTypes.includes("run") ? "run" : "conditioning");
  for (const s of slots.filter((x) => x.kind === "cardio" || x.kind === "area").sort((a, b) => b.weight - a.weight || a.label.localeCompare(b.label))) {
    const best = usable
      .filter((e) => fitsSlot(s, e) && !used.has(e.id))
      .map((e) => ({ e, d: doseFor(e, [s]) }))
      .filter((c) => !!c.d)
      .sort(
        (a, b) =>
          Number(s.modalities.includes(cardioKey(b.e))) - Number(s.modalities.includes(cardioKey(a.e))) ||
          levelGap(a.e) - levelGap(b.e) ||
          byId(a.e, b.e),
      )[0];
    if (best) add(best.e, best.d!, [s]);
    else place(s, "No exercise you can use serves this, or records give it no dose.");
  }

  // ---- 3. sessions: place the work in bins, then bins on days ----
  const sessionMinutes = ctx.profile.sessionMinutes;
  const restMin = restLimit?.weeklyMin?.min ?? 0;
  const trainDays = Math.min(avail.length, DAYS_PER_WEEK - restMin);
  const perDay = general?.maxSessionsPerDay ?? 1;
  const hardPerDay = general?.maxHardSessionsPerDay ?? 1;
  const maxBins = trainDays * perDay;
  const maxHard = Math.min(trainDays * hardPerDay, hardLimit?.weeklyMax?.max ?? Infinity);
  const bins: Bin[] = [];
  const hardOf = (b: Bin) => b.works.some((x) => x.w.ex.countsTowardLoad);

  const draft = (w: Work, f: number, text: string): ProposalItem => {
    const at = (r: { min: number; max: number }) => Math.min(r.max, Math.max(r.min, Math.round(r.min + (r.max - r.min) * f)));
    const goalIds = w.slots.flatMap((s) => s.goalIds);
    return {
      exerciseId: w.ex.id,
      sets: at(w.dose.sets),
      amount: at(w.dose.amount),
      unit: w.ex.unit,
      restSec: w.dose.restSec ? at(w.dose.restSec) : 0,
      notes: w.dose.intensity ?? null,
      reason: {
        text,
        recordIds: cite([...w.dose.ids.filter((id) => doseById.get(id) && appliesTo(doseById.get(id)!.scope, w.ex)), ...w.slots.flatMap((s) => s.recordIds), ...goalIds]),
        findingIds: cite(w.slots.flatMap((s) => s.findingIds)),
      },
    };
  };
  const whyText = (w: Work) =>
    w.prot ? `Protected work for your current rehab stage; it comes first.`
    : w.slots.some((s) => s.kind === "include") ? `Work the current rehab stage recommends.`
    : `Serves ${cite(w.slots.flatMap((s) => (s.goalIds.length ? s.goalIds : s.findingIds))).join(", ") || "your plan"}: ${w.slots.map((s) => s.label).join("; ")}.`;

  const newBin = (w: Work): Bin | undefined => {
    if (bins.length >= maxBins) return undefined;
    if (w.ex.countsTowardLoad && bins.filter(hardOf).length >= maxHard) return undefined;
    const b: Bin = { family: w.family, pool: poolOnly(w.ex), works: [], minutes: 0, warms: [], light: w.family === "mobility" };
    bins.push(b);
    return b;
  };
  /** The warm-up is the session rule's own list of drills, added until its minutes are met; none listed, none added. */
  const warmupFor = (b: Bin, first: Work): Bin["warms"] => {
    const rule = pick(v.sessionRules, { ...base, sessionType: b.family === "lift" ? "gym" : b.family }) ?? general;
    const ids = rule?.warmup?.exerciseIds ?? [];
    if (ids.length === 0) return gap("warm-up: the session rule lists no warm-up exercises"), [];
    const groups = new Set(first.ex.muscleGroupIds);
    const ranked = usable
      .filter((e) => ids.includes(e.id) && !poolOnly(e))
      .map((e) => ({ e, d: resolveDose(e, v, queriesFor(e, [warmSlot], true), [stageDoseOf(e, injured, stageOfInjury, doseById)]) }))
      .filter((c) => !!c.d)
      .sort((a, b) => b.e.muscleGroupIds.filter((g) => groups.has(g)).length - a.e.muscleGroupIds.filter((g) => groups.has(g)).length || byId(a.e, b.e));
    if (ranked.length === 0) return gap("warm-up: none of the session rule's warm-up exercises can be used or dosed"), [];
    const out: Bin["warms"] = [];
    let minutes = 0;
    for (const c of ranked) {
      if (minutes >= (rule!.warmup?.minutes?.min ?? 0) && out.length > 0) break;
      const w: Work = { ex: c.e, dose: c.d!, slots: [], prot: false, weight: 0, freq: 1, family: "mobility" };
      const item = draft(w, fraction, "Warm-up.");
      item.reason = { text: "Warm-up.", recordIds: cite([rule!.id, ...c.d!.ids.filter((id) => doseById.get(id) && appliesTo(doseById.get(id)!.scope, c.e))]), findingIds: [] };
      out.push({ ex: c.e, item });
      minutes += itemMinutes(item, ctx.timing);
    }
    return out;
  };
  const reserved = (b: Bin) => b.warms.reduce((n, x) => n + itemMinutes(x.item, ctx.timing), 0);
  const maxExercises = general?.maxExercisesPerSession ?? Infinity;
  /** The rule's pairs of stages that never share a session (power apart from endurance work). */
  const apart = general?.keepApart ?? [];
  const clash = (b: Bin, w: Work) =>
    b.works.some((x) => apart.some(([p, q]) => (stageOf(x.w.ex) === p && stageOf(w.ex) === q) || (stageOf(x.w.ex) === q && stageOf(w.ex) === p)));
  const put = (b: Bin, w: Work) => {
    if (clash(b, w)) return false;
    if (b.works.length === 0) b.warms = warmupFor(b, w);
    // the rule's cap on exercises; protected stage work is never refused for it
    if (!w.prot && b.works.length >= maxExercises) return false;
    const item = draft(w, b.light ? fraction * lightFraction : fraction, whyText(w));
    const minutes = itemMinutes(item, ctx.timing);
    if (b.minutes + reserved(b) + minutes > sessionMinutes) {
      if (b.works.length === 0) b.warms = [];
      return false;
    }
    b.works.push({ w, item });
    b.minutes += minutes;
    return true;
  };

  const ordered = [...works].sort((a, b) => Number(b.prot) - Number(a.prot) || b.weight - a.weight || a.ex.id.localeCompare(b.ex.id));
  /** One placement of the work in a session; false when no session has room. */
  const placeOnce = (w: Work) => {
    const open = (cond: (b: Bin) => boolean) => bins.filter((b) => cond(b) && !b.works.some((x) => x.w === w));
    const inLift = (b: Bin) => b.family === "lift" && !b.pool;
    const homes =
      w.family === "lift" ? open(inLift).sort((a, b) => a.minutes - b.minutes)
      : w.family === "mobility" ? open((b) => !b.pool).sort((a, b) => a.minutes - b.minutes)
      : [];
    let done = false;
    for (const b of homes) if ((done = put(b, w))) break;
    if (!done) {
      const b = newBin(w);
      if (b && !(done = put(b, w))) bins.splice(bins.indexOf(b), 1);
    }
    // days are short: strength shares a cardio session (the rule's order puts strength first)
    if (!done && w.family === "lift")
      for (const b of open((x) => !x.pool && (x.family === "run" || x.family === "cardio")).sort((a, c) => a.minutes - c.minutes)) if ((done = put(b, w))) break;
    return done;
  };
  // Maintenance floor (priority rule): every exercise gets that many sessions before any gets more, so lower-ranked
  // goals keep a session a week at their own dose; then the rest of each exercise's weekly frequency.
  const tried = new Map<Work, number>();
  const placed = new Map<Work, number>();
  for (const cap of [pr?.maintenanceSessionsPerWeek ?? 0, Infinity])
    for (const w of ordered)
      while ((tried.get(w) ?? 0) < Math.min(cap, w.freq)) {
        tried.set(w, (tried.get(w) ?? 0) + 1);
        if (placeOnce(w)) placed.set(w, (placed.get(w) ?? 0) + 1);
        else if (w.family === "mobility" && placed.get(w)) tried.set(w, w.freq);
      }
  for (const w of ordered)
    if (!placed.get(w))
      parked.push({
        label: `${w.ex.id}`,
        reason: `Not everything fit: ${w.slots.map((s) => s.label).join("; ")} found no room in ${trainDays} training days of ${sessionMinutes} minutes.`,
        recordIds: cite([...w.dose.ids, ...w.slots.flatMap((s) => [...s.goalIds, ...s.recordIds])]),
      });

  // days: spread the sessions evenly over the available days (pool sessions on pool days), rest days kept
  const restHours = general ? hoursOf(general.restBetweenHardSessions) : 0;
  const usedDates = new Set<string>();
  const onDay = (d: string) => bins.filter((b) => b.date === d);
  const hardDates = () => bins.filter((b) => b.date && hardOf(b)).map((b) => dayNum(b.date!));
  const order = [...bins].sort((a, b) => Number(b.pool) - Number(a.pool) || Number(hardOf(b)) - Number(hardOf(a)));
  const spread = order.length > 1 ? (avail.length - 1) / (order.length - 1) : 0;
  order.forEach((b, k) => {
    const hard = hardOf(b);
    const want = Math.round(k * spread);
    const candidates = (b.pool ? poolDates : avail).filter(
      (d) =>
        onDay(d).length < perDay &&
        (usedDates.has(d) || usedDates.size < trainDays) &&
        (!hard || (onDay(d).filter(hardOf).length < hardPerDay && hardDates().every((n) => n === dayNum(d) || Math.abs(n - dayNum(d)) * HOURS_PER_DAY >= restHours))),
    );
    const pickDate = candidates.sort((x, y) => Math.abs(avail.indexOf(x) - want) - Math.abs(avail.indexOf(y) - want) || onDay(x).length - onDay(y).length || x.localeCompare(y))[0];
    if (!pickDate) return;
    b.date = pickDate;
    usedDates.add(pickDate);
  });
  for (const b of bins.filter((x) => !x.date))
    for (const x of b.works)
      parked.push({
        label: x.w.ex.id,
        reason: `Not everything fit: no free day respects the rest rules${b.pool ? " and your pool days" : ""} for this session.`,
        recordIds: cite([...(restLimit ? [restLimit.id] : []), ...(general ? [general.id] : [])]),
      });

  // ---- 4. build the sessions: warm-up first, then the session rule's order ----
  const sessions: ProposalSession[] = bins
    .filter((b) => b.date)
    .sort((a, b) => a.date!.localeCompare(b.date!))
    .map((b) => {
      const type: ProposalSession["type"] =
        b.family === "mobility" ? "mobility"
        : b.family === "run" ? "run"
        : b.family === "swim" || (b.family === "cardio" && b.pool) ? "swim"
        : b.family === "cardio" ? "gym"
        : b.works.every((x) => x.w.ex.loadType === "plyometric") ? "plyo"
        : b.works.some((x) => !x.w.ex.equipment.some((q) => q !== "gym" && have.has(q))) ? "gym"
        : "home";
      const rule = pick(v.sessionRules, { ...base, sessionType: type }) ?? general;
      const rank = (x: { w: Work }) => {
        const st = stageDoseOf(x.w.ex, injured, stageOfInjury, doseById) ? "rehab" : stageOf(x.w.ex);
        const n = rule?.order.indexOf(st) ?? -1;
        return n < 0 ? (rule?.order.length ?? 0) : n;
      };
      const sorted = b.works.map((x, n) => ({ x, n })).sort((p, q) => rank(p.x) - rank(q.x) || p.n - q.n).map((p) => p.x);
      const lead = [...b.works].sort((p, q) => q.w.weight - p.w.weight);
      const targets = cite(lead.flatMap((x) => x.w.slots.map((s) => s.groupId ?? s.bodyArea ?? (s.quality || s.include?.loadType || "")))).filter(Boolean).slice(0, TITLE_TARGETS);
      const label = b.family === "lift" ? "Strength" : b.family === "mobility" ? "Mobility" : b.family === "run" ? "Run" : b.family === "swim" ? "Swim" : "Cardio";
      const items = [...b.warms.map((x) => x.item), ...sorted.map((x) => x.item)];
      return {
        sessionId: null,
        date: b.date!,
        type,
        title: targets.length ? `${label}: ${targets.join(", ").replace(/_/g, " ")}` : label,
        items,
        reason: {
          text: `${label} session built from your goals${injured.length ? " and rehab stage" : ""}${phase ? `; ${phase.name}` : ""}.`,
          recordIds: cite([...(rule ? [rule.id] : []), ...(per ? [per.id] : [])]),
          findingIds: cite(b.works.flatMap((x) => x.w.slots.flatMap((s) => s.findingIds))),
        },
      };
    });

  const all = sessions.flatMap((s) => s.items.flatMap((i) => i.reason.recordIds)).concat(sessions.flatMap((s) => s.reason.recordIds));
  const draftProposal: PlanProposal = {
    scope: "week",
    changes: sessions.map((after) => ({ before: null, after })),
    recordIds: cite(all),
    findingIds: cite((input.findings ?? []).map((f) => f.id)),
    recordVersion: input.recordVersion,
    source: "rules",
    model: null,
  };

  // ---- 5. the same validator every proposal goes through; what it removes is parked with its reason ----
  const known = [
    ...records.goals.map((g) => g.id),
    ...[pr?.id, per?.id, records.lightSession?.id, records.retestRuleId].filter((x): x is string => !!x),
    ...(input.findings ?? []).flatMap((f) => (f.ruleId ? [f.ruleId] : [])),
  ];
  const asked = unservable.size ? v.rehabStages.map((st) => ({ ...st, include: st.include.map((inc) => (unservable.has(inc) ? { ...inc, protected: false } : inc)) })) : v.rehabStages;
  const checked = validate(draftProposal, ctx, { ...v, rehabStages: asked, otherRecordIds: cite([...(v.otherRecordIds ?? []), ...known]) }, "auto");
  const kept = new Set(checked.proposal.changes.flatMap((c) => c.after?.items.map((i) => `${c.after!.date}|${i.exerciseId}`) ?? []));
  for (const s of sessions)
    for (const i of s.items) {
      if (kept.has(`${s.date}|${i.exerciseId}`) || i.reason.recordIds.length === 0) continue;
      const why = checked.repairs.find((r) => r.message.includes(i.exerciseId) || r.message.includes(s.title))?.message;
      parked.push({ label: i.exerciseId, reason: `Not everything fit: ${why ?? "the checks removed it to stay within your limits"}`, recordIds: i.reason.recordIds });
    }

  const blocked = checked.verdict === "blocked";
  return {
    proposal: blocked ? { ...checked.proposal, changes: [], recordIds: [], findingIds: [] } : checked.proposal,
    verdict: checked.verdict,
    issues: checked.issues,
    repairs: checked.repairs,
    parked,
    gaps,
  };
}
