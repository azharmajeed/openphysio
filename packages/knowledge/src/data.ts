// One import per data file. Files are registered up front so parallel K tasks only edit their own JSON.
// Owners (v0.2): K2a lower-limb, hip-trunk, lower; K2b upper-limb, neck-shoulder, upper; K3a exercise-muscles;
// K3b/K3c/K3d technique-lower/-upper/-trunk with cues and faults lower-body/upper-body/trunk; K5 video-segments.
import type { KnowledgeData, RedFlagData } from "./types.ts";
import sourcesGeneral from "../data/sources/general.json" with { type: "json" };
import sourcesAnatomyLower from "../data/sources/anatomy-lower.json" with { type: "json" };
import sourcesAnatomyUpper from "../data/sources/anatomy-upper.json" with { type: "json" };
import sourcesTechniqueLower from "../data/sources/technique-lower.json" with { type: "json" };
import sourcesTechniqueUpper from "../data/sources/technique-upper.json" with { type: "json" };
import sourcesTechniqueTrunk from "../data/sources/technique-trunk.json" with { type: "json" };
import musclesHipTrunk from "../data/muscles/hip-trunk.json" with { type: "json" };
import musclesLowerLimb from "../data/muscles/lower-limb.json" with { type: "json" };
import musclesUpperLimb from "../data/muscles/upper-limb.json" with { type: "json" };
import musclesNeckShoulder from "../data/muscles/neck-shoulder.json" with { type: "json" };
import muscleGroupsAll from "../data/muscle-groups/all.json" with { type: "json" };
import muscleGroupsLower from "../data/muscle-groups/lower.json" with { type: "json" };
import muscleGroupsUpper from "../data/muscle-groups/upper.json" with { type: "json" };
import exerciseMusclesLowerBody from "../data/exercise-muscles/lower-body.json" with { type: "json" };
import cuesLowerBody from "../data/cues/lower-body.json" with { type: "json" };
import cuesUpperBody from "../data/cues/upper-body.json" with { type: "json" };
import cuesTrunk from "../data/cues/trunk.json" with { type: "json" };
import faultsLowerBody from "../data/faults/lower-body.json" with { type: "json" };
import faultsUpperBody from "../data/faults/upper-body.json" with { type: "json" };
import faultsTrunk from "../data/faults/trunk.json" with { type: "json" };
import claimsHipTrunk from "../data/claims/hip-trunk.json" with { type: "json" };
import claimsLowerLimb from "../data/claims/lower-limb.json" with { type: "json" };
import claimsUpperLimb from "../data/claims/upper-limb.json" with { type: "json" };
import sourcesVideos from "../data/sources/videos.json" with { type: "json" };
import videoSegmentsAll from "../data/video-segments/all.json" with { type: "json" };
// v0.3 exercise library content (D-24): library additions, purpose claims, common mistakes.
import sourcesLibrary from "../data/sources/library.json" with { type: "json" };
import sourcesLibraryLower from "../data/sources/library-lower.json" with { type: "json" };
import sourcesLibraryUpper from "../data/sources/library-upper.json" with { type: "json" };
import sourcesLibraryTrunk from "../data/sources/library-trunk.json" with { type: "json" };
// Sources moved from the old catalogue registry (K20).
import sourcesEvidence from "../data/sources/evidence.json" with { type: "json" };
// Safety sources (K27).
import sourcesSafety from "../data/sources/safety.json" with { type: "json" };
// K24 planning-rule sources.
import sourcesRules from "../data/sources/rules.json" with { type: "json" };
import sourcesDosesUpperTrunk from "../data/sources/doses-upper-trunk.json" with { type: "json" };
import sourcesDosesLower from "../data/sources/doses-lower.json" with { type: "json" };
import sourcesRehabTrunkUpper from "../data/sources/rehab-trunk-upper.json" with { type: "json" };
import sourcesDosesModalities from "../data/sources/doses-modalities.json" with { type: "json" };
import sourcesDosesGaps from "../data/sources/doses-gaps.json" with { type: "json" };
import sourcesRehabLower from "../data/sources/rehab-lower.json" with { type: "json" };
import sourcesSuggestions from "../data/sources/suggestions.json" with { type: "json" };
// K29a assessment sources.
import sourcesAssessmentRom from "../data/sources/assessment-rom.json" with { type: "json" };
// K29b assessment sources.
import sourcesAssessmentStrength from "../data/sources/assessment-strength.json" with { type: "json" };
import musclesLibrary from "../data/muscles/library.json" with { type: "json" };
import exerciseMusclesLibrary from "../data/exercise-muscles/library.json" with { type: "json" };
import cuesLibraryLower from "../data/cues/library-lower.json" with { type: "json" };
import cuesLibraryUpper from "../data/cues/library-upper.json" with { type: "json" };
import cuesLibraryTrunk from "../data/cues/library-trunk.json" with { type: "json" };
import faultsLibraryLower from "../data/faults/library-lower.json" with { type: "json" };
import faultsLibraryUpper from "../data/faults/library-upper.json" with { type: "json" };
import faultsLibraryTrunk from "../data/faults/library-trunk.json" with { type: "json" };
import claimsPurposeLower from "../data/claims/purpose-lower.json" with { type: "json" };
import claimsPurposeUpper from "../data/claims/purpose-upper.json" with { type: "json" };
import claimsPurposeTrunk from "../data/claims/purpose-trunk.json" with { type: "json" };

// v0.3 schema v2 (K20): empty files registered up front, one per future task. Owners in the comments.
// doses: K21 lower, K22 upper-trunk, K23 modalities
import dosesLower from "../data/doses/lower.json" with { type: "json" };
import dosesUpperTrunk from "../data/doses/upper-trunk.json" with { type: "json" };
import dosesModalities from "../data/doses/modalities.json" with { type: "json" };
// goals: K24
import goalsAll from "../data/goals/all.json" with { type: "json" };
// progression-rules: K24
import progressionRulesAll from "../data/progression-rules/all.json" with { type: "json" };
// session-rules: K24
import sessionRulesAll from "../data/session-rules/all.json" with { type: "json" };
// load-limits: K24
import loadLimitsAll from "../data/load-limits/all.json" with { type: "json" };
// nutrition-rules: K20b
import negationAll from "../data/negation/all.json" with { type: "json" };
import nutritionRulesAll from "../data/nutrition-rules/all.json" with { type: "json" };
// rehab-stages: K25 lower-*, K26 trunk-upper
import rehabStagesLowerHip from "../data/rehab-stages/lower-hip.json" with { type: "json" };
import rehabStagesLowerKnee from "../data/rehab-stages/lower-knee.json" with { type: "json" };
import rehabStagesLowerAnkle from "../data/rehab-stages/lower-ankle.json" with { type: "json" };
import rehabStagesLowerFoot from "../data/rehab-stages/lower-foot.json" with { type: "json" };
import rehabStagesLowerAchilles from "../data/rehab-stages/lower-achilles.json" with { type: "json" };
import rehabStagesLowerCalf from "../data/rehab-stages/lower-calf.json" with { type: "json" };
import rehabStagesLowerHamstring from "../data/rehab-stages/lower-hamstring.json" with { type: "json" };
import rehabStagesLowerGroin from "../data/rehab-stages/lower-groin.json" with { type: "json" };
import rehabStagesTrunkUpper from "../data/rehab-stages/trunk-upper.json" with { type: "json" };
// pain-models: K27
import painModelsAll from "../data/pain-models/all.json" with { type: "json" };
// safety: K27
import safetyScreening from "../data/safety/screening.json" with { type: "json" };
// suggestions: K28
import suggestionsAll from "../data/suggestions/all.json" with { type: "json" };
// assessment-tests: K29a rom-movement, K29b strength-capacity
import assessmentTestsRomMovement from "../data/assessment-tests/rom-movement.json" with { type: "json" };
import assessmentTestsStrengthCapacity from "../data/assessment-tests/strength-capacity.json" with { type: "json" };
// measurement-methods: K29a, K29b
import measurementMethodsRomMovement from "../data/measurement-methods/rom-movement.json" with { type: "json" };
import measurementMethodsStrengthCapacity from "../data/measurement-methods/strength-capacity.json" with { type: "json" };
// reference-values: K29a, K29b
import referenceValuesRomMovement from "../data/reference-values/rom-movement.json" with { type: "json" };
import referenceValuesStrengthCapacity from "../data/reference-values/strength-capacity.json" with { type: "json" };
// finding-rules: K29a, K29b
import findingRulesRomMovement from "../data/finding-rules/rom-movement.json" with { type: "json" };
import findingRulesStrengthCapacity from "../data/finding-rules/strength-capacity.json" with { type: "json" };
// retest-rules: K29b
import retestRulesStrengthCapacity from "../data/retest-rules/strength-capacity.json" with { type: "json" };
// rep-detection: K34
import repDetectionAll from "../data/rep-detection/all.json" with { type: "json" };
import sourcesRepDetection from "../data/sources/rep-detection.json" with { type: "json" };
import notesAll from "../data/notes/all.json" with { type: "json" };
import redFlagsData from "../data/safety/red-flags.json" with { type: "json" };

export const all = {
  sources: [...sourcesGeneral, ...sourcesAnatomyLower, ...sourcesAnatomyUpper, ...sourcesTechniqueLower, ...sourcesTechniqueUpper, ...sourcesTechniqueTrunk, ...sourcesVideos, ...sourcesLibrary, ...sourcesLibraryLower, ...sourcesLibraryUpper, ...sourcesLibraryTrunk, ...sourcesEvidence, ...sourcesRules, ...sourcesSafety, ...sourcesDosesLower, ...sourcesDosesUpperTrunk, ...sourcesDosesModalities, ...sourcesDosesGaps, ...sourcesRehabLower, ...sourcesAssessmentRom, ...sourcesRehabTrunkUpper, ...sourcesSuggestions, ...sourcesAssessmentStrength, ...sourcesRepDetection],
  muscles: [...musclesHipTrunk, ...musclesLowerLimb, ...musclesUpperLimb, ...musclesNeckShoulder, ...musclesLibrary],
  muscleGroups: [...muscleGroupsAll, ...muscleGroupsLower, ...muscleGroupsUpper],
  exerciseMuscles: [...exerciseMusclesLowerBody, ...exerciseMusclesLibrary],
  cues: [...cuesLowerBody, ...cuesUpperBody, ...cuesTrunk, ...cuesLibraryLower, ...cuesLibraryUpper, ...cuesLibraryTrunk],
  faults: [...faultsLowerBody, ...faultsUpperBody, ...faultsTrunk, ...faultsLibraryLower, ...faultsLibraryUpper, ...faultsLibraryTrunk],
  claims: [...claimsHipTrunk, ...claimsLowerLimb, ...claimsUpperLimb, ...claimsPurposeLower, ...claimsPurposeUpper, ...claimsPurposeTrunk],
  videoSegments: [...videoSegmentsAll],
  doseGuidelines: [...dosesLower, ...dosesUpperTrunk, ...dosesModalities],
  goals: [...goalsAll],
  progressionRules: [...progressionRulesAll],
  sessionRules: [...sessionRulesAll],
  loadLimits: [...loadLimitsAll],
  nutritionRules: [...nutritionRulesAll],
  negationLists: [...negationAll],
  rehabStages: [...rehabStagesLowerHip, ...rehabStagesLowerKnee, ...rehabStagesLowerAnkle, ...rehabStagesLowerFoot, ...rehabStagesLowerAchilles, ...rehabStagesLowerCalf, ...rehabStagesLowerHamstring, ...rehabStagesLowerGroin, ...rehabStagesTrunkUpper],
  painModels: [...painModelsAll],
  screeningItems: [...safetyScreening],
  suggestionRules: [...suggestionsAll],
  assessmentTests: [...assessmentTestsRomMovement, ...assessmentTestsStrengthCapacity],
  measurementMethods: [...measurementMethodsRomMovement, ...measurementMethodsStrengthCapacity],
  referenceValues: [...referenceValuesRomMovement, ...referenceValuesStrengthCapacity],
  findingRules: [...findingRulesRomMovement, ...findingRulesStrengthCapacity],
  retestRules: [...retestRulesStrengthCapacity],
  repDetections: [...repDetectionAll],
  notes: [...notesAll],
} as KnowledgeData;

/** Red-flag symptom patterns, negation words and the stop reply. K27 converts these to ScreeningItem records. */
export const redFlags = redFlagsData as RedFlagData;
