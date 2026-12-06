# @openphysio/knowledge

The evidence-backed knowledge base (TP-002 sections 2 and 4, D-19, D-21). JSON data plus types, validation and a reviewed-only export. Consumed as TypeScript source, like `@openphysio/catalog`.

## Record types (`src/types.ts`)

Anatomy and technique: `Source`, `Muscle`, `MuscleGroup`, `ExerciseMuscle`, `Cue`, `Fault`, `Claim`, `VideoSegment`. Coaching: `Note`. Planning, assessment, dose and pain (schema v2, TP-005 section 4): `Goal`, `DoseGuideline`, `ProgressionRule`, `SessionRule`, `LoadLimit`, `RehabStage`, `PainModel`, `ScreeningItem`, `AssessmentTest`, `MeasurementMethod`, `ReferenceValue`, `FindingRule`, `RetestRule`, `SuggestionRule`, `RepDetection` (K34: how a live camera counts reps; `repDetectionFor(records, exercise)` resolves exact exercise first, then pattern). `FormRule` is not built. Each record has `review: { state, reviewer?, date?, notes? }`.

## Schema v2 rules

**Numbers belong in records, not code.** Every number is a structured field: ranges are `{ min, max }`, amounts are `{ min, max, unit }` (units from `UNITS`; each field accepts only the units that make sense), counts and thresholds are plain numbers named for their unit. No dose in prose (`validate()` rejects "3 sets", "30 seconds" in text fields). Every record has `sourceIds`, `grade` (A guideline, B review or trial, C convention) and `review`. Code holds only the checking and the arithmetic.

**Scope** says where a record applies: `{ goalId, quality, muscleGroupId, modality, bodyArea, injuryType, stageId, sessionType, testId, ageBand, experience, sex, injured }`, every key optional and every id checked. `select(type, scope)` is the only lookup planning code should use: it returns `{ record }` for the record with the most keys that all equal the query's (a record naming a key the query lacks does not match), falls back to the general record (empty scope), else `{ record: undefined, gap }` ("Knowledge missing"). Ties go to the lowest id. A `RehabStage` is addressed by its own id as `stageId`.

Examples (JSON, each in its own folder under `data/`; ids below are made up):

| Type | Folder | Example |
| --- | --- | --- |
| `Goal` | `goals/` | `{ "id": "goal-x", "label": "...", "description": "...", "needs": [{ "quality": "strength", "weight": 0.7, "muscleGroupId": "glutes" }], "progressMeasures": [{ "kind": "test", "testId": "test-x" }], "modalities": ["strength"], "sourceIds": ["src-x"], "grade": "C", "review": { "state": "draft" } }` |
| `DoseGuideline` | `doses/` | `"scope": { "quality": "strength", "muscleGroupId": "glutes" }, "sets": { "min": 2, "max": 4 }, "work": { "reps": { "min": 5, "max": 8 } }, "intensity": { "kind": "rpe", "range": { "min": 7, "max": 9 } }, "sessionsPerWeek": { "min": 2, "max": 3 }, "restBetweenSets": { "min": 120, "max": 180, "unit": "seconds" }` |
| `ProgressionRule` | `progression-rules/` | `"progress": { "rpeMax": 7, "completionMin": 0.9, "minSessions": 2, "minSets": 2 }, "regress": { "rpeMin": 9 }, "readinessWindow": { "sleepDays": 3, "hrDays": 3, "hrBaselineMinDays": 5, "lookbackDays": 28 }, "weeklyReview": { "offerDaysLeft": 2 }, "steps": { "addSets": 1 }` |
| `SessionRule` | `session-rules/` | `"order": ["rehab", "strength", "accessory"], "restBetweenHardSessions": { "min": 48, "max": 48, "unit": "hours" }, "maxSessionsPerDay": 2, "maxHardSessionsPerDay": 1` |
| `LoadLimit` | `load-limits/` | `"metric": "hard-sets", "weeklyMax": { "min": 10, "max": 10, "unit": "sets" }, "spike": { "maxRatio": 1.1, "windowDays": 28 }, "deload": { "blockWeeks": 4, "week": 3, "factor": 0.65 }` |
| `RehabStage` | `rehab-stages/` | `"scope": { "bodyArea": "hip" }, "order": 1, "include": [{ "muscleGroupId": "glutes", "doseGuidelineIds": ["dose-x"], "protected": true }], "exclude": { "loadTypes": ["plyometric"], "impacts": ["high"], "patterns": [] }, "pain": { "duringMax": 3, "afterMax": 3 }, "progressCriteria": [{ "kind": "pain", "maxPain": 2 }]` |
| `PainModel` | `pain-models/` | `"bands": [{ "pain": { "min": 0, "max": 5 }, "advice": "continue" }], "nextMorning": { "askAfterHours": { "min": 10, "max": 14 }, "settledMaxPain": 2, "worseRise": 2, "flareRise": 3 }` |
| `ScreeningItem` | `safety/screening.json` | `"kind": "red-flag", "question": "...", "answerType": "yes-no", "stopWhen": { "answer": "yes" }, "advice": "..."` |
| `AssessmentTest` | `assessment-tests/` | `"methods": [{ "methodId": "m-camera", "camera": { "measures": [{ "id": "hip-angle", "label": "Hip angle", "view": "side-on", "angle": ["shoulder", "hip", "knee"], "plane": "sagittal", "phase": "top" }, { "id": "knee-valgus", "label": "Knee drifting inward", "view": "front-on", "angle": ["hip", "knee", "ankle"], "plane": "frontal", "phase": "bottom", "threshold": { "flagWhen": "below", "degrees": 165, "grade": "C", "sourceIds": ["src-x"] } }], "minConfidence": 0.6, "minHoldSeconds": 2, "framingMargin": 0.05 } }], "kit": ["phone-prop"], "stopAtPain": 4` (at least one method, steps and safety notes; camera method first; see Assessment records below) |
| `MeasurementMethod` | `measurement-methods/` | `"kind": "camera-pose-angle", "unit": "degrees", "errorBand": 15, "weakAt": ["hip"]` |
| `ReferenceValue` | `reference-values/` | `"scope": { "testId": "test-x", "ageBand": "18-39" }, "unit": "degrees", "direction": "higher-is-better", "limitedBelow": 150, "typical": { "min": 160, "max": 180 }, "asymmetryPercent": 10` (left/right-only: `"symmetryOnly": true` and no bands; lower-is-better uses `limitedAbove`) |
| `FindingRule` | `finding-rules/` | `"scope": { "testId": "test-x" }, "when": "below-band", "implies": [{ "quality": "mobility", "weight": 0.5, "bodyArea": "hip" }]` |
| `RetestRule` | `retest-rules/` | `"cadenceWeeks": { "min": 4, "max": 6 }, "onFlare": true, "testIds": ["test-x"]` |
| `RepDetection` | `rep-detection/` | `"target": { "pattern": "squat", "excludeExerciseIds": ["wall_sit"] }, "view": "side-on", "phone": { "heightCm": { "min": 70, "max": 100 }, "distanceM": { "min": 2, "max": 3 }, "orientation": "portrait", "hint": "..." }, "angle": ["hip", "knee", "ankle"], "plane": "sagittal", "thresholds": { "top": 165, "bottom": 100, "hysteresis": 10 }, "repSeconds": { "min": 1, "max": 10 }, "minConfidence": 0.6, "sides": "bilateral"` (target needs exercise ids or a pattern; one record per exercise id and per pattern) |
| `SuggestionRule` | `suggestions/` | `"weight": 0.5, "reason": "...", "rule": { "kind": "balance", "axis": "push-pull", "maxRatio": 1.5, "unit": "sets" }` (kinds: balance, gap, pairs-with, starter with label, place, equipment and durationMinutes, and one `limit` with `maxShown`, at most 3) |

### Assessment records

- **Camera measures.** A camera method has a list of `measures`; the first is the headline reading judged by the ReferenceValue, every later one is a form check with its own landmark triplet, plane, phase and a `threshold` (flag above or below, in degrees, with its own grade and sources). Measures needing different views (squat depth side-on, knee valgus front-on) are separate takes. `{ ...camera, ...measure }` is a core `CameraSpec`. `framingMargin` is a record field. A FindingRule with `when: "form-flag"` and `measureId` says what a crossed threshold means.
- **Signed angles.** `signed: { positiveToward }` (up, down, forward, back, outward, inward) makes the angle -180 to 180: negative when the last landmark's limb points away from that direction. Put a body landmark last. Thomas test: thigh above flat is positive.
- **Reference directions.** `vertical-up` is straight up. `horizontal-forward` is horizontal, across the shoulder line, the way you face standing; lying on the back it points toward the feet, face down toward the head.
- **Rotation.** Cameras read sagittal and frontal planes only. Rotation tests set `cameraUnsupported: "rotation"` and have no camera method.
- **Contraindications.** An entry is an injured body area plus `stageIds` OR `irritability`: the test is skipped when the person has an injury in that area and either their stage is listed or their irritability is listed (the conservative choice). With neither list, any injury in the area skips it. Stage ids must belong to the same area. Any matching entry skips the test.
- **Kit.** Catalogue equipment plus `wall`, `step`, `chair`, `tape-measure`, `phone-prop`. Only what the test needs, not optional supports.
- **Re-test.** `RetestRule.testIds` is the only list of the short re-test; all rules together make the set.

The data files for the K21 to K29 tasks exist empty (`[]`) and are already imported in `src/data.ts`, so parallel tasks only edit their own file. `src/fixture.test-data.ts` holds one `fx-` record per type for the schema tests; it is not content.

Coaching notes (`data/notes/all.json`) and the red-flag patterns (`data/safety/red-flags.json`, current shape until K27) moved here from `packages/catalog/knowledge`; `loadNotes`, `searchNotes`, `loadRedFlags` and `getSource` are exported. Sources that used to live in the catalogue's evidence registry are in `data/sources/evidence.json`.

## Layout

`data/<record>/<region-or-topic>.json`, each file an array. Parallel tasks add their own file, so they never edit the same one:

```
data/sources/  muscles/  muscle-groups/  exercise-muscles/  cues/  faults/  claims/  video-segments/  notes/
data/goals/  doses/  progression-rules/  session-rules/  load-limits/  rehab-stages/  pain-models/  safety/
data/suggestions/  assessment-tests/  measurement-methods/  reference-values/  finding-rules/  retest-rules/
data/body-map-areas.json   slugs of react-native-body-highlighter 3.2.0 (Muscle.bodyMapArea must be one)
data/top-exercises.json    the 30 most-planned exercises of the old template planner (kept for reference; the script went with the planner)
```

`src/data.ts` imports every file statically (Metro has no globbing).

### Exercise library content (v0.3, D-24)

The exercise page (PRD-003 AC-19) reads: what it trains from `exercise-muscles/` (primary, secondary, stabiliser), what it is for from the claim `claim-purpose-<exerciseId>` (`claims/purpose-*.json`), and common mistakes from `faults/`, each with its fix as a cue (`cues/`). Library files: `*/library*.json` and `claims/purpose-*.json`. `src/library.test.ts` checks that every muscle group has at least 5 exercises, that catalogue muscle tags agree with the primary links, and that every movement has secondary muscles, one purpose claim and 2 to 4 mistakes. Dose ("what usually works") comes from dose records (task K4), not from the catalogue.

## Review states (D-21)

| State                | Meaning                                       | Ships |
| -------------------- | --------------------------------------------- | ----- |
| `draft`              | written, not checked                          | no    |
| `source-checked`     | Azhar confirmed the source supports the entry | yes   |
| `clinician-reviewed` | a clinician checked it (later)                | yes   |
| `rejected`           | refused, reason in `notes`                    | no    |

`published()` returns only shipping records whose references (source, muscle, claim, cue) also ship. The app reads `published()`, never `allRecords`.

## Add a record

1. Put it in a new or existing file under `data/<record>/`, with `review.state: "draft"`.
2. New file: add one import and one spread line in `src/data.ts`.
3. Every claim, cue, fault and exercise link needs a `sourceId`; add the source under `data/sources/` (DOI, PMID or URL, plus licence). Paraphrase and cite; never paste source text.
4. `pnpm test`. `validate()` reports broken references, grades, cue length (12 words) and body-map slugs.
5. Review sets `state` to `source-checked` with `reviewer` and `date`.

## How to review

1. `pnpm --filter @openphysio/knowledge review` writes `packages/knowledge/review.html` (gitignored). Open it in a browser. Each entry shows its fields in plain words, its source with links, what it points at, and what to check. Raw JSON is behind a toggle.
2. Per entry choose `source-checked`, `rejected` or `leave as draft`, and add notes. Choices are kept in the browser. Filters: file, state, "Needs a decision".
3. Click "Download decisions" (saves `review-decisions.json`).
4. `pnpm --filter @openphysio/knowledge apply-review path/to/review-decisions.json` updates the data files (reviewer defaults to Azhar, `--reviewer Name` to change; date is today) and runs validation. `clinician-reviewed` is refused unless `--clinician` is passed. Unknown ids or files refuse the whole file, nothing is written. Applying the same file again changes nothing. `leave as draft` clears reviewer and date.
5. Review the diff, then commit the data files.

Files are rewritten as 2-space JSON with a trailing newline, so the first apply on a hand-formatted file may reformat it once.
