import { expect, test } from "vitest";
import { groupLedger, todaySummary } from "./todaySummary.ts";

const rules = { streak: { threshold: 0.8 } } as never;
const s = (date: string, status = "planned") => ({ date, status, type: "gym" });
const play = (done: number, planned: number) => ({ streak: { current: 2 }, thisWeek: { weekStart: "2026-11-23", done, planned, points: 30 } });
const week = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"];

test("on track: nothing missed", () => {
  const r = todaySummary(play(1, 5), week.map((d, i) => s(d, i ? "planned" : "done")), "2026-11-24", rules);
  expect(r.ring).toEqual({ value: 0.2, label: "1 of 5", state: "good" });
  expect([r.streak, r.points, r.weekSessions.length]).toEqual([2, 30, 5]);
});

test("watch: missed more than the threshold allows (5 planned, 1 may slip)", () => {
  const r = todaySummary(play(1, 5), week.map((d, i) => s(d, i === 0 ? "done" : "planned")), "2026-11-26", rules);
  expect(r.ring.state).toBe("watch");
});

test("good once threshold met; no plan gives no state; other weeks excluded", () => {
  expect(todaySummary(play(4, 5), week.map((d) => s(d)), "2026-11-28", rules).ring.state).toBe("good");
  const e = todaySummary(play(0, 0), [s("2026-12-01")], "2026-11-24", rules);
  expect(e.ring).toEqual({ value: 0, label: "0 of 0", state: undefined });
  expect(e.weekSessions).toEqual([]);
});

test("groupLedger sums per event in first-seen order", () => {
  const e = (event: string, points: number) => ({ event, points });
  expect(groupLedger([e("plannedSessionCompleted", 10), e("setLogged", 1), e("setLogged", 1), e("painCheckAnswered", 2), e("setLogged", 1)])).toEqual([
    { event: "plannedSessionCompleted", count: 1, points: 10 },
    { event: "setLogged", count: 3, points: 3 },
    { event: "painCheckAnswered", count: 1, points: 2 },
  ]);
  expect(groupLedger([])).toEqual([]);
});
