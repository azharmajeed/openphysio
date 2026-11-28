# Exercise demo media: sources and licences (phase 1)

Researched 2026-11-28 in two passes: a first background run, then a second session that added Everkinetic, re-checked the licence facts and merged the results. Phase 2 (section 8) collected the media Azhar chose. Scope: find licensed short demonstrations (looping video, GIF, or start/end image pairs) for the 131 exercises in `packages/catalog/src/exercises.json`, and for the guided assessment tests in PRD-003 (D-23). Not legal advice.

Constraints from `AGENTS.md` and D-8: never copy or re-host trainer content; YouTube is embed or link only; no AGPL code from wger or ExerciseDB (data only); no paid credits without approval; own generation (HY-Motion) is deferred, no GPU spend this milestone, the app shows the "film it" flag until clips exist.

## Summary

- The 131 catalogue ids are **105 movements** and **26 session templates** (8 runs, 7 swims, 3 bike, 3 elliptical, 2 rower, 3 pool running). Templates are sessions, not one movement: an icon per modality serves them better than a demo.
- **free-exercise-db images are not cleared.** The upstream project they were copied from says in its CONTRIBUTING file that the images "have been scrapped off the internet", that it does not own the copyright and advises against commercial use (checked 2026-11-28). The free-exercise-db maintainer says he does not know where they came from (issue #2). Commenters point to bodybuilding.com and ExRx. A repo-level Unlicense cannot clear that. Names and muscle data from it are facts and stay.
- **Everkinetic** (CC BY-SA 4.0 on GitHub, 289 exercises, start/end line drawings as SVG and PNG, 30–50 KB each) is the cleanest consistent set and the original source of wger's line drawings. The first pass listed it but did not count it.
- Coverage of the 105 movements from cleared sources (Everkinetic, wger, Commons CDC GIFs), by name and movement, before visual checks: **59 exact, 16 close, 17 only in free-exercise-db (not cleared), 13 with nothing.** The remaining gaps are mostly rehab drills and plyometrics, which matter most for a physio app.

## 1. Source table

"Verified" marks facts the second pass re-checked against the live source on 2026-11-28.

| Source | Licence | Redistribute inside AGPL-3.0 app? | Attribution | Format and size | Match method | Coverage of the 105 movements |
| --- | --- | --- | --- | --- | --- | --- |
| free-exercise-db (yuhonas, fork of wrkout/exercises.json) | Repo: Unlicense. **Images not cleared** (verified): upstream wrkout/exercises.json CONTRIBUTING says the images were scraped off the internet, it does not own the copyright and advises against commercial use; yuhonas issue #2 says he does not know their source; issue #13 asks for them to be removed. | **No** for the images. Names, equipment and muscle lists (facts) are fine and already in the catalogue. | n/a | 2 JPG per exercise (start/end), 30–70 KB. 876 entries. | `fed` id in `curated.ts` (69 of 131), more by name | 88 of 105 by name or approx; **17 movements have no other source** |
| Everkinetic ([everkinetic/data](https://github.com/everkinetic/data)) | CC BY-SA 4.0 (verified: repo LICENSE.md). Commons copies of the same drawings are often tagged CC BY-SA 3.0; take files from the GitHub repo, not Commons. | Yes as separate assets with attribution. ShareAlike applies to adaptations (e.g. animating a pair). CC BY-SA 4.0 is one-way compatible with GPLv3. | Required: "Everkinetic (Greg Priday), CC BY-SA 4.0" plus link and any changes. | Start ("relaxation") and end ("tension") line drawings, SVG and PNG, 30–50 KB each (verified). Use `dist/` only, which the build script copies from `src/exercises`; ignore `src/images-ai` and `src/images-png-unknown`. 289 exercises. | Name and movement, by hand | **43** (23 as best option) |
| wger (wger.de API) | Per file (verified 2026-11-28): images CC BY-SA 4.0 = 301, CC BY-SA 3.0 = 88, CC0 = 6 (395 total; the first pass reported 244 for CC BY-SA 4.0); 46 flagged AI-generated. Videos: all 176 CC BY-SA 4.0. Code is AGPL; we take media only. | Media as separate assets: yes. Prefer CC BY-SA 4.0 and CC0; skip the 88 CC BY-SA 3.0 files (not GPL-compatible) unless Azhar accepts them as separate assets. | Required: author, licence, source link, changes. Many records have a blank `license_author`: attribute to "wger.de contributors" plus the exercise URL. | 395 images (PNG/WebP/JPG, about 35 KB, 1–9 per exercise, not always start/end pairs). 176 videos over 92 exercises (verified), 1080p H.264, about 16 s average (max 46 s), 0.6–31 MB, about 10 MB average: too big to bundle. | `/api/v2/exerciseinfo/` names and aliases; first pass and second pass matched separately | **65** anywhere (first pass: 45; the second pass counted close variants and found more by id); 50 as best option, **24 with a video** |
| Wikimedia Commons | Per file. CDC "strength training for older adults" GIFs: public domain (US government). Everkinetic-derived PNG pairs: CC BY-SA 3.0 on Commons (use the GitHub 4.0 copies instead). A few CC BY clips (e.g. `Squat - exercise demonstration video.webm`, CC BY 3.0). | Public domain and CC BY: yes. CC BY-SA 3.0: avoid. | Per file, from the file page. | CDC GIFs about 25–30 KB; WebM 0.5–6 MB. | Per-file search; the API throttled both passes, so this is a sample | About 14 CDC GIFs (mostly approximate, older-adult versions); best option for 3 (hamstring stretch, quad stretch, jumping jack candidate) |
| ExerciseDB / exercisedb.dev (AscendAPI) and similar GIF APIs | Proprietary. Content is the provider's property; access is a revocable licence; storing media is prohibited. Paid tiers. | **No.** Also a hard rule: no AGPL ExerciseDB code. | n/a | GIF | n/a | Not used |
| MuscleWiki API | Proprietary; paid key for own apps; no caching or redistribution. | **No** | n/a | Streamed video | n/a | Not used |
| GymVisual-derived GIF sets, wrkout.xyz | Proprietary (GymVisual copyright; wrkout.xyz is a paid product by the wrkout maintainer). | **No** | n/a | GIF, 3D renders | n/a | Not used |
| YouTube embeds with start/end times (fallback) | Creator's video, YouTube ToS. Embed or link only, never download. | Yes as an embed (no copy). Needs network; can vanish or block embedding. | YouTube player shows it. | Stream | Hand-picked; K5 in `packages/knowledge` already drafts segments (`glute_bridge`/`banded_hip_lift`, `backward_walk`) | Hand effort (see 4) |
| Own clips (D-8) | Ours (HY-Motion output or self-filmed). HY-Motion licence territory question still open (issue #49 in its repo). | Yes, once the licence is checked. | None | Short loops, one consistent style | n/a | Up to all. Deferred: GPU and Azhar's approval per batch. |

## 2. Coverage per source

Counts over the 105 movements. Session templates are listed separately below.

| Source | Exact | Close or approximate | Total |
| --- | --- | --- | --- |
| Everkinetic (CC BY-SA 4.0) | 39 | 4 | 43 |
| wger (any licence; filter per file in phase 2) | 51 | 14 | 65 |
| Commons CDC GIFs | about 4 | about 10 | 14 |
| **Best cleared option** (Everkinetic, wger or CDC) | **59** | **16** | **75 of 105** |
| Only free-exercise-db (not cleared) | | | 17 |
| Nothing found | | | 13 |

The second pass matched by name, alias and movement and has not yet looked at every image, so exact versus close may shift by a few in phase 2. Where the two passes disagreed (wger counts, image licence counts, video counts), the second pass re-queried the API and its numbers are used here.

**Session templates (26):** free-exercise-db has treadmill, stationary bike, elliptical and rowing photos (not cleared); wger has one "Stationary bike cardio" image. Nothing for swimming or pool running. Recommendation: one icon or illustration per modality from the UI design work, not stock media.

## 3. Coverage table (exercise id to best permitted option)

Order of preference: wger exact with video, then Everkinetic exact (consistent start/end pairs), then wger exact image, then CDC GIF, then close matches. free-exercise-db is shown for reference but is never the "best permitted" option. "wger" cells show the wger exercise id where the second pass found it; "(v0.1 run)" marks a first-pass match without an id. "(check)" means the name fits but the picture needs a look in phase 2. "AI image" marks wger images flagged as AI-generated.

| id | Everkinetic (CC BY-SA 4.0) | wger | Commons CDC | free-exercise-db (not cleared) | Best permitted option |
| --- | --- | --- | --- | --- | --- |
| bodyweight_squat | - | 615 Squats (4 videos) | Squat (chair, approx) | Bodyweight_Squat (mapped) | wger 615 Squats (4 videos) |
| goblet_squat | - | 203 Dumbbell Goblet Squat (3 img) | - | Goblet_Squat (mapped) | wger 203 Dumbbell Goblet Squat (3 img) |
| back_squat | Barbell Squat | 1801 Barbell Full Squat | - | Barbell_Squat (mapped) | Everkinetic Barbell Squat |
| leg_press | Leg Press | 371 Leg Press (3 videos) | - | Leg_Press (mapped) | wger 371 Leg Press (3 videos) |
| dumbbell_lunge | Lunges: Dumbbell | 205 Dumbbell Lunges Standing (2 videos) | Lunge (bodyweight, approx) | Dumbbell_Lunges (mapped) | wger 205 Dumbbell Lunges Standing (2 videos) |
| reverse_lunge | Lunges: Dumbbell (Rear) | 1651 Dumbbell Rear Lunge | - | Dumbbell_Rear_Lunge (mapped) | Everkinetic Lunges: Dumbbell (Rear) |
| walking_lunge | Lunges: Dumbbell (Walking) | 206 Dumbbell Lunges Walking (1 video) | - | Bodyweight_Walking_Lunge (mapped) | wger 206 Dumbbell Lunges Walking (1 video) |
| split_squat | - | 1593 Smith Machine Split Squat (5 videos) | - | Split_Squats (mapped) | wger 1593 Smith Machine Split Squat (5 videos) (close) |
| dumbbell_split_squat | - | 1706 Bulgarian Squat with Dumbbells | - | Split_Squat_with_Dumbbells (mapped) | wger 1706 Bulgarian Squat with Dumbbells (close) |
| step_up | Step Ups: Dumbbell | 981 Step-ups (AI image) | Step up (approx) | Step-up_with_Knee_Raise (mapped) | Everkinetic Step Ups: Dumbbell |
| romanian_deadlift | Romanian Dead Lift | 507 Romanian Deadlift (3 videos) | - | Romanian_Deadlift (mapped) | wger 507 Romanian Deadlift (3 videos) |
| dumbbell_rdl | Dead Lifts: Dumbbell | 1652 Dumbbell Romanian Deadlift | - | Stiff-Legged_Dumbbell_Deadlift (mapped) | wger 1652 Dumbbell Romanian Deadlift |
| deadlift | Dead Lifts: Barbell | 184 Deadlifts (1 video) | - | Barbell_Deadlift (mapped) | Everkinetic Dead Lifts: Barbell |
| glute_bridge | Bridging | 265 Glute Bridge | - | Butt_Lift_Bridge (mapped) | Everkinetic Bridging |
| single_leg_glute_bridge | Bridging (two-leg) | approx (v0.1 run) | - | Single_Leg_Glute_Bridge (mapped) | Everkinetic Bridging (two-leg) (close) |
| hip_thrust | - | 294 Hip Thrust (2 videos) | - | Barbell_Hip_Thrust (mapped) | wger 294 Hip Thrust (2 videos) |
| banded_hip_lift | - | 294 Hip Thrust | - | Hip_Lift_with_Band (mapped) | wger 294 Hip Thrust (close) |
| seated_leg_curl | Seated Leg Curl | 366 Leg Curls (sitting) (1 video) | Knee curl (approx) | Seated_Leg_Curl (mapped) | wger 366 Leg Curls (sitting) (1 video) |
| lying_leg_curl | Lying Leg Curl Machine | 365 Leg Curls (laying) (2 videos) | - | Lying_Leg_Curls (mapped) | wger 365 Leg Curls (laying) (2 videos) |
| nordic_curl | - | - | - | Natural_Glute_Ham_Raise (mapped) | Not cleared: only free-exercise-db (Natural_Glute_Ham_Raise (mapped)) |
| leg_extension | Leg Extensions | 369 Leg Extension | Knee extension | Leg_Extensions (mapped) | Everkinetic Leg Extensions |
| calf_raise | - | 622 Standing Calf Raises (2 videos) | Toe stand (approx) | Standing_Calf_Raises (name) | wger 622 Standing Calf Raises (2 videos) |
| dumbbell_calf_raise | Standing Calf Raise with Dumbbell | - | - | Standing_Dumbbell_Calf_Raise (mapped) | Everkinetic Standing Calf Raise with Dumbbell |
| banded_calf_raise | Calf Raises with Band | - | - | Calf_Raises_-_With_Bands (mapped) | Everkinetic Calf Raises with Band |
| seated_calf_raise | Seated Calf Raise using Machine | 590 Sitting Calf Raises (1 video) | - | Seated_Calf_Raise (mapped) | wger 590 Sitting Calf Raises (1 video) |
| clam | - | - | - | - | GAP |
| lateral_band_walk | - | 2618 Hip-Out/Hip-In Lateral Steps (check) | - | Monster_Walk (approx) | Not cleared: only free-exercise-db (Monster_Walk (approx)) |
| wall_sit | - | 1733 Isometric Squat to Failure (check: wall?) | - | - | wger 1733 Isometric Squat to Failure (check: wall?) (close) |
| pushup | Push Up: Body Weight | 1551 Push-Up | - | Pushups (mapped) | Everkinetic Push Up: Body Weight |
| incline_pushup | - | - | Wall push-up (approx) | Incline_Push-Up (mapped) | Commons CDC GIF: Wall push-up (approx) (close) |
| feet_elevated_pushup | Push Up: Bench (Feet Elevated) | 1112 Push-Ups / Decline | - | Push-Ups_With_Feet_Elevated (mapped) | Everkinetic Push Up: Bench (Feet Elevated) |
| close_grip_pushup | Close Triceps Pushup | - | - | Push-Ups_-_Close_Triceps_Position (mapped) | Everkinetic Close Triceps Pushup |
| dumbbell_bench_press | Bench Press: Dumbbell | yes (v0.1 run) | - | Dumbbell_Bench_Press (mapped) | Everkinetic Bench Press: Dumbbell |
| dumbbell_fly | Dumbbell Flys | 238 Fly With Dumbbells (1 video) | - | Dumbbell_Flyes (mapped) | wger 238 Fly With Dumbbells (1 video) |
| dumbbell_shoulder_press | Dumbbell Shoulder Press | 567 Shoulder Press, Dumbbells (5 videos) | Overhead press | Standing_Dumbbell_Press (mapped) | wger 567 Shoulder Press, Dumbbells (5 videos) |
| band_shoulder_press | - | 567 (dumbbell version) | - | Shoulder_Press_-_With_Bands (mapped) | wger 567 (dumbbell version) (close) |
| dumbbell_lateral_raise | Lateral Dumbbell Raises | 348 Lateral Raises (1 video) | - | Side_Lateral_Raise (mapped) | wger 348 Lateral Raises (1 video) |
| band_lateral_raise | - | 348 (dumbbell version) | - | Lateral_Raise_-_With_Bands (mapped) | wger 348 (dumbbell version) (close) |
| dumbbell_reverse_fly | Bent Over Rear Deltoid Raise | 487 Rear Delt Raises | - | Reverse_Flyes (mapped) | wger 487 Rear Delt Raises |
| band_pull_apart | Back Flys with Exercise Band (check) | - | - | Band_Pull_Apart (mapped) | Everkinetic Back Flys with Exercise Band (check) (close) |
| face_pull | - | 222 Facepull (2 videos) | - | Face_Pull (mapped) | wger 222 Facepull (2 videos) |
| pullup | Pull Ups | 475 Pull-ups (1 video) | - | Pullups (mapped) | wger 475 Pull-ups (1 video) |
| lat_pulldown | Pull Down: Wide Bar | 2623 Plate-Loaded Lat Pulldown (3 videos) | - | Wide-Grip_Lat_Pulldown (mapped) | wger 2623 Plate-Loaded Lat Pulldown (3 videos) |
| dumbbell_row | - | 81 Bent Over Dumbbell Rows (Single Arm) (1 video) | Upward row (approx) | One-Arm_Dumbbell_Row (mapped) | wger 81 Bent Over Dumbbell Rows (Single Arm) (1 video) |
| bent_over_dumbbell_row | - | 2669 Bent Over Dumbbell Rows (Two Arms) (1 video) | - | Bent_Over_Two-Dumbbell_Row (mapped) | wger 2669 Bent Over Dumbbell Rows (Two Arms) (1 video) |
| barbell_row | Bent Over Row with Barbell | 83 Bent Over Rowing (3 videos) | - | Bent_Over_Barbell_Row (mapped) | wger 83 Bent Over Rowing (3 videos) |
| seated_cable_row | Seated Cable Rows | 1117 Seated Cable Row (2 videos) | - | Seated_Cable_Rows (mapped) | wger 1117 Seated Cable Row (2 videos) |
| band_row | - | 1117 (cable version) | - | - | wger 1117 (cable version) (close) |
| inverted_row | Body Row | 1198 Inverted Rows | - | Inverted_Row (mapped) | Everkinetic Body Row |
| dumbbell_curl | Biceps Curl: Dumbbell | 92 Biceps Curls With Dumbbell (1 video) | Biceps curl | Dumbbell_Bicep_Curl (mapped) | wger 92 Biceps Curls With Dumbbell (1 video) |
| hammer_curl | Biceps Curl: Dumbbell (Hammer) | 272 Hammer Curls (1 video) | - | Hammer_Curls (mapped) | wger 272 Hammer Curls (1 video) |
| triceps_pushdown | Triceps Pushdown: Cable | 1185 Triceps Pushdown | - | Triceps_Pushdown (mapped) | Everkinetic Triceps Pushdown: Cable |
| triceps_kickback | Triceps Kickback with Dumbbell | 655 Tricep Dumbbell Kickback (4 videos) | - | Tricep_Dumbbell_Kickback (mapped) | wger 655 Tricep Dumbbell Kickback (4 videos) |
| bench_dip | Bench Dips | 197 Dips Between Two Benches | - | Bench_Dips (mapped) | Everkinetic Bench Dips |
| dead_bug | - | - | - | Dead_Bug (mapped) | Not cleared: only free-exercise-db (Dead_Bug (mapped)) |
| bird_dog | - | 1572 Bird Dog | - | - | wger 1572 Bird Dog |
| plank | - | 458 Plank (9 img) | - | Plank (mapped) | wger 458 Plank (9 img) |
| side_plank | Side Plank | - | - | Side_Bridge (mapped) | Everkinetic Side Plank |
| hollow_hold | - | 297 Hollow Hold (AI image only) | - | - | wger 297 Hollow Hold (AI image only) (close) |
| superman | Supermans | - | - | Superman (mapped) | Everkinetic Supermans |
| back_extension | Hyperextensions | 301 Hyperextensions | Floor back extensions (approx) | Hyperextensions_With_No_Hyperextension_Bench (mapped) | Everkinetic Hyperextensions |
| reverse_hyper | Old School Reverse Extensions (check) | - | - | Reverse_Hyperextension (mapped) | Everkinetic Old School Reverse Extensions (check) (close) |
| cable_pallof_press | - | 1194 Pallof Press (2 of 3 img AI) | - | Pallof_Press (mapped) | wger 1194 Pallof Press (2 of 3 img AI) |
| band_pallof_press | - | 1194 (cable version) | - | Pallof_Press (approx) | wger 1194 (cable version) (close) |
| mountain_climber | - | - | - | Mountain_Climbers (mapped) | Not cleared: only free-exercise-db (Mountain_Climbers (mapped)) |
| hanging_leg_raise | - | 979 Leg raises pull up bar (AI image only) | - | Hanging_Leg_Raise (mapped) | wger 979 Leg raises pull up bar (AI image only) |
| cable_crunch | Seated Ab Crunch with Cable (ours may be kneeling) | - | - | Cable_Crunch (mapped) | Everkinetic Seated Ab Crunch with Cable (ours may be kneeling) (close) |
| crunch | Crunches | 167 Crunches | Abdominal curl | Crunches (mapped) | wger 167 Crunches |
| cat_cow | - | - | - | Cat_Stretch (mapped) | Not cleared: only free-exercise-db (Cat_Stretch (mapped)) |
| farmer_carry | - | - | - | Farmers_Walk (name) | Not cleared: only free-exercise-db (Farmers_Walk (name)) |
| tibialis_raise | - | - | - | - | GAP |
| banded_tibialis_raise | - | - | - | - | GAP |
| backward_walk | - | - | - | - | GAP |
| terminal_knee_extension | - | 2494 Band Terminal Knee extension (2 img) | - | - | wger 2494 Band Terminal Knee extension (2 img) |
| spanish_squat | - | - | - | - | GAP |
| step_down | - | - | - | - | GAP |
| single_leg_balance | - | - | - | - | GAP |
| straight_leg_raise | - | 377 Leg Raises, Lying is two-leg (variant) | - | - | GAP |
| hamstring_stretch | - | 1870 Lying Hamstring Stretch with Band (check ours) | Hamstring stretch | Hamstring_Stretch (mapped) | Commons CDC GIF: Hamstring stretch (public domain) |
| calf_stretch | - | 1239 Standing Calf Stretch | - | Calf_Stretch_Hands_Against_Wall (mapped) | wger 1239 Standing Calf Stretch |
| kneeling_hip_flexor_stretch | - | 1867 Hip Flexor Stretch (check kneeling) | - | Kneeling_Hip_Flexor (mapped) | wger 1867 Hip Flexor Stretch (check kneeling) |
| quad_stretch | - | 2687 Quadriceps Stretch (check standing) | Quad stretch | Quad_Stretch (name) | wger 2687 Quadriceps Stretch (check standing) |
| knee_to_wall | - | 1804 ankle dorsiflexion rocks | - | - | wger 1804 ankle dorsiflexion rocks (close) |
| ankle_circles | Ankle Circles | approx (v0.1 run) | - | Ankle_Circles (mapped) | Everkinetic Ankle Circles |
| arm_circles | - | - | - | Arm_Circles (mapped) | Not cleared: only free-exercise-db (Arm_Circles (mapped)) |
| leg_swing | - | - | - | - | GAP |
| inchworm | - | - | - | Inchworm (mapped) | Not cleared: only free-exercise-db (Inchworm (mapped)) |
| hip_circles | - | 1862 Hip Circles | - | Standing_Hip_Circles (mapped) | wger 1862 Hip Circles |
| worlds_greatest_stretch | - | 1868 Lunge with Twist Stretch | - | - | wger 1868 Lunge with Twist Stretch (close) |
| high_knees | - | 983 High knees | - | - | wger 983 High knees |
| butt_kicks | - | 1285 Talons fesses (= butt kicks) | - | Double_Leg_Butt_Kick (approx) | wger 1285 Talons fesses (= butt kicks) |
| jumping_jack | - | 320 Jumping Jacks (AI images) | - | - | Commons Jumping jack Animation.gif (check licence) |
| glute_activation_walk | - | - | - | Monster_Walk (approx) | Not cleared: only free-exercise-db (Monster_Walk (approx)) |
| pogo_hop | - | - | - | - | GAP |
| single_leg_pogo | - | - | - | - | GAP |
| jump_rope | - | - | - | Rope_Jumping (name) | Not cleared: only free-exercise-db (Rope_Jumping (name)) |
| a_skip | - | - | - | Fast_Skipping (approx) | Not cleared: only free-exercise-db (Fast_Skipping (approx)) |
| squat_jump | - | - | - | Freehand_Jump_Squat (name) | Not cleared: only free-exercise-db (Freehand_Jump_Squat (name)) |
| box_jump | - | - | - | Front_Box_Jump (name) | Not cleared: only free-exercise-db (Front_Box_Jump (name)) |
| broad_jump | - | - | - | Standing_Long_Jump (name) | Not cleared: only free-exercise-db (Standing_Long_Jump (name)) |
| lateral_bound | - | - | - | Lateral_Bound (mapped) | Not cleared: only free-exercise-db (Lateral_Bound (mapped)) |
| split_jump | - | - | - | - | GAP |
| single_leg_hop | - | - | - | Single-Leg_Hop_Progression (approx) | Not cleared: only free-exercise-db (Single-Leg_Hop_Progression (approx)) |
| depth_drop_landing | - | - | - | Linear_Depth_Jump (approx) | Not cleared: only free-exercise-db (Linear_Depth_Jump (approx)) |
| skater_hop | - | - | - | - | GAP |
| run_easy | - | - | - | Jogging_Treadmill (approx) | Modality icon (session template, see section 2) |
| run_recovery | - | - | - | Jogging_Treadmill (approx) | Modality icon (session template, see section 2) |
| run_long | - | - | - | Jogging_Treadmill (approx) | Modality icon (session template, see section 2) |
| run_strides | - | - | - | Running_Treadmill (approx) | Modality icon (session template, see section 2) |
| run_fartlek | - | - | - | Jogging_Treadmill (approx) | Modality icon (session template, see section 2) |
| run_tempo | - | - | - | Jogging_Treadmill (approx) | Modality icon (session template, see section 2) |
| run_intervals | - | - | - | Running_Treadmill (approx) | Modality icon (session template, see section 2) |
| run_hills | - | - | - | Running_Treadmill (approx) | Modality icon (session template, see section 2) |
| swim_easy | - | - | - | - | Modality icon (session template, see section 2) |
| swim_drills | - | - | - | - | Modality icon (session template, see section 2) |
| swim_intervals | - | - | - | - | Modality icon (session template, see section 2) |
| swim_kick | - | - | - | - | Modality icon (session template, see section 2) |
| swim_pull | - | - | - | - | Modality icon (session template, see section 2) |
| swim_endurance | - | - | - | - | Modality icon (session template, see section 2) |
| swim_mixed | - | - | - | - | Modality icon (session template, see section 2) |
| stationary_bike_easy | - | - | - | Bicycling_Stationary (name) | Modality icon (session template, see section 2) |
| stationary_bike_intervals | - | - | - | Bicycling_Stationary (name) | Modality icon (session template, see section 2) |
| stationary_bike_long | - | - | - | Bicycling_Stationary (name) | Modality icon (session template, see section 2) |
| elliptical_easy | - | - | - | Elliptical_Trainer (name) | Modality icon (session template, see section 2) |
| elliptical_intervals | - | - | - | Elliptical_Trainer (name) | Modality icon (session template, see section 2) |
| elliptical_long | - | - | - | Elliptical_Trainer (name) | Modality icon (session template, see section 2) |
| rower_easy | - | - | - | Rowing_Stationary (name) | Modality icon (session template, see section 2) |
| rower_intervals | - | - | - | Rowing_Stationary (name) | Modality icon (session template, see section 2) |
| aqua_jog_easy | - | - | - | - | Modality icon (session template, see section 2) |
| aqua_jog_intervals | - | - | - | - | Modality icon (session template, see section 2) |
| aqua_jog_long | - | - | - | - | Modality icon (session template, see section 2) |

### Gaps

**Nothing found in any source (13):** clam, tibialis_raise, banded_tibialis_raise, backward_walk (K5 has a draft YouTube segment), spanish_squat, step_down, single_leg_balance, straight_leg_raise (a CC BY-SA 3.0 Commons file exists, not used under the GPL-compatibility rule), leg_swing, pogo_hop, single_leg_pogo, split_jump, skater_hop.

**Only in free-exercise-db, so not cleared (17):** nordic_curl, lateral_band_walk, glute_activation_walk, dead_bug, mountain_climber, cat_cow, farmer_carry, arm_circles, inchworm, jump_rope, a_skip, squat_jump, box_jump, broad_jump, lateral_bound, single_leg_hop, depth_drop_landing. These stay "film it" unless Azhar accepts the provenance risk.

The first pass listed 27 gaps over all 131 ids, including the 10 swim and pool-running templates. Over the 105 movements it had 17; the second pass closes wall_sit, band_row, knee_to_wall and worlds_greatest_stretch with close wger matches, and moves the free-exercise-db-only items out of "covered".

Most gaps are rehab drills (Spanish squat, tibialis raise, step-down, single-leg balance, clamshell, straight leg raise) and jumps. No free library covers them well; own generation (D-8) or a vetted YouTube segment are the realistic routes.

## 3a. Assessment test movements (PRD-003, D-23)

PRD-003 needs a demo for each guided test. Tests are knowledge records, not catalogue ids, so this is coverage of the movements the PRD names. Camera-measured tests also need a "how to set up the phone" picture (distance, angle, framing), which no library has; that is our own illustration or a generated clip.

| Test (PRD-003) | Closest cleared media | Match | Notes |
| --- | --- | --- | --- |
| Ankle dorsiflexion, knee-to-wall | wger 1804 ankle dorsiflexion rocks | close | No library shows the measured lunge-to-wall with tape; gap for a true test demo |
| Hip flexion | wger 1452 Knee to Chest Stretch | close | Supine knee-to-chest |
| Hip rotation | wger 1869 Lying Figure Four Stretch | close | Nothing shows a seated or prone rotation test |
| Hamstring length (straight-leg raise) | Commons CDC hamstring stretch GIF | close | The passive SLR test itself: gap (Commons file is CC BY-SA 3.0) |
| Hip flexor length (Thomas test) | none | gap | |
| Thoracic rotation | wger 1868 Lunge with Twist Stretch | close | Seated or quadruped rotation test: gap |
| Shoulder flexion and rotation | wger 1835 External Rotation Stretch | close | Standing flexion against a wall: gap |
| Bodyweight squat | wger 615 Squats (4 videos) | exact | |
| Single-leg squat | wger 456 Pistol Squat | close | A pistol is deeper than a screening single-leg squat |
| Step-down | none | gap | Same gap as the catalogue's step_down |
| Split squat | wger 1593 Smith Machine Split Squat (videos) | close | |
| Hip hinge | wger 507 Romanian Deadlift (videos); Everkinetic Romanian Dead Lift | exact | A dowel hip-hinge test is a variant |
| Push-up | Everkinetic Push Up: Body Weight | exact | |
| Single-leg balance | none | gap | |
| Single-leg calf raises to fatigue | wger 622 Standing Calf Raises (two-leg, videos) | close | |
| Single-leg bridge | Everkinetic Bridging (two-leg) | close | |
| Side plank | Everkinetic Side Plank | exact | |
| Trunk endurance holds (front plank, back extensor hold) | wger 458 Plank; Everkinetic Hyperextensions or Supermans | exact / close | A floor or bench Biering-Sørensen hold: close |
| Wall sit | wger 1733 Isometric Squat to Failure | close (check) | |
| Hop tests (single, triple, crossover hop for distance) | none | gap | Same gap as the catalogue's hops |
| Walk or run test | n/a | icon | A timed walk or run needs an icon, not a demo |

Summary: of 21 named test movements, 5 have an exact cleared demo, 11 a close one, 4 none, and 1 needs an icon. The tests that need precise positions (Thomas test, passive SLR, knee-to-wall with tape, rotation tests, hop tests) are the clearest case for own clips or our own illustrations.

## 4. Embed-only YouTube fallback (examples, not vetted)

Search results only; channel and embeddability not verified, and none is from a named clinic. Each needs vetting (channel authority, embeds allowed, start second) before use. Use `https://www.youtube.com/embed/<id>?start=<s>&end=<e>` (or the IFrame API to loop) and never download.

- Bird dog and dead bug (covers `bird_dog`, `dead_bug`): `a7h-3nBM8k8`, `oV1_T-5ksj8`
- Bird dog and dead bug progressions, chiropractor channel: `w2qcdzJBVB0`
- Clamshell, physio explainer (covers the `clam` gap): `6a2Yd7c7vwY`

Trade-offs: no storage or licence work, but needs network, is not a clean 2-5 s loop, shows related links, can vanish, and the creator's cues may conflict with ours. Fine as an optional "watch" link on rehab gap exercises, poor as the main session-card demo.


## 5. Licence and risk notes

1. **free-exercise-db images: excluded by default.** The second pass found the upstream's own statement that the images were scraped and are not owned (wrkout/exercises.json CONTRIBUTING, quoted in wrkout issue #305). That moves it from "provenance unknown" to "known not cleared". Shipping or hot-linking them in an AGPL app would distribute third-party photos without permission. Hot-linking does not remove the risk.
2. **Everkinetic and wger are the clean core.** Rules for phase 2: take Everkinetic files from the GitHub repo (CC BY-SA 4.0), not from Commons copies tagged 3.0; take wger files that are CC BY-SA 4.0 or CC0; exclude `is_ai_generated` images unless Azhar accepts them; record `license_author` per file (or "wger.de contributors"); ship an attribution list the app shows; keep any adaptation (e.g. a start/end pair turned into a loop) under CC BY-SA 4.0 and marked as changed.
3. **wger videos** (about 10 MB each, up to 31 MB) are not bundled. Store URLs only. Hot-linking from every phone loads a volunteer project; if the app uses them, the self-hosted server should fetch and cache them once (the licence allows it) and serve them to the phone.
4. **CDC GIFs** are US government works (public domain), small and loopable, but only about 14 movements and aimed at older adults (chair squat, wall push-up).
5. The Strava rule is unaffected: no media source here touches Strava data.
6. Size for the bundled route: Everkinetic SVGs for 43 exercises × 2 frames, well under 5 MB; wger thumbnails (400 px) about 35 KB each, about 4 MB for 50 exercises. Total stays under the 20 MB ask-first limit.
7. Start/end pairs are animated by the app (cross-fade, two frames at about 0.8 s). True loops need video or GIF.

## 6. Recommendation and trade-offs

| Option | Licence safety | Quality | Effort | Size |
| --- | --- | --- | --- | --- |
| A. Everkinetic pairs + wger CC BY-SA 4.0/CC0 images (+ CDC GIFs for a few) | High, per-file proof | Two styles: Everkinetic line drawings, wger mixed drawings and photos | Medium: name map, visual checks, attribution list | Under 10 MB |
| A+. A plus wger video URLs (24 exercises) | High | Real motion for a quarter of the list | Low on top of A; server caching later | URLs only |
| B. free-exercise-db JPGs for the 17 otherwise uncovered | **Not cleared** (upstream says scraped, not owned) | Consistent photos | Low | About 2 MB |
| C. YouTube embeds for rehab gaps | High (no copy) | Variable, needs network | Medium per exercise | None |
| D. Own clips (HY-Motion or filming) | Highest once HY-Motion licence checked | One style, matches our cues and the test set-ups | High, plus GPU spend and approval | Small loops |

Recommended: **A+ now** (75 of 105 movements, 16 of 21 test movements at least close), **C via K5** for key rehab gaps, and **D later** for the 30 uncovered movements, the precise test positions and to unify the styles. Do not use B. Store per-exercise `type`, `urls`/`files`, `licence`, `attribution`, `author`, `sourcePage`, `match` and a one-line `check` in `packages/catalog/src/media.json`, next to the existing `demo` field, so a source can be swapped without touching the UI. Nothing in A, A+ or C needs a payment, key or GPU.

## 7. Decisions needed from Azhar

1. **Sources for phase 2:** A+ (recommended), A (images only), or skip to D (GPU)?
2. Accept "close" matches (same movement, different equipment, e.g. cable instead of band Pallof press) on the card, or only exact?
3. Accept or exclude wger's AI-generated images (affects hollow_hold, hanging_leg_raise, cable_pallof_press, jumping_jack)?
4. Confirm free-exercise-db images stay out (17 movements remain "film it").
5. Bundle images in the app, or fetch from the server on first run? (No video bundling either way.)
6. Is a YouTube embed acceptable for rehab gaps, and who vets the videos? (K5 already drafts some.)
7. Approve a later D-8 batch (GPU) for the gaps and test set-ups, after the HY-Motion licence check?
8. Run, swim, bike, elliptical, rower and pool sessions: a modality icon instead of demo media?

## 8. Phase 2 result (collected 2026-11-28)

Azhar's choices: A+ (Everkinetic, wger CC BY-SA 4.0 and CC0 images, CDC GIFs, wger video URLs); close matches allowed and labelled; wger AI images allowed and flagged; images bundled, videos as URLs; free-exercise-db images stay out; gaps get unvetted YouTube embed candidates only; session templates get an icon, no media.

Data: `packages/catalog/src/media.json` (exported as `exerciseMedia`), bundled files in `packages/catalog/media/` (117 files, 5.4 MB), test `packages/catalog/src/media.test.ts`.

**Coverage, measured after looking at every picked image and one frame of every picked video:** 75 of 105 movements have media: 55 with an exact match and 20 close only (each close entry says what differs). 30 have none. 26 session templates are listed as templates. 104 media entries in total: 40 Everkinetic image pairs, 26 wger images (4 flagged AI-generated), 8 CDC GIFs and 30 wger video entries (URLs only). The test prints this report on every run and never fails on coverage.

**Changes from the phase 1 estimate (59 exact, 16 close, 13 gaps plus 17 free-exercise-db-only):**

- **wger provenance filter.** Some wger images are tagged CC BY-SA 4.0 but their own source field points to a commercial site: `liftmanual.com` (the only lateral band walk image), `docteur-fitness.com` (Smith machine split squat), `workoutguru.fit` (barbell squat) and `ete-indien-editions.fr` (one butt-kick image). Uploaders cannot relicense those, so they are excluded. `lateral_band_walk` and `glute_activation_walk` are gaps again. A Flickr-sourced calf stretch photo (licence not checked) is skipped too.
- **Commercial-looking 3D renders.** Several wger uploads are 3D figures with red-highlighted muscles in the style of commercial exercise sets, with no source stated. Where Everkinetic, CDC or a wger video covers the exercise they are not used. They are not used anywhere in this data.
- **Original authors over uploaders.** The wger heel-raise image is credited to its Commons author (BruceBlaus, CC BY-SA 4.0), not the wger uploader.
- **Videos checked from a frame.** Several wger videos are loaded or seated versions (squat with a barbell, seated dumbbell press, calf raise on a machine, plate-loaded pulldown) and are labelled close for our bodyweight, standing or cable versions.
- **Unflagged AI look.** The wall sit image is not flagged by wger but looks AI-generated; its check says so.
- **Everkinetic gaps.** 20 Everkinetic entries ship without images, including the standing dumbbell calf raise, so that one uses the wger heel raise (close: no dumbbells).

**Still without media (30):** nordic_curl, clam, lateral_band_walk, glute_activation_walk, dead_bug, mountain_climber, cat_cow, farmer_carry, tibialis_raise, banded_tibialis_raise, backward_walk (K5 has a draft YouTube segment), spanish_squat, step_down, single_leg_balance, straight_leg_raise, arm_circles, leg_swing, inchworm, and all 12 plyometric exercises (pogo_hop, single_leg_pogo, jump_rope, a_skip, squat_jump, box_jump, broad_jump, lateral_bound, split_jump, single_leg_hop, depth_drop_landing, skater_hop).

**YouTube watch candidates (`watch` in media.json, all `vetted: false`):** 10 exercises (clam, lateral_band_walk, glute_activation_walk, tibialis_raise, spanish_squat, step_down, single_leg_balance, straight_leg_raise, nordic_curl, dead_bug) and 6 assessment tests (knee-to-wall, modified Thomas test, lateral step-down test, single, triple and crossover hop tests). They come from search listings only: nobody has watched them, checked the channel or set start and end times. The app should hide them until Azhar marks them vetted. Embed URLs use `youtube-nocookie.com`; nothing is downloaded.

**Attribution:** `credits` in media.json lists every distinct attribution line once (for a credits screen). Each entry also carries its own `attribution`, `author`, `licence` and `sourcePage`, so a card can show the credit next to the image.

## Sources

- free-exercise-db README and issue #2: https://github.com/yuhonas/free-exercise-db , https://github.com/yuhonas/free-exercise-db/issues/2
- wger API (live queries of `/api/v2/exerciseimage/`, `/api/v2/exerciseinfo/`, `/api/v2/license/`): https://wger.de/api/v2/
- Wikimedia Commons API (queries 2026-11-28): https://commons.wikimedia.org
- Everkinetic data (CC-BY-SA-4.0, LICENSE.md and build script checked 2026-11-28): https://github.com/everkinetic/data
- GymMane credits (Everkinetic CC BY-SA 4.0 reuse): https://raw.githubusercontent.com/InlitX/GymMane/master/CREDITS.md
- Gym visual notice: https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/NOTICE.md
- ExerciseDB: https://exercisedb.dev/ , terms: https://exercisedb.notion.site/ExerciseDB-API-Terms-of-Use-226983b728ca8090bf7be79564e4b356
- MuscleWiki API: https://api.musclewiki.com/
- wrkout/exercises.json CONTRIBUTING (images scraped, not owned): https://github.com/wrkout/exercises.json/blob/master/CONTRIBUTING.md , issue #305: https://github.com/wrkout/exercises.json/issues/305
- free-exercise-db issue #13 (image copyright): https://github.com/yuhonas/free-exercise-db/issues/13
- wger video list (`/api/v2/video/`, 176 videos over 92 exercises, checked 2026-11-28): https://wger.de/api/v2/video/
- PRD-003 guided tests (D-23): docs/prd/PRD-003.md
