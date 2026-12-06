import { allRecords } from "@openphysio/knowledge";
import { describe, expect, test } from "vitest";
import type { ScreeningItem } from "@openphysio/knowledge";
import { clearanceProblem, confirmedIds, isStop, latestStopAt, lockedItems, needsShortCheck, screeningComplete, shortCheckItems, shortCheckResult, shortPrefill, textLockedIds } from "./planlock.ts";

const items = allRecords.screeningItems;
const stopAnswer = (i: (typeof items)[number]) => ("answer" in i.stopWhen ? i.stopWhen.answer : i.stopWhen.atLeast);
const other = (a: unknown) => (a === "yes" ? "no" : a === "no" ? "yes" : 0);

test("every stop answer locks planning; the lock has no mode input, so it holds in rules and AI mode alike", () => {
  expect(items.length).toBeGreaterThan(0);
  for (const i of items) {
    expect(isStop(i, stopAnswer(i))).toBe(true);
    expect(lockedItems(items, [{ itemId: i.id, answer: stopAnswer(i), at: 1 }], []).map((x) => x.id)).toEqual([i.id]);
    expect(lockedItems(items, [{ itemId: i.id, answer: other(stopAnswer(i)), at: 1 }], [])).toEqual([]);
  }
});

test("only a clearance after a non-stop re-answer unlocks; a later stop locks again", () => {
  const i = items[0]!;
  const stop = { itemId: i.id, answer: stopAnswer(i), at: 10 };
  const no = { itemId: i.id, answer: other(stopAnswer(i)), at: 20 };
  expect(lockedItems(items, [stop, no], [])).toHaveLength(1); // a "no" alone does not lift it
  expect(lockedItems(items, [stop, no], [{ itemId: i.id, at: 21, reAnswer: no.answer }])).toEqual([]);
  expect(lockedItems(items, [stop], [{ itemId: i.id, at: 21 }])).toHaveLength(1); // no re-answer recorded
  expect(lockedItems(items, [stop], [{ itemId: i.id, at: 21, reAnswer: stop.answer }])).toHaveLength(1); // re-answered yes
  expect(lockedItems(items, [stop, no, { ...stop, at: 30 }], [{ itemId: i.id, at: 21, reAnswer: no.answer }])).toHaveLength(1);
  const j = items[1]!;
  expect(lockedItems(items, [stop, { itemId: j.id, answer: stopAnswer(j), at: 11 }], [{ itemId: i.id, at: 21, reAnswer: no.answer }]).map((x) => x.id)).toEqual([j.id]);
});

test("clearance needs a real past date and who", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  expect(clearanceProblem("2026-12-03", "Dr Rao", now)).toBeNull();
  expect(clearanceProblem("2026-12-04", "Dr Rao", now)).toMatch(/future/);
  expect(clearanceProblem("2026-02-30", "Dr Rao", now)).toMatch(/YYYY/);
  expect(clearanceProblem("3 Dec", "Dr Rao", now)).toMatch(/YYYY/);
  expect(clearanceProblem("2026-12-03", "  ", now)).toMatch(/who/i);
});

test("clearance date can't be before the stop answer", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  const stopAt = Date.parse("2026-12-02T10:00:00Z");
  expect(clearanceProblem("2026-12-01", "Dr Rao", now, stopAt)).toMatch(/before/);
  expect(clearanceProblem("2026-12-02", "Dr Rao", now, stopAt)).toBeNull();
  expect(clearanceProblem("2026-12-03", "Dr Rao", now, stopAt)).toBeNull();
  const i = items[0]!;
  expect(latestStopAt(i, [{ itemId: i.id, answer: stopAnswer(i), at: 5 }, { itemId: i.id, answer: stopAnswer(i), at: 9 }, { itemId: i.id, answer: other(stopAnswer(i)), at: 12 }])).toBe(9);
});

test("a stop raised from typed text is lifted by a later 'no'; a tapped stop is not", () => {
  const i = items.find((x) => x.kind === "red-flag")!;
  const text = { itemId: i.id, answer: { answer: "yes", from: "text" }, at: 10 };
  const no = { itemId: i.id, answer: "no", at: 20 };
  expect(lockedItems(items, [text], []).map((x) => x.id)).toEqual([i.id]);
  expect([...textLockedIds(items, [text])]).toEqual([i.id]);
  expect(lockedItems(items, [text, no], [])).toEqual([]);
  expect(lockedItems(items, [text, { ...no, answer: "yes" }], [])).toHaveLength(1); // answering yes keeps it
  const tapped = { itemId: i.id, answer: "yes", at: 5 };
  expect(lockedItems(items, [tapped, text, no], [])).toHaveLength(1); // the earlier tapped stop still needs a clearance
});

describe("D-27 short check", () => {
  const short = shortCheckItems(items);

  test("selects by the knowledge flag, not by id", () => {
    expect(short.length).toBeGreaterThan(0);
    expect(short.every((i) => i.shortCheck === true)).toBe(true);
    const fake = [{ ...items[0]!, id: "x-flagged", shortCheck: true }, { ...items[1]!, id: "x-plain", shortCheck: undefined }] as ScreeningItem[];
    expect(shortCheckItems(fake).map((i) => i.id)).toEqual(["x-flagged"]);
  });

  test("skip-all saves nothing, stops nothing, and the check is not shown again: the plan is made", () => {
    const r = shortCheckResult(short, Object.fromEntries(short.map((i) => [i.id, "skip" as const])));
    expect(r).toEqual({ save: [], stopId: undefined });
    expect(shortCheckResult(short, {})).toEqual({ save: [], stopId: undefined });
    expect(lockedItems(items, [], [])).toEqual([]);
    expect(needsShortCheck({ seen: true, screened: false, hadPlan: false })).toBe(false);
  });

  test("a yes is saved as a screening answer and locks planning until clearance", () => {
    const i = short[0]!;
    const r = shortCheckResult(short, { [i.id]: "yes", [short[1]!.id]: "no" });
    expect(r.stopId).toBe(i.id);
    expect(r.save).toEqual([{ itemId: i.id, answer: { answer: "yes", from: "short" } }, { itemId: short[1]!.id, answer: { answer: "no", from: "short" } }]);
    expect(lockedItems(items, r.save.map((a) => ({ ...a, at: 1 })), []).map((x) => x.id)).toEqual([i.id]);
  });

  test("shown once, only before the first plan and while screening is not complete", () => {
    expect(needsShortCheck({ seen: false, screened: false, hadPlan: false })).toBe(true);
    expect(needsShortCheck({ seen: true, screened: false, hadPlan: false })).toBe(false);
    expect(needsShortCheck({ seen: false, screened: true, hadPlan: false })).toBe(false);
    expect(needsShortCheck({ seen: false, screened: false, hadPlan: true })).toBe(false);
  });

  test("a short-check 'no' is pre-filled in the full screening, can be changed, and a later 'yes' locks (the latest answer counts)", () => {
    const i = short[0]!;
    const no = { itemId: i.id, answer: { answer: "no", from: "short" }, at: 1 };
    expect(shortPrefill([no]).get(i.id)).toBe("no");
    expect(confirmedIds([no]).has(i.id)).toBe(false); // still asked in the full screening
    const yes = { itemId: i.id, answer: "yes", at: 2 };
    expect(lockedItems(items, [no, yes], []).map((x) => x.id)).toEqual([i.id]);
    expect(shortPrefill([no, yes]).has(i.id)).toBe(false);
    expect(confirmedIds([no, yes]).has(i.id)).toBe(true);
    expect(lockedItems(items, [no, { ...yes, answer: "no" }], [])).toEqual([]); // kept as no
  });

  test("short-check and typed-text answers alone do not complete the screening", () => {
    const answers = items.map((i, n) => ({ itemId: i.id, answer: n === 0 ? { answer: "no", from: "text" } : n === 1 ? { answer: "no", from: "short" } : "no", at: 1 }));
    expect(screeningComplete(items, confirmedIds(answers))).toBe(false);
    expect(screeningComplete(items, confirmedIds(answers.map((a) => ({ ...a, answer: "no" }))))).toBe(true);
  });

  test("the unscreened label shows until every screening question is answered", () => {
    expect(screeningComplete(items, new Set(short.map((i) => i.id)))).toBe(false); // the short check alone is not the full screening
    expect(screeningComplete(items, new Set(items.slice(1).map((i) => i.id)))).toBe(false);
    expect(screeningComplete(items, new Set(items.map((i) => i.id)))).toBe(true);
  });
});
