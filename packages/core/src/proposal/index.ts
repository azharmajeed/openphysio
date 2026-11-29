import { z } from "zod";
import {
  FINDING_SOURCES,
  FINDING_STATUSES,
  PLAN_SOURCES,
  SIDES,
  WORKOUT_TYPES,
} from "../types/enums.ts";

// One definition gives the TS types and the JSON Schema sent to OpenRouter strict mode (TP-005 5.1).
// Strict-mode friendly: no optional keys (use nullable), no defaults, no min/max/format keywords.

const ids = z.array(z.string());
const UNITS = ["reps", "seconds", "meters", "minutes"] as const;

/** Why something is in the plan: the knowledge records it rests on and the findings it serves. */
export const Reason = z.object({ text: z.string(), recordIds: ids, findingIds: ids });
export type Reason = z.infer<typeof Reason>;

export const ProposalItem = z.object({
  exerciseId: z.string(),
  sets: z.number(),
  amount: z.number(),
  unit: z.enum(UNITS),
  restSec: z.number(),
  notes: z.string().nullable(),
  reason: Reason,
});
export type ProposalItem = z.infer<typeof ProposalItem>;

export const ProposalSession = z.object({
  /** Existing planned_session id; null for a new session. */
  sessionId: z.string().nullable(),
  date: z.string(),
  type: z.enum(WORKOUT_TYPES),
  title: z.string(),
  items: z.array(ProposalItem),
  reason: Reason,
});
export type ProposalSession = z.infer<typeof ProposalSession>;

/** before null = session added; after null = session removed. */
export const ProposalChange = z.object({
  before: ProposalSession.nullable(),
  after: ProposalSession.nullable(),
});
export type ProposalChange = z.infer<typeof ProposalChange>;

export const PlanProposal = z.object({
  scope: z.enum(["outline", "week", "day", "session"]),
  changes: z.array(ProposalChange),
  recordIds: ids,
  findingIds: ids,
  recordVersion: z.string(),
  source: z.enum(
    PLAN_SOURCES.filter((s) => s !== "legacy") as ["auto", "rules", "manual", "chat", "routine"],
  ),
  model: z.string().nullable(),
});
export type PlanProposal = z.infer<typeof PlanProposal>;

const Note = z.object({ recordId: z.string(), message: z.string() });

export const ValidatorVerdict = z.object({
  verdict: z.enum(["passed", "repaired", "blocked"]),
  issues: z.array(Note),
  repairs: z.array(Note),
});
export type ValidatorVerdict = z.infer<typeof ValidatorVerdict>;

export const Routine = z.object({
  name: z.string(),
  items: z.array(ProposalItem.omit({ notes: true, reason: true })),
});
export type Routine = z.infer<typeof Routine>;

export const TestResult = z.object({
  testId: z.string(),
  side: z.enum(SIDES).nullable(),
  value: z.number().nullable(),
  unit: z.string().nullable(),
  methodId: z.string().nullable(),
  confidence: z.number().nullable(),
  painDuring: z.number().nullable(),
  skippedReason: z.string().nullable(),
});
export type TestResult = z.infer<typeof TestResult>;

export const Finding = z.object({
  ruleId: z.string(),
  status: z.enum(FINDING_STATUSES),
  source: z.enum(FINDING_SOURCES),
});
export type Finding = z.infer<typeof Finding>;

/** JSON Schema for OpenRouter `response_format` strict mode. */
export const toStrictJsonSchema = (schema: z.ZodType) => {
  const js = z.toJSONSchema(schema) as Record<string, unknown>;
  delete js.$schema;
  return js;
};
