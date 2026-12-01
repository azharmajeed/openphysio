import { allRecords } from "@openphysio/knowledge";

/** The records adaptation, the pain monitor and points read (D-23). Drafts included while the content is under review. */
export const painModel = allRecords.painModels[0]!;
export const progression = allRecords.progressionRules[0]!;
export const retestRule = allRecords.retestRules[0]!;
export const loadLimits = allRecords.loadLimits;
