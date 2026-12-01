import { detectRedFlag as detect } from "@openphysio/core";
import { all } from "./data.ts";

const records = all.screeningItems.filter((s) => s.phrases?.length);
const negation = all.negationLists.flatMap((n) => n.words);
/** A negation word counts when it sits this many words or fewer before the symptom, in the same clause (v0.2 behaviour). */
const NEGATION_WINDOW = 4;

/** The stop reply: the advice every red-flag phrase record carries. */
export const RED_FLAG_REPLY = records[0]!.advice;

/** Core's check bound to the real screening phrases and negation words. */
export const detectRedFlag = (input: string): boolean => detect(input, records, negation, NEGATION_WINDOW);
