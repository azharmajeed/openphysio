import { DAYS_PER_WEEK, HOURS_PER_DAY, METERS_PER_KM, MINUTES_PER_HOUR, MS_PER_DAY, SECONDS_PER_MINUTE } from "../units.ts";
import type { AmountLike, ExerciseFacts, ScopeLike } from "./types.ts";

const keys = (s: ScopeLike) => Object.keys(s).filter((k) => s[k] !== undefined);

/**
 * Same rule as knowledge `select`: every key the record's scope names equals the query's; most keys wins;
 * ties go to the lowest id. Kept in step by a test in packages/knowledge.
 */
export function pick<T extends { id: string; scope: ScopeLike }>(list: readonly T[], query: ScopeLike): T | undefined {
  let best: T | undefined;
  let bestN = -1;
  for (const r of list) {
    const ks = keys(r.scope);
    if (!ks.every((k) => query[k] === r.scope[k])) continue;
    if (ks.length > bestN || (ks.length === bestN && r.id < best!.id)) {
      best = r;
      bestN = ks.length;
    }
  }
  return best;
}

export const toSeconds = (a: AmountLike): number =>
  a.unit === "minutes" ? a.min * SECONDS_PER_MINUTE : a.unit === "hours" ? a.min * MINUTES_PER_HOUR * SECONDS_PER_MINUTE : a.min;
/** Both ends of a time range, in seconds. */
export const secondsRange = (a: AmountLike) => {
  const f = toSeconds({ ...a, min: 1 });
  return { min: a.min * f, max: a.max * f };
};
export const metersRange = (a: AmountLike) => {
  const f = a.unit === "kilometers" ? METERS_PER_KM : 1;
  return { min: a.min * f, max: a.max * f };
};
/** A limit's amount in the metric's base unit (meters for distance, else as given). */
export const baseRange = (a: AmountLike) => (a.unit === "kilometers" || a.unit === "meters" ? metersRange(a) : a);
export const hoursOf = (a: AmountLike): number => {
  const s = secondsRange(a).min;
  return a.unit === "days" ? a.min * HOURS_PER_DAY : s / (MINUTES_PER_HOUR * SECONDS_PER_MINUTE);
};

/** Core's profile vocabulary (new, some, experienced) and knowledge's (beginner, intermediate, advanced): one mapping. */
const EXPERIENCE_ALIASES: Record<string, string> = { new: "beginner", some: "intermediate", experienced: "advanced" };
/** Knowledge's experience id for either vocabulary; anything else passes through. */
export const normaliseExperience = (e: string | null | undefined): string | null => (e ? (EXPERIENCE_ALIASES[e] ?? e) : null);

export const dayNum = (date: string) => Math.floor(Date.parse(date) / MS_PER_DAY);
export const dateOf = (n: number) => new Date(n * MS_PER_DAY).toISOString().split("T")[0]!;
export const weekdayOf = (date: string) => new Date(dayNum(date) * MS_PER_DAY).getUTCDay();
export const weekIndex = (date: string, anchor: string) => Math.floor((dayNum(date) - dayNum(anchor)) / DAYS_PER_WEEK);

export function modalityOf(ex: ExerciseFacts): string {
  if (ex.loadType === "plyometric" || ex.loadType === "isometric") return ex.loadType;
  if (ex.loadType === "stretch") return "mobility";
  if (ex.loadType === "cardio") return ex.sessionTypes.includes("swim") ? "swim" : "run";
  return "strength";
}

/** Stage in the order of a session: stretch and mobility, plyometric, cardio, isolation and core, else strength. */
export function stageOf(ex: ExerciseFacts): string {
  if (ex.loadType === "stretch" || ex.pattern === "mobility") return "mobility";
  if (ex.loadType === "plyometric") return "power";
  if (ex.loadType === "cardio") return "conditioning";
  if (ex.pattern === "isolation" || ex.pattern === "core") return "accessory";
  return "strength";
}
