import type { BodyArea, Impact, LoadType, MovementPattern, PainKind } from "@openphysio/core";
import type { Equipment, SessionType } from "@openphysio/catalog";

export const REVIEW_STATES = ["draft", "source-checked", "clinician-reviewed", "rejected"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

/** Every record carries one. `source-checked`: the reviewer confirmed the source supports the entry (D-21). */
export type Review = {
  state: ReviewState;
  reviewer?: string;
  date?: string;
  notes?: string;
};

export const GRADES = ["A", "B", "C"] as const; // A guideline/consensus, B review/RCT, C convention
export type Grade = (typeof GRADES)[number];
export const SOURCE_TYPES = ["guideline", "review", "RCT", "textbook", "video", "study", "web"] as const;
export const REGIONS = ["lower-limb", "hip-trunk", "upper-limb", "neck-shoulder"] as const;
export const ROLES = ["primary", "secondary", "stabiliser"] as const;
export const PHASES = [
  "setup",
  "descent",
  "bottom",
  "ascent",
  "top",
  "breathing",
  "whole",
] as const;
export const SEVERITIES = ["low", "medium", "high"] as const;

export type Source = {
  id: string;
  type: (typeof SOURCE_TYPES)[number];
  citation: string;
  doi?: string;
  pmid?: string;
  url?: string;
  year: number;
  licence: string;
  /** Evidence grade of the source itself, where known (moved from the catalogue registry). */
  grade?: Grade;
  /** Our words, one line. */
  summary?: string;
  review: Review;
};

export type Muscle = {
  id: string;
  name: string;
  aliases: string[];
  region: (typeof REGIONS)[number];
  /** A slug from data/body-map-areas.json. Omit for deep muscles with no slug. */
  bodyMapArea?: string;
  actions: string[];
  dailyLifeRole: string;
  origin?: string;
  insertion?: string;
  /** Claim ids. */
  claims: string[];
  review: Review;
};

export type MuscleGroup = {
  id: string;
  name: string;
  muscleIds: string[];
  bodyMapAreas: string[];
  review: Review;
};

export type ExerciseMuscle = {
  exerciseId: string;
  muscleId: string;
  role: (typeof ROLES)[number];
  sourceId: string;
  review: Review;
};

export type Cue = {
  id: string;
  exerciseId: string;
  /** At most 12 words. */
  text: string;
  phase: (typeof PHASES)[number];
  sourceId: string;
  review: Review;
};

export type Fault = {
  id: string;
  exerciseId: string;
  description: string;
  whyItMatters: string;
  cueId: string;
  /** Camera rule that detects it (FormRule arrives in v0.3, not validated yet). */
  formRuleId?: string;
  severity: (typeof SEVERITIES)[number];
  sourceId: string;
  review: Review;
};

export type Claim = {
  id: string;
  /** Our paraphrase, never source text. */
  text: string;
  sourceId: string;
  grade: Grade;
  /** Muscle, exercise or goal ids. */
  subjects: string[];
  review: Review;
};

export type VideoSegment = {
  id: string;
  videoId: string;
  channelId: string;
  startSec: number;
  /** Omitted when the end is unknown: the player runs to the end of the video. */
  endSec?: number;
  title: string;
  /** Our words. */
  summary: string;
  subjects: string[];
  sourceId: string;
  review: Review;
};

// ---------------------------------------------------------------------------------------------
// Schema v2 (TP-005 section 4): planning, assessment, dose and pain records.
// Rules for every record: numbers are structured fields with explicit units (never prose); ranges are
// { min, max }; scope keys are enums or ids that resolve in validate(); code holds only checking and arithmetic.
// ---------------------------------------------------------------------------------------------

export type Range = { min: number; max: number };

export const UNITS = [
  "reps",
  "sets",
  "seconds",
  "minutes",
  "hours",
  "days",
  "weeks",
  "meters",
  "kilometers",
  "centimeters",
  "contacts",
  "sessions",
  "degrees",
  "kg",
  "percent",
  "points",
] as const;
export type Unit = (typeof UNITS)[number];
/** A range with its unit. */
export type Amount = Range & { unit: Unit };

export const TIME_UNITS: readonly Unit[] = ["seconds", "minutes", "hours"];
export const DISTANCE_UNITS: readonly Unit[] = ["meters", "kilometers"];

export const QUALITIES = [
  "strength",
  "hypertrophy",
  "muscular-endurance",
  "power",
  "aerobic",
  "mobility",
  "tissue-capacity",
  "body-mass",
] as const;
export type Quality = (typeof QUALITIES)[number];
export const MODALITIES = ["strength", "isometric", "plyometric", "run", "swim", "mobility"] as const;
export type Modality = (typeof MODALITIES)[number];
export const AGE_BANDS = ["under-18", "18-39", "40-59", "60-plus"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
export const EXPERIENCE_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Experience = (typeof EXPERIENCE_LEVELS)[number];
export const REFERENCE_SEXES = ["male", "female"] as const;
export const INJURY_TYPES = [
  "ankle-sprain",
  "patellofemoral-pain",
  "achilles-tendinopathy",
  "patellar-tendinopathy",
  "low-back-pain",
  "hamstring-strain",
  "rotator-cuff-shoulder-pain",
  "lateral-elbow-tendinopathy",
] as const;
export type InjuryType = (typeof INJURY_TYPES)[number];
export const IRRITABILITY = ["low", "moderate", "high"] as const;
export const SIDE_HANDLING = ["one-side", "both-sides-compare", "not-sided"] as const;

/**
 * Where a record applies. An absent key means any. `select` matches on the keys a record has and prefers the
 * record with the most keys. Ids resolve in validate(): goalId (goals, or catalogue goals), muscleGroupId,
 * stageId (RehabStage ids), testId (AssessmentTest ids), sessionType (catalogue).
 */
export type Scope = {
  goalId?: string;
  quality?: Quality;
  muscleGroupId?: string;
  modality?: Modality;
  bodyArea?: BodyArea;
  injuryType?: InjuryType;
  stageId?: string;
  sessionType?: SessionType;
  testId?: string;
  ageBand?: AgeBand;
  experience?: Experience;
  sex?: (typeof REFERENCE_SEXES)[number];
  /** True: the user has an active injury in play. */
  injured?: boolean;
};

/**
 * A grade for one field of a record whose numbers do not all share the record's grade (D-28). `path` is a dot path
 * into the record ("nextMorning.settledMaxPain", "readiness.0"); its sources must also be in the record's sourceIds.
 */
export type FieldGrade = { path: string; grade: Grade; sourceIds: string[] };
/** Shared by every v2 record. `grade` is the record's lowest grade; `fieldGrades` lifts named fields above it. */
type Cited = { id: string; sourceIds: string[]; grade: Grade; review: Review; fieldGrades?: FieldGrade[] };

export const TALK_LEVELS = ["easy", "moderate", "hard"] as const;
/** RPE is 0 to 10, percent-1rm is 0 to 100. */
export type Intensity =
  | { kind: "rpe"; range: Range }
  | { kind: "percent-1rm"; range: Range }
  | { kind: "talk-test"; level: (typeof TALK_LEVELS)[number] };

/** What a person needs to be good at, with a relative weight (0 to 1). Goals and findings both use it. */
export type Need = {
  quality: Quality;
  weight: number;
  muscleGroupId?: string;
  /** Mobility by joint. */
  bodyArea?: BodyArea;
};

export const LOG_METRICS = ["weekly-minutes", "weekly-hard-sets", "run-distance", "body-weight", "session-count"] as const;
export type ProgressMeasure = { kind: "test"; testId: string } | { kind: "log"; metric: (typeof LOG_METRICS)[number] };

export type Goal = Cited & {
  label: string;
  description: string;
  needs: Need[];
  progressMeasures: ProgressMeasure[];
  modalities: Modality[];
  nutrition?: {
    /** Energy balance against maintenance, in percent (positive is a surplus). */
    energyBalance?: Range;
    proteinGramsPerKg?: Range;
    /** Target body-weight change per week, in percent of body weight (positive is gain, negative is loss). */
    weightChangePercentPerWeek?: Range;
  };
};

export type DoseGuideline = Cited & {
  scope: Scope;
  sets: Range;
  /** At least one of the four. */
  work: { reps?: Range; time?: Amount; contacts?: Range; distance?: Amount };
  intensity: Intensity;
  /** Per muscle group where the scope names one. */
  sessionsPerWeek: Range;
  restBetweenSets?: Amount;
  tempo?: { downSeconds?: number; pauseSeconds?: number; upSeconds?: number };
  progressionRuleId?: string;
};

export const READINESS_METRICS = ["sleep-hours", "resting-hr-above-baseline-bpm"] as const;
export const READINESS_DIRECTIONS = ["below", "at-or-below", "above", "at-or-above"] as const;
/** hold: nothing grows; regress: one notch easier; nudge: a prompt to go easier, the plan is not changed. */
export const READINESS_ACTIONS = ["hold", "regress", "nudge"] as const;
export type ProgressionRule = Cited & {
  scope: Scope;
  /** RPE 0 to 10, completion 0 to 1 (share of planned sets done), pain 0 to 10. */
  progress: {
    rpeMax: number;
    completionMin: number;
    minSessions: number;
    /** Logged sets of one exercise needed before its average RPE counts. */
    minSets: number;
  };
  regress: { rpeMin: number };
  /** How far back the readiness signals look (days). */
  readinessWindow: {
    /** Poor sleep: mean of this many latest nights. */
    sleepDays: number;
    /** Resting heart rate: rolling mean over this many latest days, against the person's earlier baseline. */
    hrRollingDays: number;
    /** The rolling mean must stay over the threshold on this many latest days in a row. */
    hrSustainDays: number;
    /** Earlier days needed before a baseline counts. */
    hrBaselineMinDays: number;
    /** Rows older than this many days are ignored. */
    lookbackDays: number;
  };
  /** The Today review tile appears when this many days or fewer remain in the plan week. */
  weeklyReview: { offerDaysLeft: number };
  steps: { addSets?: number; removeSets?: number; loadPercent?: number; runTimeRatio?: number };
  readiness: {
    metric: (typeof READINESS_METRICS)[number];
    direction: (typeof READINESS_DIRECTIONS)[number];
    /** In the metric's unit (hours, bpm). */
    threshold: number;
    /** Resting heart rate only: also fires when the gap passes this many standard deviations of the baseline. */
    thresholdSd?: number;
    action: (typeof READINESS_ACTIONS)[number];
  }[];
};

export const SESSION_ORDER_STAGES = ["rehab", "power", "strength", "accessory", "conditioning", "mobility"] as const;
export const SESSION_RULE_KINDS = ["session", "priority", "periodisation", "light-session"] as const;
export const PHASE_FOCUSES = ["build", "deload"] as const;
/** One week of a training block. */
export type BlockPhase = {
  name: string;
  /** Position in the block, 1-based. */
  week: number;
  focus: (typeof PHASE_FOCUSES)[number];
  /** Share of the full weekly dose planned in this week, 0 to 1 (the ramp). */
  doseFraction: number;
};
/** Chosen by `kind`; `select` them with `{ kind }`. */
export type SessionRule = Cited & { scope: Scope } & (
    | {
        /** Building one session and the days around it. */
        kind: "session";
        warmup?: { minutes: Range; exerciseIds: string[] };
        /** Earlier first. */
        order: (typeof SESSION_ORDER_STAGES)[number][];
        restBetweenHardSessions: Amount;
        maxSessionsPerDay: number;
        maxHardSessionsPerDay: number;
        /** Most exercises in one session, warm-up excluded; protected rehab work is never dropped for it. */
        maxExercisesPerSession: number;
        /** Seconds one repetition takes, to estimate session length (a time estimate only, never a tempo cue). */
        secondsPerRep: number;
        /** Pairs of order stages the composer never puts in the same session (power apart from conditioning). */
        keepApart?: [(typeof SESSION_ORDER_STAGES)[number], (typeof SESSION_ORDER_STAGES)[number]][];
      }
    | {
        /** How a goal's rank position (first = 1) becomes a weight (TP-005 5.3). */
        kind: "priority";
        /** Weight for rank 1, 2, ... in order, 0 to 1, not rising. */
        rankWeights: number[];
        /** Weight for every rank past the list. */
        beyondWeight: number;
        /** Maintenance floor: every planned exercise gets this many sessions a week before any gets more. */
        maintenanceSessionsPerWeek?: number;
      }
    | {
        /** The shape of a training block, with the dose ramp. One phase per week. */
        kind: "periodisation";
        blockWeeks: number;
        phases: BlockPhase[];
        /** Week of the block that carries the short re-test (aligns with RetestRule cadence). */
        retestWeek: number;
      }
    | {
        /** A light session's dose as a share of a full session's, 0 to 1. */
        kind: "light-session";
        doseFraction: number;
      }
  );

export const LOAD_METRICS = ["run-distance", "foot-contacts", "hard-sets", "hard-sessions", "rest-days"] as const;
export type LoadMetric = (typeof LOAD_METRICS)[number];
/** Units a metric may use. */
export const METRIC_UNITS: Record<LoadMetric, readonly Unit[]> = {
  "run-distance": DISTANCE_UNITS,
  "foot-contacts": ["contacts"],
  "hard-sets": ["sets"],
  "hard-sessions": ["sessions"],
  "rest-days": ["days"],
};
export type LoadLimit = Cited & {
  scope: Scope;
  metric: LoadMetric;
  /** Hard weekly ceiling, if any. */
  weeklyMax?: Amount;
  /** Weekly floor (for example rest days that must be kept). */
  weeklyMin?: Amount;
  /** Starting value with no history. */
  starter?: Amount;
  /** Spike guard: this week may not exceed maxRatio times the recent maximum over windowDays. */
  spike?: { maxRatio: number; windowDays: number };
  /** Deload: in week `week` of each block of `blockWeeks`, load is multiplied by `factor`. */
  deload?: { blockWeeks: number; week: number; factor: number };
  /** Hard-sets only: a logged set counts as hard at or above this RPE (or when it has no RPE). */
  hardSetMinRpe?: number;
  /** Run distance only: the pace assumed to turn planned run minutes into distance for these checks. */
  assumedPace?: { minutesPerKilometer: number };
};

/** Nutrition arithmetic shared by every goal. Per-goal bands live on `Goal.nutrition`. */
export type NutritionRule = Cited & {
  scope: Scope;
  /** Energy change when the 2-week weight trend is outside the goal's band, in kcal per day. */
  trendAdjustKcal: number;
  /** Protein per meal, g per kg of body weight. */
  proteinPerMealGramsPerKg: number;
  /** Maintain goal: weekly weight change inside plus or minus this counts as steady, in percent of body weight. */
  maintainTolerancePercentPerWeek: number;
};

export type RehabInclude = {
  quality?: Quality;
  pattern?: MovementPattern;
  loadType?: LoadType;
  muscleGroupId?: string;
  doseGuidelineIds: string[];
  /** Survives a full week first. */
  protected: boolean;
};
export type ProgressCriterion =
  | { kind: "pain"; maxPain: number }
  | { kind: "test"; testId: string; min?: number; unit: MeasureUnit; symmetryMinPercent?: number }
  | { kind: "time"; minDays: number };
export type RehabStage = Cited & {
  /** bodyArea is required; an absent injuryType means the general stage for the area. */
  scope: Scope;
  order: number;
  name: string;
  aim: string;
  include: RehabInclude[];
  exclude: {
    loadTypes: LoadType[];
    impacts: Impact[];
    patterns: MovementPattern[];
    /** Externally loaded work: an exercise every one of whose equipment options is listed here is left out. */
    equipment?: Equipment[];
  };
  /** Pain (0 to 10) allowed during and after work in this stage. */
  pain: { duringMax: number; afterMax: number };
  /** Shown to the person who sets the stage. All must hold. */
  progressCriteria: ProgressCriterion[];
};

export const PAIN_ADVICE = ["continue", "easier-variant", "stop"] as const;
export const SEE_PHYSIO_PATTERNS = ["new-pain-on-test", "range-worsening", "pain-not-settling", "flares-repeat"] as const;
export type PainModel = Cited & {
  scope: Scope;
  /** First band that matches the reported pain (0 to 10) and kind wins. */
  bands: { pain: Range; kinds?: PainKind[]; advice: (typeof PAIN_ADVICE)[number] }[];
  acceptable: { duringMax: number; afterMax: number };
  nextMorning: {
    askAfterHours: Range;
    /** Pain at or below this, with no rise, is settled. */
    settledMaxPain: number;
    /** A rise of at least this many points over the level before the session is worse, then a flare. */
    worseRise: number;
    flareRise: number;
  };
  /** stepBackSets: sets taken off the last planned level of work on the area (back to the last tolerated level). */
  flare: { stepBackSets: number; protectedOnly: boolean; retest: boolean };
  seePhysio: { pattern: (typeof SEE_PHYSIO_PATTERNS)[number]; afterDays?: number }[];
};

export const SCREENING_KINDS = ["readiness", "red-flag"] as const;
export type ScreeningItem = Cited & {
  kind: (typeof SCREENING_KINDS)[number];
  question: string;
  answerType: "yes-no" | "scale";
  /** The answer that stops self-guided planning. */
  stopWhen: { answer: "yes" | "no" } | { atLeast: number };
  /** Shown when it stops. */
  advice: string;
  /** For transcripts and chat. `requires` is a second pattern that must also match. */
  phrases?: { pattern: string; requires?: string }[];
};

export const TEST_CATEGORIES = ["range-of-motion", "movement-quality", "strength-endurance", "capacity"] as const;
export const CAMERA_VIEWS = ["side-on", "front-on"] as const;
export const PLANES = ["sagittal", "frontal", "transverse"] as const;
/**
 * Planes a phone camera reads. Transverse (rotation about the long axis) is not here on purpose: one phone view cannot
 * see a twist reliably, so rotation tests are camera-unsupported (`AssessmentTest.cameraUnsupported`) and use the
 * inclinometer or tape. Core can still project onto the transverse plane.
 */
export const CAMERA_PLANES = ["sagittal", "frontal"] as const;
/** Which way a signed angle is positive: the way the last landmark's limb points, in the body's own directions. */
export const SIGN_DIRECTIONS = ["up", "down", "forward", "back", "outward", "inward"] as const;
export const FLAG_DIRECTIONS = ["above", "below"] as const;
/** Things a test needs that are not catalogue equipment. */
export const ASSESSMENT_KIT = ["wall", "step", "chair", "tape-measure", "phone-prop"] as const;
export type AssessmentKit = (typeof ASSESSMENT_KIT)[number];
/**
 * The tested side's landmark, or a reference direction for angles against vertical or horizontal.
 * `vertical-up` is straight up. `horizontal-forward` is the horizontal direction at right angles to the shoulder line
 * on the way the person faces when upright. Lying on the back it therefore points toward the feet, lying face down
 * toward the head, so supine tests (Thomas, straight-leg raise, hip flexion) measure against the flat of the bed.
 */
export const LANDMARKS = [
  "ear",
  "shoulder",
  "elbow",
  "wrist",
  "hip",
  "knee",
  "ankle",
  "heel",
  "foot-index",
  "vertical-up",
  "horizontal-forward",
] as const;
export type Landmark = (typeof LANDMARKS)[number];
export const MEASURE_KINDS = ["camera-pose-angle", "phone-inclinometer", "tape", "distance", "count", "timer", "self-rating"] as const;
export type MeasureKind = (typeof MEASURE_KINDS)[number];
/** What a measurement is expressed in (a subset of UNITS). */
export const MEASURE_UNITS = ["degrees", "centimeters", "meters", "reps", "seconds", "points"] as const;
export type MeasureUnit = (typeof MEASURE_UNITS)[number];
export const PHONE_ORIENTATIONS = ["portrait", "landscape"] as const;
export const REP_SIDES = ["bilateral", "unilateral"] as const;
export const TEST_STAGES = ["non-loaded", "loaded", "provoking"] as const;

/**
 * One angle read from the camera. A measure merged with its camera's shared fields ({ ...camera, ...measure }) is a
 * core `CameraSpec`. Measures needing different views are recorded in separate takes.
 */
export type CameraMeasure = {
  /** Unique inside the test; finding rules name it. */
  id: string;
  /** What it is called on screen, in plain words. */
  label: string;
  view: (typeof CAMERA_VIEWS)[number];
  /** Angle at the middle landmark. */
  angle: [Landmark, Landmark, Landmark];
  plane: (typeof CAMERA_PLANES)[number];
  /** Phase of the movement to read. */
  phase: (typeof PHASES)[number];
  /**
   * Without this the angle is unsigned, 0 to 180. With it the angle is negative when the last landmark's limb points
   * away from the named direction (Thomas test: positive when the thigh is above flat).
   */
  signed?: { positiveToward: (typeof SIGN_DIRECTIONS)[number] };
  /**
   * The reading is flagged beyond this, in degrees (as signed). Required on every measure after the first; the first
   * is judged by the test's ReferenceValue. The number carries its own grade and sources.
   */
  threshold?: { flagWhen: (typeof FLAG_DIRECTIONS)[number]; degrees: number; grade: Grade; sourceIds: string[] };
};

export type MethodUse = {
  methodId: string;
  camera?: {
    /** The first measure is the headline reading (compared with the reference); the rest are form checks. */
    measures: CameraMeasure[];
    /** 0 to 1. */
    minConfidence: number;
    minHoldSeconds: number;
    /** Landmarks must sit this far inside the image edge, as a fraction of the image (0 to 0.5). */
    framingMargin: number;
  };
  inclinometer?: { segment: string; axis: "x" | "y" | "z" };
  /** For timer methods. */
  holdSeconds?: number;
  /** For count methods. */
  targetReps?: number;
};

export type AssessmentTest = Cited & {
  name: string;
  category: (typeof TEST_CATEGORIES)[number];
  bodyArea?: BodyArea;
  sides: (typeof SIDE_HANDLING)[number];
  steps: string[];
  safetyNotes: string[];
  /** Catalogue equipment and assessment kit (wall, step, chair, tape measure, phone prop) needed, empty for none. */
  kit: (Equipment | AssessmentKit)[];
  demoMediaId?: string;
  /** In preference order, camera first. */
  methods: MethodUse[];
  /**
   * Skip the test when the person has an injury in `bodyArea` and EITHER their stage for it is in `stageIds` OR
   * its irritability is in `irritability` (OR, the conservative choice). With neither list, any injury in the area
   * skips it. Stage ids must belong to the same body area.
   */
  contraindications: { bodyArea: BodyArea; stageIds?: string[]; irritability?: (typeof IRRITABILITY)[number][] }[];
  order: { stage: (typeof TEST_STAGES)[number]; uninjuredSideFirst: boolean };
  /** Stop the test at this pain (0 to 10) or above. */
  stopAtPain: number;
  /** Set when a camera cannot read what the test measures (rotation): no camera method, so the app does not offer one. */
  cameraUnsupported?: "rotation";
};

/**
 * How a live camera counts reps for an exercise or a movement pattern (D-29, AC-23). Data only: the counting is A17.
 * The angle is read like an assessment camera measure (A11's landmark triplet: `{ view, angle, plane, signed }` plus
 * minConfidence is a core `CameraSpec`). The two end positions are `top` and `bottom` in degrees; either may be the
 * larger angle. A Schmitt trigger counts them: the state becomes bottom when the angle reaches `bottom` and leaves it
 * once the angle has moved `hysteresis` back toward `top`; likewise for top. One rep is one visit to each end and back
 * inside `repSeconds`. `grade` is the weakest part: C when a threshold is a counting convention, not a published range.
 */
export type RepDetection = Cited & {
  label: string;
  /** Exact exercise ids first, then the pattern (minus `excludeExerciseIds`). At least one of ids or pattern. */
  target: { exerciseIds?: string[]; pattern?: MovementPattern; excludeExerciseIds?: string[] };
  view: (typeof CAMERA_VIEWS)[number];
  phone: { heightCm: Range; distanceM: Range; orientation: (typeof PHONE_ORIENTATIONS)[number]; hint: string };
  angle: [Landmark, Landmark, Landmark];
  plane: (typeof CAMERA_PLANES)[number];
  signed?: { positiveToward: (typeof SIGN_DIRECTIONS)[number] };
  thresholds: { top: number; bottom: number; hysteresis: number };
  /** One full rep takes at least min and at most max seconds; anything else is not counted. */
  repSeconds: Range;
  /** 0 to 1: frames with a needed landmark below this are not read. */
  minConfidence: number;
  /** Bilateral: read the limb nearer the camera. Unilateral: read the working limb (the set knows which side). */
  sides: (typeof REP_SIDES)[number];
};

export type MeasurementMethod = Cited & {
  kind: MeasureKind;
  unit: MeasureUnit;
  /** Plus or minus, in `unit`. Changes inside it read as no clear change. */
  errorBand?: number;
  weakAt: BodyArea[];
};

export const REFERENCE_DIRECTIONS = ["higher-is-better", "lower-is-better"] as const;
/**
 * With `symmetryOnly` the record has no bands and `asymmetryPercent` is the only live field (left/right tests with no
 * norm). Otherwise `typical` is required, with `limitedBelow` when higher is better or `limitedAbove` when lower is better.
 */
export type ReferenceValue = Cited & {
  /** scope.testId is required; ageBand and sex are optional. */
  scope: Scope;
  unit: MeasureUnit;
  direction: (typeof REFERENCE_DIRECTIONS)[number];
  /** Higher-is-better only: below this is limited. */
  limitedBelow?: number;
  /** Lower-is-better only: above this is limited. */
  limitedAbove?: number;
  typical?: Range;
  /** Left and right differing by more than this many percent is asymmetric. */
  asymmetryPercent?: number;
  symmetryOnly?: true;
};

export const FINDING_CONDITIONS = ["below-band", "above-band", "asymmetric", "painful", "form-flag"] as const;
export const PARK_CONDITIONS = ["open-flare", "pain-on-test", "stage-not-cleared"] as const;
export type FindingRule = Cited & {
  /** scope.testId is required. */
  scope: Scope;
  when: (typeof FINDING_CONDITIONS)[number];
  /** For `form-flag`: the camera measure (on the test) whose threshold was crossed. */
  measureId?: string;
  label: string;
  meaning: string;
  implies: (Need & { rehabBodyArea?: BodyArea })[];
  park: (typeof PARK_CONDITIONS)[number][];
};

export type RetestRule = Cited & {
  scope: Scope;
  cadenceWeeks: Range;
  onFlare: boolean;
  /** A new injury or symptom since the last assessment asks for the full assessment again. */
  onNewInjury: boolean;
  /** The short re-test: the one place that says which tests are in it (all rules together; a test may be in several). */
  testIds: string[];
};

export const SUGGESTION_AXES = ["push-pull", "upper-lower", "front-back", "left-right"] as const;
/** What a balance ratio counts. */
export const BALANCE_UNITS = ["sets"] as const;
export const STARTER_PLACES = ["home", "gym", "anywhere"] as const;
export type SuggestionRule = Cited & {
  scope: Scope;
  /** Higher weight first; the `limit` rule says how many show. */
  weight: number;
  reason: string;
  rule:
    | { kind: "balance"; axis: (typeof SUGGESTION_AXES)[number]; maxRatio: number; unit: (typeof BALANCE_UNITS)[number] }
    | { kind: "gap"; muscleGroupId: string; afterDays: number }
    | { kind: "pairs-with"; muscleGroupId: string; withMuscleGroupId: string }
    | { kind: "starter"; exerciseIds: string[]; label: string; place: (typeof STARTER_PLACES)[number]; equipment: Equipment[]; durationMinutes: number }
    /** How many suggestions show at once (P14: at most three). One record at most; its weight and reason are not used. */
    | { kind: "limit"; maxShown: number };
};

/**
 * Words that negate a red-flag symptom ("no chest pain"), shared by every red-flag phrase. A language list, not a
 * health claim, so it carries no source. Several lists may exist; all apply.
 */
export type NegationList = { id: string; words: string[]; review: Review };

/** A coaching note: prose with source ids (moved from packages/catalog/knowledge). Prose may carry numbers. */
export type Note = { id: string; topic: string; sourceIds: string[]; grade: Grade; body: string; review: Review };

export type KnowledgeData = {
  sources: Source[];
  muscles: Muscle[];
  muscleGroups: MuscleGroup[];
  exerciseMuscles: ExerciseMuscle[];
  cues: Cue[];
  faults: Fault[];
  claims: Claim[];
  videoSegments: VideoSegment[];
  notes: Note[];
  goals: Goal[];
  doseGuidelines: DoseGuideline[];
  progressionRules: ProgressionRule[];
  sessionRules: SessionRule[];
  loadLimits: LoadLimit[];
  nutritionRules: NutritionRule[];
  rehabStages: RehabStage[];
  painModels: PainModel[];
  screeningItems: ScreeningItem[];
  negationLists: NegationList[];
  assessmentTests: AssessmentTest[];
  measurementMethods: MeasurementMethod[];
  referenceValues: ReferenceValue[];
  findingRules: FindingRule[];
  retestRules: RetestRule[];
  repDetections: RepDetection[];
  suggestionRules: SuggestionRule[];
};

/** Red-flag symptom patterns, negation words and the stop reply, in their current shape. K27 converts them to ScreeningItem. */
export type RedFlagData = {
  reply: string;
  negation: string[];
  symptoms: { label: string; pattern: string; requires?: string }[];
};
