export const BODY_AREAS = [
  "neck",
  "shoulder",
  "elbow",
  "wrist",
  "upper_back",
  "lower_back",
  "hip",
  "knee",
  "ankle",
  "foot",
  "achilles",
  "hamstring",
  "calf",
  "groin",
] as const;
export type BodyArea = (typeof BODY_AREAS)[number];

export const SIDES = ["left", "right", "both"] as const;
export type Side = (typeof SIDES)[number];

export const SEXES = ["male", "female", "other"] as const;
export type Sex = (typeof SEXES)[number];

export const UNITS = ["metric", "imperial"] as const;
export type Units = (typeof UNITS)[number];

export const INJURY_STATUSES = ["active", "recovering", "resolved"] as const;
export type InjuryStatus = (typeof INJURY_STATUSES)[number];

export const INJURY_SOURCES = ["manual", "scan"] as const;
export type InjurySource = (typeof INJURY_SOURCES)[number];

export const WORKOUT_TYPES = ["gym", "home", "run", "swim", "mobility", "plyo"] as const;
export type WorkoutType = (typeof WORKOUT_TYPES)[number];

export const WORKOUT_SOURCES = ["manual", "gps", "band", "scan"] as const;
export type WorkoutSource = (typeof WORKOUT_SOURCES)[number];

export const PLANNED_SESSION_STATUSES = ["planned", "done", "skipped"] as const;
export type PlannedSessionStatus = (typeof PLANNED_SESSION_STATUSES)[number];

export const PAIN_KINDS = ["ache", "sharp", "swelling", "giving_way"] as const;
export type PainKind = (typeof PAIN_KINDS)[number];

export const SCAN_STATUSES = ["pending", "approved", "rejected"] as const;
export type ScanStatus = (typeof SCAN_STATUSES)[number];

export const SCAN_KINDS = ["medical", "log", "physio-report"] as const;
export type ScanKind = (typeof SCAN_KINDS)[number];

// Catalogue movement facts that knowledge records key on (TP-005 4.2).
export const MOVEMENT_PATTERNS = [
  "squat",
  "hinge",
  "lunge",
  "push",
  "pull",
  "carry",
  "rotation",
  "gait",
  "core",
  "isolation",
  "mobility",
  "jump",
  "cardio",
] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const LOAD_TYPES = ["dynamic", "isometric", "plyometric", "cardio", "stretch"] as const;
export type LoadType = (typeof LOAD_TYPES)[number];

export const IMPACT_LEVELS = ["low", "moderate", "high"] as const;
export type Impact = (typeof IMPACT_LEVELS)[number];

export const PLAN_SOURCES = ["auto", "rules", "manual", "chat", "routine", "legacy"] as const;
export type PlanSource = (typeof PLAN_SOURCES)[number];

export const PROFILE_PATHS = ["plan", "free"] as const;
export type ProfilePath = (typeof PROFILE_PATHS)[number];

export const DRAFTERS = ["ai", "rules"] as const;
export type Drafter = (typeof DRAFTERS)[number];

export const EXPERIENCE_LEVELS = ["new", "some", "experienced"] as const;
export type Experience = (typeof EXPERIENCE_LEVELS)[number];

export const IRRITABILITY = ["low", "moderate", "high"] as const;
export type Irritability = (typeof IRRITABILITY)[number];

export const ASSESSMENT_KINDS = ["full", "retest"] as const;
export type AssessmentKind = (typeof ASSESSMENT_KINDS)[number];

export const FINDING_STATUSES = ["addressed", "parked", "open"] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];

export const FINDING_SOURCES = ["app", "clinician"] as const;
export type FindingSource = (typeof FINDING_SOURCES)[number];

export const PROPOSAL_STATUSES = ["pending", "applied", "rejected", "superseded"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];
