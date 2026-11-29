// One import per data file. Files are registered up front so parallel K tasks only edit their own JSON.
// Owners (v0.2): K2a lower-limb, hip-trunk, lower; K2b upper-limb, neck-shoulder, upper; K3a exercise-muscles;
// K3b/K3c/K3d technique-lower/-upper/-trunk with cues and faults lower-body/upper-body/trunk; K5 video-segments.
import type { KnowledgeData } from "./types.ts";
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

export const all = {
  sources: [...sourcesGeneral, ...sourcesAnatomyLower, ...sourcesAnatomyUpper, ...sourcesTechniqueLower, ...sourcesTechniqueUpper, ...sourcesTechniqueTrunk, ...sourcesVideos, ...sourcesLibrary, ...sourcesLibraryLower, ...sourcesLibraryUpper, ...sourcesLibraryTrunk],
  muscles: [...musclesHipTrunk, ...musclesLowerLimb, ...musclesUpperLimb, ...musclesNeckShoulder, ...musclesLibrary],
  muscleGroups: [...muscleGroupsAll, ...muscleGroupsLower, ...muscleGroupsUpper],
  exerciseMuscles: [...exerciseMusclesLowerBody, ...exerciseMusclesLibrary],
  cues: [...cuesLowerBody, ...cuesUpperBody, ...cuesTrunk, ...cuesLibraryLower, ...cuesLibraryUpper, ...cuesLibraryTrunk],
  faults: [...faultsLowerBody, ...faultsUpperBody, ...faultsTrunk, ...faultsLibraryLower, ...faultsLibraryUpper, ...faultsLibraryTrunk],
  claims: [...claimsHipTrunk, ...claimsLowerLimb, ...claimsUpperLimb, ...claimsPurposeLower, ...claimsPurposeUpper, ...claimsPurposeTrunk],
  videoSegments: [...videoSegmentsAll],
} as KnowledgeData;
