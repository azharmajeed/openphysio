import { allRecords, type KnowledgeData, type Scope } from "@openphysio/knowledge";
import { createHash } from "node:crypto";

// Record selection by scope keys (TP-005 5.4): no embeddings. A record is sent when every scope key it names
// holds in the person's situation; a key it leaves out means "any". Which records apply stays a knowledge question.

/** What is true of the person, as the values each scope key may take. */
export type Situation = {
  goalIds: string[];
  quality: Set<string>;
  muscleGroupId: Set<string>;
  modality: Set<string>;
  bodyArea: Set<string>;
  injuryType: Set<string>;
  stageId: Set<string>;
  ageBand: string | null;
  experience: string | null;
  injured: boolean;
  findingRuleIds: string[];
};

/** Keys that describe a record's own subject, not the person (a session type, a test, a reference sex). */
const OPEN_KEYS = new Set(["sessionType", "testId", "sex"]);

export function matches(scope: Scope, s: Situation): boolean {
  return (Object.entries(scope) as [keyof Scope, unknown][]).every(([k, v]) => {
    if (v === undefined || OPEN_KEYS.has(k)) return true;
    if (k === "injured") return v === s.injured;
    if (k === "ageBand") return s.ageBand === null || v === s.ageBand;
    if (k === "experience") return s.experience === null || v === s.experience;
    if (k === "goalId") return s.goalIds.includes(v as string);
    const set = s[k as "quality" | "muscleGroupId" | "modality" | "bodyArea" | "injuryType" | "stageId"];
    return set?.has(v as string) ?? true;
  });
}

type Rec = { id: string; review?: unknown; sourceIds?: unknown };
/** The record as the model reads it: without review state and source ids (tokens, and nothing it can use). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const compact = <T extends Rec>({ review: _r, sourceIds: _s, ...rest }: T) => rest;

export type Selection = Record<string, Record<string, unknown>[]>;

/** `doseIds`: dose records the composer's selection picks for the exercises in scope; sent even when their scope names more than the person's needs (a muscle group an exercise trains). */
export function selectRecords(s: Situation, d: KnowledgeData = allRecords, doseIds: ReadonlySet<string> = new Set()): { records: Selection; ids: string[] } {
  const scoped = <T extends Rec & { scope: Scope }>(xs: T[]) => xs.filter((r) => matches(r.scope, s)).map(compact);
  const records: Selection = {
    goals: d.goals.filter((g) => s.goalIds.includes(g.id)).map(compact),
    findingRules: d.findingRules.filter((r) => s.findingRuleIds.includes(r.id)).map(compact),
    rehabStages: d.rehabStages.filter((r) => matches({ ...r.scope, stageId: r.id }, s)).map(compact),
    doseGuidelines: d.doseGuidelines.filter((r) => matches(r.scope, s) || doseIds.has(r.id)).map(compact),
    progressionRules: scoped(d.progressionRules),
    sessionRules: scoped(d.sessionRules),
    loadLimits: scoped(d.loadLimits),
    painModels: scoped(d.painModels),
    retestRules: scoped(d.retestRules),
  };
  return { records, ids: Object.values(records).flatMap((xs) => xs.map((r) => String(r.id))) };
}

let version: string | undefined;
/** Identifies the knowledge the proposal was drafted against: a hash of every record. */
export const recordVersion = () =>
  (version ??= createHash("sha256").update(JSON.stringify(allRecords)).digest("hex").slice(0, 12));
