import { expect, test } from "vitest";
import { parseDuration, parseRelativeDate, parseSide, parseTestValues } from "./fields.ts";

test.each([
  ["my left knee", { value: "left" }],
  ["right shoulder", { value: "right" }],
  ["both sides", { value: "both" }],
  ["left and right", { value: "both", uncertain: true }],
  ["hello", {}],
])("side: %s", (t, want) => expect(parseSide(t)).toEqual(want));

test.each([
  ["14 left, 20 right", { value: { left: 14, right: 20 } }],
  ["left 14 right 20", { value: { left: 14, right: 20 } }],
  ["twelve right fifteen left", { value: { left: 15, right: 12 } }],
  ["twenty five", { value: { single: 25 } }],
  ["14 left 20", { value: { left: 14 }, uncertain: true }],
  ["14 left 20 left", { value: { left: 14 }, uncertain: true }],
  ["hello", {}],
])("test values: %s", (t, want) => expect(parseTestValues(t)).toEqual(want));

test.each([
  ["forty seconds", { value: 40 }],
  ["1:30", { value: 90 }],
  ["two minutes", { value: 120 }],
  ["one point five minutes", { value: 90 }],
  ["1 minute 20 seconds", { value: 80 }],
  ["45", { value: 45, uncertain: true }],
  ["two minutes thirty", { value: 150, uncertain: true }],
  ["99:99", { uncertain: true }],
  ["ten hours", { uncertain: true }],
  ["hello", {}],
])("duration: %s", (t, want) => expect(parseDuration(t)).toEqual(want));

const now = new Date(2026, 10, 29); // 29 Nov 2026
test.each([
  ["yesterday", { value: { date: "2026-11-28", precision: "day" } }],
  ["two weeks ago", { value: { date: "2026-11-15", precision: "day" } }],
  ["three days ago", { value: { date: "2026-11-26", precision: "day" } }],
  ["a month ago", { value: { date: "2026-10-29", precision: "day" } }],
  ["2 years ago", { value: { date: "2024-11-29", precision: "day" } }],
  ["in March", { value: { date: "2026-03", precision: "month" } }],
  ["it started in December", { value: { date: "2025-12", precision: "month" } }],
  ["in March 2024", { value: { date: "2024-03", precision: "month" } }],
  ["a couple of weeks ago", { value: { date: "2026-11-15", precision: "day" }, uncertain: true }],
  ["last month", { value: { date: "2026-10-29", precision: "day" }, uncertain: true }],
  ["sometime ago", { uncertain: true }],
  ["hello", {}],
])("date: %s", (t, want) => expect(parseRelativeDate(t, now)).toEqual(want));
