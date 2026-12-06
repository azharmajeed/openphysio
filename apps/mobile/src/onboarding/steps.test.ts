import { expect, test } from "vitest";
import { HISTORY_STEPS, QUESTIONS, redFlagRecordOf, resumeAt } from "./steps.ts";

const all = new Set(QUESTIONS.map((q) => q.id));

test("resume: open stop first, then first unanswered question, then first unfinished step, then summary", () => {
  expect(resumeAt({ lockedIds: ["x"], answered: new Set(), done: [] })).toEqual({ to: "stop", itemId: "x" });
  expect(resumeAt({ lockedIds: [], answered: new Set([QUESTIONS[0]!.id]), done: [] })).toEqual({ to: "screening" });
  expect(resumeAt({ lockedIds: [], answered: all, done: [] })).toEqual({ to: "history" });
  expect(resumeAt({ lockedIds: [], answered: all, done: HISTORY_STEPS.slice(0, 2) })).toEqual({ to: "history" });
  expect(resumeAt({ lockedIds: [], answered: all, done: [...HISTORY_STEPS] })).toEqual({ to: "summary" });
});

test("readiness questions come before red flags", () => {
  const firstFlag = QUESTIONS.findIndex((q) => q.kind === "red-flag");
  expect(QUESTIONS.slice(0, firstFlag).every((q) => q.kind === "readiness")).toBe(true);
  expect(QUESTIONS.slice(firstFlag).every((q) => q.kind === "red-flag")).toBe(true);
});

test("a typed red-flag phrase names its record; a negated one does not", () => {
  expect(redFlagRecordOf("it started when I had chest pain on a run")?.id).toBe("screen-rf-chest-pain");
  expect(redFlagRecordOf("I have no chest pain")).toBeUndefined();
  expect(redFlagRecordOf("my left knee aches after running")).toBeUndefined();
});
