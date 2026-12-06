import { BODY_AREAS, parseDuration, parseRelativeDate, parseSet, parseSide } from "@openphysio/core";
import type { Heard } from "./interpret";

const LOAD_UNIT = /\b(?:kg|kgs|kilos?|kilograms?|lbs?|pounds?)\b/i;
const LOAD_PHRASE = /\S+\s+(?:kg|kgs|kilos?|kilograms?|lbs?|pounds?)\b|\brpe\s+\S+/gi;

export interface LastSet {
  reps: number;
  loadKg: number;
  durationS: number;
  rpe: number | null;
}

/** On-phone parser for the set-log schema. "Same again" repeats `last`; a load said without a unit is flagged. */
export const setLogParser =
  (o: { timed: boolean; last?: LastSet }) =>
  (text: string): Heard => {
    const p = parseSet(text);
    if (p.same) {
      if (!o.last) return { fields: {}, uncertain: [] };
      const { reps, loadKg, durationS, rpe } = o.last;
      return { fields: { ...(o.timed ? { durationS } : { reps }), loadKg, ...(rpe !== null && { rpe }) }, uncertain: [] };
    }
    const fields: Heard["fields"] = {};
    const uncertain: string[] = [];
    if (p.loadKg !== undefined) {
      fields.loadKg = p.loadKg;
      if (!LOAD_UNIT.test(text)) uncertain.push("loadKg");
    }
    if (p.rpe !== undefined) fields.rpe = p.rpe;
    if (o.timed) {
      const d = parseDuration(text.replace(LOAD_PHRASE, " "));
      if (d.value !== undefined) fields.durationS = d.value;
      if (d.uncertain && d.value !== undefined) uncertain.push("durationS");
    } else if (p.reps !== undefined) fields.reps = p.reps;
    return { fields, uncertain };
  };

/** On-phone parser for the injury schema: area and side by name, onset from a spoken date, the rest kept as the note. */
export function injuryParser(text: string, now: Date = new Date()): Heard {
  const lower = text.toLowerCase();
  const fields: Heard["fields"] = {};
  const uncertain: string[] = [];
  const areas = BODY_AREAS.filter((a) => lower.includes(a.replace("_", " ")));
  if (areas.length) {
    fields.bodyArea = areas[0];
    if (areas.length > 1) uncertain.push("bodyArea");
  }
  const side = parseSide(text);
  if (side.value) {
    fields.side = side.value;
    if (side.uncertain) uncertain.push("side");
  }
  const onset = parseRelativeDate(text, now);
  if (onset.value) {
    fields.onset = onset.value.date;
    if (onset.uncertain) uncertain.push("onset");
  }
  if (text.trim()) fields.note = text.trim();
  return { fields, uncertain };
}
