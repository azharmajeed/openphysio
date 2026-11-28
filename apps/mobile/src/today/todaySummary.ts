import type { PlayRules } from "@openphysio/core";
import { addDays } from "../lib/plan";
import type { State } from "../components/state";

type Session = { date: string; status: string; type: string };
type Play = { streak: { current: number }; thisWeek: { weekStart: string; done: number; planned: number; points: number } };

export type TodaySummary = {
  ring: { value: number; label: string; state?: State };
  streak: number;
  points: number;
  weekSessions: Session[];
};

/**
 * Tile values for Today. Ring state: good when the streak threshold is met or still reachable
 * with the sessions missed so far; watch when more were missed than the threshold allows.
 * Never stop (that colour is for pain and safety).
 */
export function todaySummary(play: Play, planned: readonly Session[], today: string, rules: PlayRules): TodaySummary {
  const { weekStart, done, planned: n, points } = play.thisWeek;
  const end = addDays(weekStart, 6);
  const weekSessions = planned.filter((s) => s.date >= weekStart && s.date <= end);
  const missed = weekSessions.filter((s) => s.date < today && s.status !== "done").length;
  const slack = n - Math.ceil(rules.streak.threshold * n - 1e-9);
  const state: State | undefined = n === 0 ? undefined : done >= n - slack || missed <= slack ? "good" : "watch";
  return { ring: { value: n ? done / n : 0, label: `${done} of ${n}`, state }, streak: play.streak.current, points, weekSessions };
}

type Entry = { event: string; points: number };
export type PointsGroup = { event: string; count: number; points: number };

/** One row per event with count and summed points, in order of first occurrence. */
export function groupLedger(entries: readonly Entry[]): PointsGroup[] {
  const groups = new Map<string, PointsGroup>();
  for (const e of entries) {
    const g = groups.get(e.event) ?? { event: e.event, count: 0, points: 0 };
    g.count++;
    g.points += e.points;
    groups.set(e.event, g);
  }
  return [...groups.values()];
}
