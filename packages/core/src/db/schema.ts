import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type {
  AssessmentKind,
  BodyArea,
  Drafter,
  Experience,
  FindingSource,
  FindingStatus,
  InjurySource,
  InjuryStatus,
  Irritability,
  PainKind,
  PlannedSessionStatus,
  PlanSource,
  ProfilePath,
  ProposalStatus,
  ScanKind,
  ScanStatus,
  Sex,
  Side,
  Units,
  WorkoutSource,
  WorkoutType,
} from "../types/enums.ts";

// Plain sqlite-core only: shared by expo-sqlite (phone) and a Node SQLite driver (server).
// Synced rows carry id (uuid text), updatedAt (ms) and deletedAt (ms, null = live).
const synced = {
  id: text("id").primaryKey(),
  updatedAt: integer("updated_at").notNull(),
  deletedAt: integer("deleted_at"),
};

/** Opaque JSON payloads; the shapes are owned by the plan engine / scan lanes. */
export type JsonObject = Record<string, unknown>;

/** Single row, id is always "me". */
export const profile = sqliteTable("profile", {
  ...synced,
  name: text("name").notNull(),
  birthYear: integer("birth_year"),
  sex: text("sex").$type<Sex>(),
  heightCm: real("height_cm"),
  goals: text("goals", { mode: "json" }).$type<string[]>().notNull().default([]),
  equipment: text("equipment", { mode: "json" }).$type<string[]>().notNull().default([]),
  sports: text("sports", { mode: "json" }).$type<string[]>().notNull().default([]),
  poolDays: text("pool_days", { mode: "json" }).$type<number[]>().notNull().default([]),
  // goals is the ranked list: index 0 is the top goal.
  units: text("units").$type<Units>().notNull().default("metric"),
  trainingDays: text("training_days", { mode: "json" }).$type<number[]>().notNull().default([]),
  sessionMinutes: integer("session_minutes"),
  experience: text("experience").$type<Experience>(),
  path: text("path").$type<ProfilePath>().notNull().default("plan"),
  aiDrafts: text("ai_drafts").$type<Drafter>().notNull().default("rules"),
});

export const injury = sqliteTable("injury", {
  ...synced,
  bodyArea: text("body_area").$type<BodyArea>().notNull(),
  side: text("side").$type<Side>(),
  description: text("description").notNull().default(""),
  avoidAreas: text("avoid_areas", { mode: "json" }).$type<BodyArea[]>().notNull().default([]),
  status: text("status").$type<InjuryStatus>().notNull().default("active"),
  startedOn: text("started_on"),
  source: text("source").$type<InjurySource>().notNull().default("manual"),
  injuryType: text("injury_type"),
  stageId: text("stage_id"),
  irritability: text("irritability").$type<Irritability>(),
  behaviour: text("behaviour", { mode: "json" }).$type<string[]>().notNull().default([]),
  historyTranscript: text("history_transcript"),
  clearedAt: integer("cleared_at"),
  clearedBy: text("cleared_by"),
  clearanceNote: text("clearance_note"),
});

export const weightEntry = sqliteTable("weight_entry", {
  ...synced,
  date: text("date").notNull(),
  kg: real("kg").notNull(),
});

export const plannedSession = sqliteTable("planned_session", {
  ...synced,
  date: text("date").notNull(),
  type: text("type").$type<WorkoutType>().notNull(),
  title: text("title").notNull(),
  warmup: text("warmup", { mode: "json" }).$type<JsonObject[]>().notNull().default([]),
  items: text("items", { mode: "json" }).$type<JsonObject[]>().notNull().default([]),
  status: text("status").$type<PlannedSessionStatus>().notNull().default("planned"),
  source: text("source").$type<PlanSource>().notNull().default("rules"),
  reasons: text("reasons", { mode: "json" }).$type<JsonObject[]>().notNull().default([]),
  routineId: text("routine_id"),
  outlineId: text("outline_id"),
});

export const workout = sqliteTable(
  "workout",
  {
    ...synced,
    type: text("type").$type<WorkoutType>().notNull(),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at"),
    source: text("source").$type<WorkoutSource>().notNull().default("manual"),
    distanceM: real("distance_m"),
    durationS: integer("duration_s"),
    avgHr: integer("avg_hr"),
    notes: text("notes"),
    plannedSessionId: text("planned_session_id"),
  },
  (t) => [index("workout_started_at_idx").on(t.startedAt)],
);

export const setLog = sqliteTable(
  "set_log",
  {
    ...synced,
    workoutId: text("workout_id").notNull(),
    exerciseId: text("exercise_id").notNull(),
    setIndex: integer("set_index").notNull(),
    reps: integer("reps"),
    loadKg: real("load_kg"),
    rpe: real("rpe"),
    durationS: integer("duration_s"),
    footContacts: integer("foot_contacts"),
  },
  (t) => [index("set_log_workout_idx").on(t.workoutId)],
);

export const painEntry = sqliteTable(
  "pain_entry",
  {
    ...synced,
    workoutId: text("workout_id"),
    exerciseId: text("exercise_id"),
    bodyArea: text("body_area").$type<BodyArea>().notNull(),
    score: integer("score").notNull(), // 0-10
    kind: text("kind").$type<PainKind>().notNull(),
    at: integer("at").notNull(),
  },
  (t) => [index("pain_entry_at_idx").on(t.at)],
);

export const runPoint = sqliteTable(
  "run_point",
  {
    ...synced,
    workoutId: text("workout_id").notNull(),
    t: integer("t").notNull(),
    lat: real("lat").notNull(),
    lon: real("lon").notNull(),
    alt: real("alt"),
    hr: integer("hr"),
  },
  (t) => [index("run_point_workout_idx").on(t.workoutId)],
);

export const healthDaily = sqliteTable("health_daily", {
  ...synced,
  date: text("date").notNull(),
  steps: integer("steps"),
  restingHr: integer("resting_hr"),
  sleepMin: integer("sleep_min"),
  activeKcal: integer("active_kcal"),
  source: text("source").notNull(),
});

export const healthHrSample = sqliteTable(
  "health_hr_sample",
  {
    ...synced,
    t: integer("t").notNull(),
    bpm: integer("bpm").notNull(),
  },
  (t) => [index("health_hr_sample_t_idx").on(t.t)],
);

export const scanImport = sqliteTable("scan_import", {
  ...synced,
  status: text("status").$type<ScanStatus>().notNull().default("pending"),
  kind: text("kind").$type<ScanKind>().notNull(),
  fileRef: text("file_ref").notNull(),
  extracted: text("extracted", { mode: "json" }).$type<JsonObject>(),
});

export const coachNote = sqliteTable("coach_note", {
  ...synced,
  at: integer("at").notNull(),
  body: text("body").notNull(),
});

/** Local-only sync bookkeeping (key/value, e.g. lastPulledAt). Not itself synced. */
export const syncState = sqliteTable("sync_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// ---- v3 (TP-005 section 11). All synced like the rest. ----

export const screeningAnswer = sqliteTable("screening_answer", {
  ...synced,
  itemId: text("item_id").notNull(),
  answer: text("answer", { mode: "json" }).$type<unknown>().notNull(),
  at: integer("at").notNull(),
});

export const historyEntry = sqliteTable("history_entry", {
  ...synced,
  kind: text("kind").notNull(), // training, daily_life, time_kit
  answers: text("answers", { mode: "json" }).$type<JsonObject>().notNull().default({}),
  transcript: text("transcript"),
  at: integer("at").notNull(),
});

export const assessment = sqliteTable("assessment", {
  ...synced,
  kind: text("kind").$type<AssessmentKind>().notNull(),
  progress: text("progress", { mode: "json" }).$type<JsonObject>().notNull().default({}), // resume pointer
  startedAt: integer("started_at").notNull(),
  completedAt: integer("completed_at"),
});

export const testResult = sqliteTable(
  "test_result",
  {
    ...synced,
    assessmentId: text("assessment_id").notNull(),
    testId: text("test_id").notNull(),
    side: text("side").$type<Side>(),
    value: real("value"),
    unit: text("unit"),
    methodId: text("method_id"),
    confidence: real("confidence"),
    painDuring: integer("pain_during"),
    skippedReason: text("skipped_reason"),
    clipUri: text("clip_uri"), // opt-in
    at: integer("at").notNull(),
  },
  (t) => [index("test_result_assessment_idx").on(t.assessmentId)],
);

export const finding = sqliteTable("finding", {
  ...synced,
  assessmentId: text("assessment_id"),
  ruleId: text("rule_id").notNull(),
  status: text("status").$type<FindingStatus>().notNull().default("open"),
  source: text("source").$type<FindingSource>().notNull().default("app"),
  at: integer("at").notNull(),
});

export const planOutline = sqliteTable("plan_outline", {
  ...synced,
  startDate: text("start_date").notNull(),
  phases: text("phases", { mode: "json" }).$type<JsonObject[]>().notNull().default([]), // focus + addresses (finding and goal ids)
  recordVersion: text("record_version").notNull(),
});

export const routine = sqliteTable("routine", {
  ...synced,
  name: text("name").notNull(),
  items: text("items", { mode: "json" }).$type<JsonObject[]>().notNull().default([]),
});

export const planProposal = sqliteTable("plan_proposal", {
  ...synced,
  scope: text("scope").notNull(),
  payload: text("payload", { mode: "json" }).$type<JsonObject>().notNull(),
  verdict: text("verdict", { mode: "json" }).$type<JsonObject>(),
  issues: text("issues", { mode: "json" }).$type<JsonObject[]>().notNull().default([]),
  source: text("source").notNull(),
  model: text("model"),
  recordVersion: text("record_version").notNull(),
  status: text("status").$type<ProposalStatus>().notNull().default("pending"),
  at: integer("at").notNull(),
});

export const planChange = sqliteTable("plan_change", {
  ...synced,
  proposalId: text("proposal_id").notNull(),
  inverse: text("inverse", { mode: "json" }).$type<JsonObject>().notNull(),
  undoDeadline: integer("undo_deadline"),
});

export const morningCheck = sqliteTable("morning_check", {
  ...synced,
  injuryId: text("injury_id").notNull(),
  sessionId: text("session_id"),
  dueAt: integer("due_at").notNull(),
  answer: text("answer"),
  at: integer("at"),
});

/** Convention: id = key, so two devices never create two rows for one setting. */
export const appSetting = sqliteTable("app_setting", {
  ...synced,
  key: text("key").notNull(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
});
