import { exerciseFacts, getLibraryExercise, type LibraryExercise } from "@openphysio/catalog";
import { normaliseExperience, planningContext, selectDose, validate, type BodyArea, type PlanProposal, type ProposalItem } from "@openphysio/core";
import { allRecords, composeRecords, type Grade } from "@openphysio/knowledge";
import type { Injury, Profile } from "../profile/db";
import { today } from "../profile/model";
import { rolesOf } from "./model";

export type Chip = { id: string; grade?: Grade; review: "draft" | "source-checked" | "clinician-reviewed"; label: string; detail: string };

const facts = exerciseFacts();
const records = composeRecords();
const shortLabel = (citation: string, year: number) => `${citation.split(/[,.]/)[0]?.trim() ?? "Source"} ${year}`;

/** A source chip from a source id; a rejected record shows as draft. */
export function chip(sourceId: string, grade: Grade | undefined, review: string): Chip | undefined {
  const s = allRecords.sources.find((x) => x.id === sourceId);
  return s && { id: s.id, grade: grade ?? s.grade, review: review === "rejected" ? "draft" : (review as Chip["review"]), label: shortLabel(s.citation, s.year), detail: s.citation };
}
const uniq = (list: (Chip | undefined)[]) => [...new Map(list.flatMap((c) => (c ? [[c.id, c] as const] : []))).values()];

/** Coaching conventions have no source record: shown as grade C, not reviewed. */
export const CONVENTION: Chip = { id: "convention", grade: "C", review: "draft", label: "Coaching convention", detail: "A common coaching convention, not a studied claim." };

export type Detail = {
  exercise: LibraryExercise;
  purpose?: { text: string; chips: Chip[] };
  primary: string[];
  secondary: string[];
  cues: string[];
  mistakes: { description: string; fix?: string }[];
  /** Sources for cues and mistakes. */
  sources: Chip[];
  easier?: LibraryExercise;
  harder?: LibraryExercise;
  /** "What usually works": the dose record the composer and validator would use. Absent when no record gives one. */
  dose?: { sets: number; amount: number; unit: LibraryExercise["unit"]; restSec?: number; draft: boolean; chips: Chip[] };
};

/** Everything the page shows for one exercise, from the catalogue and knowledge records. */
export function detailFor(id: string, o: { injured?: boolean; experience?: string | null } = {}): Detail | undefined {
  const exercise = getLibraryExercise(id);
  if (!exercise) return undefined;
  const cueRecs = allRecords.cues.filter((c) => c.exerciseId === id);
  const faults = allRecords.faults.filter((f) => f.exerciseId === id);
  const claim = allRecords.claims.find((c) => c.id === `claim-purpose-${id}`);
  const roles = rolesOf(id);
  const exp = normaliseExperience(o.experience ?? null);
  const d = selectDose(facts.find((f) => f.id === id)!, records.validator, { base: { injured: !!o.injured, ...(exp ? { experience: exp } : {}) } });
  const doseRecs = allRecords.doseGuidelines.filter((r) => d?.ids.includes(r.id));
  return {
    exercise,
    ...(claim && { purpose: { text: claim.text, chips: uniq([chip(claim.sourceId, claim.grade, claim.review.state)]) } }),
    primary: [...new Set([...exercise.primaryMuscles.filter((m) => m !== "cardio"), ...roles.primary])],
    secondary: roles.secondary.filter((m) => !exercise.primaryMuscles.includes(m)),
    cues: cueRecs.length ? cueRecs.map((c) => c.text) : exercise.cues,
    mistakes: faults.map((f) => ({ description: f.description, fix: allRecords.cues.find((c) => c.id === f.cueId)?.text })),
    sources: cueRecs.length || faults.length ? uniq([...cueRecs.map((c) => chip(c.sourceId, undefined, c.review.state)), ...faults.map((f) => chip(f.sourceId, undefined, f.review.state))]) : [CONVENTION],
    easier: getLibraryExercise(exercise.regressionId ?? ""),
    harder: getLibraryExercise(exercise.progressionId ?? ""),
    ...(d && {
      dose: {
        sets: d.sets.min,
        amount: d.amount.min,
        unit: exercise.unit,
        restSec: d.restSec?.min,
        draft: doseRecs.some((r) => r.review.state === "draft"),
        chips: uniq(doseRecs.flatMap((r) => r.sourceIds.map((s) => chip(s, r.grade, r.review.state)))),
      },
    }),
  };
}

/** The validator in routine mode over a list of exercises: cautions and safer swaps in `issues`, `blocked` only for red flags. */
export function routineVerdict(items: ProposalItem[], injuries: readonly Injury[], profile: Profile) {
  const now = Date.now();
  const ctx = planningContext({ profile, injuries, planned: [], history: { runs: [], plyoContacts: [], hardSetsByMuscle: {} }, exercises: facts }, records.validator, now, today(now));
  const proposal: PlanProposal = {
    scope: "day",
    changes: [{ before: null, after: { sessionId: null, date: today(now), type: (facts.find((f) => f.id === items[0]?.exerciseId)?.sessionTypes[0] ?? "upper_strength") as never, title: "Routine", items, reason: { text: "routine", recordIds: [], findingIds: [] } } }],
    recordIds: [],
    findingIds: [],
    recordVersion: "routine",
    source: "auto",
    model: null,
  };
  return validate(proposal, ctx, records.validator, "routine");
}

export type Caution = { areas: BodyArea[]; reason: string; chips: Chip[]; swap?: LibraryExercise };

/**
 * Caution band for an exercise, only when an active injury conflicts with it. The validator in routine mode decides
 * (same rule as the plan: caution plus a safer swap, never a block); this reads its verdict.
 */
export function cautionFor(id: string, injuries: readonly Injury[], profile: Profile): Caution | undefined {
  const ex = facts.find((f) => f.id === id);
  const active = injuries.filter((i) => i.status !== "resolved" && i.deletedAt == null);
  if (!ex || active.length === 0) return undefined;
  const dose = selectDose(ex, records.validator, { base: { injured: true } });
  const item: ProposalItem = { exerciseId: id, sets: dose?.sets.min ?? 1, amount: dose?.amount.min ?? 1, unit: ex.unit, restSec: dose?.restSec?.min ?? 0, notes: null, reason: { text: "routine", recordIds: [], findingIds: [] } };
  const issue = routineVerdict([item], injuries, profile).issues.find((i) => i.message.startsWith(`${id} conflicts with an active injury`));
  if (!issue) return undefined;
  const stage = allRecords.rehabStages.find((s) => s.id === issue.recordId);
  const areas = [...new Set(active.filter((i) => ex.loads.includes(i.bodyArea) || ex.avoidIf.some((a) => (i.avoidAreas as string[]).includes(a))).map((i) => i.bodyArea))];
  // ponytail: the validator reports the swap in its message text; read it there until it returns structured swaps
  const swapId = /Safer swap: ([^\s]+)\.$/.exec(issue.message)?.[1];
  return {
    areas,
    reason: stage ? `${stage.name}: ${stage.aim}` : "This exercise loads an area you are protecting.",
    chips: stage ? uniq(stage.sourceIds.map((s) => chip(s, stage.grade, stage.review.state))) : [],
    swap: getLibraryExercise(swapId ?? ""),
  };
}
