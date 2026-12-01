import { expect, test } from "vitest";
import { sessionPoints, whyHow } from "./whyHow.ts";

test("whyHow reads muscles, purpose, at most 3 cues, 2 mistakes and a draft-labelled source", () => {
  const w = whyHow("bodyweight_squat");
  expect(w.primary.length).toBeGreaterThan(0);
  expect(w.purpose).toBeTruthy();
  expect(w.cues.length).toBeGreaterThan(0);
  expect(w.cues.length).toBeLessThanOrEqual(3);
  expect(w.mistakes.length).toBeLessThanOrEqual(2);
  expect(w.sources.length).toBeGreaterThan(0);
});

test("whyHow for an unknown exercise is empty, not an error", () => {
  expect(whyHow("nope")).toMatchObject({ primary: [], secondary: [], cues: [], mistakes: [], sources: [] });
});

test("sessionPoints counts this workout's rows, its completion and nothing else", () => {
  const entries = [
    { refId: "w1:squat:0", points: 1 },
    { refId: "p1", points: 5 },
    { refId: "w2:squat:0", points: 1 },
    { refId: "p2", points: 5 },
  ];
  expect(sessionPoints(entries, { id: "w1", plannedSessionId: "p1" }, "2026-01-01")).toBe(6);
  expect(sessionPoints([{ refId: "2026-01-01", points: 3 }, { refId: "w9:x:0", points: 1 }], { id: "w1" }, "2026-01-01")).toBe(3);
});
