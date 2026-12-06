import { all } from "./data.ts";
import { publish } from "./publish.ts";

export * from "./types.ts";
export { publish } from "./publish.ts";
export { repDetectionFor } from "./repdetection.ts";
export { select } from "./select.ts";
export { composeRecords, nutritionGoalOf } from "./planning.ts";
export type { ScopedType, Selection } from "./select.ts";
export { getSource, loadNotes, loadRedFlags, searchNotes } from "./notes.ts";
export type { Hit } from "./notes.ts";
export { RED_FLAG_REPLY, detectRedFlag } from "./redflags.ts";
export { validate, coverage, BODY_MAP_SLUGS, DOSE_WORDS } from "./validate.ts";

/** Everything, drafts included: for review tooling and tests only. */
export const allRecords = all;
/** What the app may show: source-checked or clinician-reviewed, with published references only. */
export const published = () => publish(all);
