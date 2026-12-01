// core's validator takes knowledge records through structural types, because core cannot import this package.
// These checks keep the two in step: the real record types must be assignable, and core's scope matching must
// agree with `select`.
import { pick, validate, type ValidatorRecords } from "@openphysio/core";
import { describe, expect, test } from "vitest";
import { fixture } from "./fixture.test-data.ts";
import { select } from "./select.ts";
import type { DoseGuideline, KnowledgeData, LoadLimit, RehabStage, SessionRule } from "./types.ts";

// core reads only the `session` kind of SessionRule
const sessionOnly = (l: SessionRule[]) => l.filter((r): r is Extract<SessionRule, { kind: "session" }> => r.kind === "session");

const asRecords = (d: KnowledgeData): ValidatorRecords => ({
  doseGuidelines: d.doseGuidelines,
  loadLimits: d.loadLimits,
  sessionRules: sessionOnly(d.sessionRules),
  rehabStages: d.rehabStages,
  otherRecordIds: d.goals.map((g) => g.id),
});

describe("validator records", () => {
  test("knowledge types are assignable to core's structural types", () => {
    // compile-time: each assignment fails typecheck if a field drifts
    const records: ValidatorRecords = asRecords(fixture());
    const _d: ValidatorRecords["doseGuidelines"] = [] as DoseGuideline[];
    const _l: ValidatorRecords["loadLimits"] = [] as LoadLimit[];
    const _s: ValidatorRecords["sessionRules"] = [] as Extract<SessionRule, { kind: "session" }>[];
    const _r: ValidatorRecords["rehabStages"] = [] as RehabStage[];
    void [_d, _l, _s, _r];
    expect(typeof validate).toBe("function");
    expect(records.loadLimits.length).toBe(fixture().loadLimits.length);
  });

  test("core's pick agrees with knowledge select", () => {
    const d = fixture();
    const base = { sets: { min: 1, max: 3 }, work: { reps: { min: 5, max: 8 } }, intensity: { kind: "rpe" as const, range: { min: 5, max: 7 } }, sessionsPerWeek: { min: 1, max: 3 }, sourceIds: ["src-test"], grade: "C" as const, review: { state: "draft" as const } };
    d.doseGuidelines = [
      { id: "b-general", scope: {}, ...base },
      { id: "a-strength", scope: { modality: "strength" }, ...base },
      { id: "c-quads", scope: { modality: "strength", muscleGroupId: "quads" }, ...base },
      { id: "d-quads-injured", scope: { modality: "strength", muscleGroupId: "quads", injured: true }, ...base },
    ];
    const queries = [{}, { modality: "strength" as const }, { modality: "strength" as const, muscleGroupId: "quads" }, { modality: "strength" as const, muscleGroupId: "quads", injured: true }, { modality: "run" as const }];
    for (const q of queries) expect(pick(d.doseGuidelines, q)?.id).toBe(select("doseGuidelines", q, d).record?.id);
  });
});
