import { expect, test } from "vitest";
import {
  Finding,
  PlanProposal,
  Routine,
  TestResult,
  ValidatorVerdict,
  toStrictJsonSchema,
} from "./index.ts";

// Keywords OpenRouter strict mode (OpenAI-style structured outputs) accepts for these shapes.
const ALLOWED = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "enum",
  "anyOf",
  "description",
]);

function walk(node: unknown, path: string, bad: string[]) {
  if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`, bad));
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) {
    if (k === "properties")
      for (const [pk, pv] of Object.entries(v as object)) walk(pv, `${path}.${pk}`, bad);
    else {
      if (!ALLOWED.has(k)) bad.push(`${path}.${k}`);
      walk(v, `${path}.${k}`, bad);
    }
  }
  if (o.type === "object") {
    if (o.additionalProperties !== false) bad.push(`${path} additionalProperties`);
    const props = Object.keys((o.properties ?? {}) as object).sort();
    expect([...((o.required as string[]) ?? [])].sort(), `${path} all required`).toEqual(props);
  }
}

test.each([
  ["PlanProposal", PlanProposal],
  ["ValidatorVerdict", ValidatorVerdict],
  ["Routine", Routine],
  ["TestResult", TestResult],
  ["Finding", Finding],
])("%s JSON Schema uses only strict-mode keywords", (name, schema) => {
  const bad: string[] = [];
  const js = toStrictJsonSchema(schema);
  expect(js).not.toHaveProperty("$schema");
  walk(js, name, bad);
  expect(bad).toEqual([]);
});

const reason = { text: "why", recordIds: ["dose.squat"], findingIds: [] };
const session = {
  sessionId: null,
  date: "2026-02-01",
  type: "gym",
  title: "Lower",
  reason,
  items: [
    {
      exerciseId: "goblet_squat",
      sets: 3,
      amount: 8,
      unit: "reps",
      restSec: 90,
      notes: null,
      reason,
    },
  ],
};

test("a proposal parses and a bad one is rejected", () => {
  const p = {
    scope: "day",
    changes: [{ before: null, after: session }],
    recordIds: ["dose.squat"],
    findingIds: [],
    recordVersion: "1",
    source: "rules",
    model: null,
  };
  expect(PlanProposal.parse(p)).toEqual(p);
  expect(PlanProposal.safeParse({ ...p, source: "legacy" }).success).toBe(false);
  expect(ValidatorVerdict.safeParse({ verdict: "maybe", issues: [], repairs: [] }).success).toBe(
    false,
  );
});
