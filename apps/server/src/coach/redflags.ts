// Red-flag check: core's logic bound to the knowledge records (screening phrases, negation words) in
// @openphysio/knowledge. Labels for the coach prompt still come from red-flags.json (no record field holds them).
import { loadRedFlags } from "@openphysio/knowledge";

export { RED_FLAG_REPLY, detectRedFlag } from "@openphysio/knowledge";

/** Symptom labels, for the coach prompt. */
export const RED_FLAG_LABELS = loadRedFlags().symptoms.map((s) => s.label);
