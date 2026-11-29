// Field parsers for the mic sheet: sides, test values, durations, relative dates. Every parser returns
// `uncertain: true` when it guessed, so the screen highlights the field; nothing is saved until confirmed.
import { DATE_UNITS, DURATION_UNITS, MONTHS, SIDE_WORDS, VAGUE_COUNTS } from "./units.ts";
import { tokenize, type Tok } from "./parse.ts";

export type SpokenSide = "left" | "right" | "both";
export interface Parsed<T> {
  value?: T;
  uncertain?: boolean;
}

const has = (words: readonly string[], toks: Tok[]) => toks.some((t) => typeof t === "string" && words.includes(t));

/** "left knee" -> left. "both" -> both. "left and right" without "both" is a guess: both, uncertain. */
export function parseSide(text: string): Parsed<SpokenSide> {
  const toks = tokenize(text);
  const l = has(SIDE_WORDS.left, toks);
  const r = has(SIDE_WORDS.right, toks);
  if (has(SIDE_WORDS.both, toks)) return { value: "both" };
  if (l && r) return { value: "both", uncertain: true };
  if (l) return { value: "left" };
  if (r) return { value: "right" };
  return {};
}

export interface TestValues {
  left?: number;
  right?: number;
  /** One number with no side. */
  single?: number;
}

/**
 * "14 left, 20 right" or "left 14 right 20" -> {left:14, right:20}. A lone number is `single`. Numbers and sides
 * that do not pair up (or a side said twice) are dropped and flagged.
 */
export function parseTestValues(text: string): Parsed<TestValues> {
  const toks = tokenize(text).filter((t) => typeof t === "number" || has([...SIDE_WORDS.left, ...SIDE_WORDS.right], [t]));
  const value: TestValues = {};
  const sideFirst = typeof toks[0] === "string";
  let uncertain = false;
  for (let i = 0; i < toks.length; i++) {
    const a = toks[i]!;
    const b = toks[i + 1];
    const [n, s] = sideFirst ? [b, a] : [a, b];
    if (typeof n === "number" && typeof s === "string") {
      if (value[s as "left" | "right"] !== undefined) uncertain = true;
      else value[s as "left" | "right"] = n;
      i++;
    } else if (typeof a === "number" && toks.length === 1) value.single = a;
    else uncertain = true;
  }
  return Object.keys(value).length ? { value, ...(uncertain && { uncertain }) } : uncertain ? { uncertain } : {};
}

const MAX_SECONDS = 3600;

/**
 * "forty seconds" -> 40, "1:30" -> 90, "two minutes" -> 120, "1.5 minutes" -> 90. A bare number is seconds,
 * flagged. "two minutes thirty": the trailing bare number is seconds, flagged.
 */
export function parseDuration(text: string): Parsed<number> {
  const clock = /(\d+):(\d{2})\b/.exec(text);
  if (clock) {
    const secs = Number(clock[1]) * 60 + Number(clock[2]);
    return secs > 0 && secs <= MAX_SECONDS && Number(clock[2]) < 60 ? { value: secs } : { uncertain: true };
  }
  const toks = tokenize(text);
  let total = 0;
  let unit = false;
  let uncertain = false;
  for (let i = 0; i < toks.length; i++) {
    const n = toks[i];
    if (typeof n !== "number") continue;
    const u = toks[i + 1];
    if (typeof u === "string" && u in DURATION_UNITS) {
      total += n * DURATION_UNITS[u]!;
      unit = true;
      i++;
    } else {
      total += n; // bare number: seconds
      uncertain = true;
    }
  }
  if (total === 0 && !unit && !uncertain) return {};
  total = Math.round(total * 100) / 100;
  if (!(total > 0 && total <= MAX_SECONDS)) return { uncertain: true };
  return { value: total, ...(uncertain && { uncertain }) };
}

export interface RelativeDate {
  /** YYYY-MM-DD, or YYYY-MM when precision is "month". */
  date: string;
  precision: "day" | "month";
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * "yesterday", "two weeks ago", "in March", "last month" -> a date relative to `now` (always in the past or
 * today: these describe when something happened). A month alone means its most recent occurrence. "a couple of",
 * "a few", "last week/month/year" are guesses and flagged.
 */
export function parseRelativeDate(text: string, now: Date = new Date()): Parsed<RelativeDate> {
  const toks = tokenize(text);
  const day = (offset: number, uncertain = false): Parsed<RelativeDate> => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    return { value: { date: ymd(d), precision: "day" }, ...(uncertain && { uncertain }) };
  };
  if (has(["today", "tonight"], toks)) return day(0);
  if (has(["yesterday"], toks)) return day(-1);

  const ago = toks.indexOf("ago");
  if (ago > 0) {
    const unit = DATE_UNITS[toks[ago - 1] as string];
    const q = toks[ago - 2];
    // "a couple of weeks ago": the count word sits before "of"
    const count = typeof q === "number" ? q : (toks.slice(0, ago - 1).map((t) => VAGUE_COUNTS[t as string]).find((v) => v !== undefined) ?? (has(["a", "an"], [q as Tok]) ? 1 : undefined));
    if (unit && count !== undefined) {
      const vague = typeof q !== "number" && !has(["a", "an"], [q as Tok]);
      if (unit === "day") return day(-count, vague);
      if (unit === "week") return day(-7 * count, vague);
      const d = new Date(now.getFullYear() - (unit === "year" ? count : 0), now.getMonth() - (unit === "month" ? count : 0), now.getDate());
      return { value: { date: ymd(d), precision: "day" }, ...(vague && { uncertain: true }) };
    }
    return { uncertain: true };
  }

  const m = toks.findIndex((t) => typeof t === "string" && MONTHS.includes(t as (typeof MONTHS)[number]));
  if (m >= 0) {
    const month = MONTHS.indexOf(toks[m] as (typeof MONTHS)[number]);
    const y = toks[m + 1];
    const year = typeof y === "number" && y >= 1900 && y <= 2100 ? y : month <= now.getMonth() ? now.getFullYear() : now.getFullYear() - 1;
    return { value: { date: `${year}-${pad(month + 1)}`, precision: "month" } };
  }

  const last = toks.indexOf("last");
  if (last >= 0) {
    const unit = DATE_UNITS[toks[last + 1] as string];
    if (unit === "week") return day(-7, true);
    if (unit === "month") return { value: { date: ymd(new Date(now.getFullYear(), now.getMonth() - 1, now.getDate())), precision: "day" }, uncertain: true };
    if (unit === "year") return { value: { date: ymd(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())), precision: "day" }, uncertain: true };
  }
  return {};
}
