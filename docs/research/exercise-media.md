# Exercise demo media: sources and licences (phase 1)

Researched 2026-11-28. Research only: no media collected, nothing committed. Scope: find licensed short demonstrations (looping video, GIF, or start/end image pairs) for the 131 exercises in `packages/catalog/src/exercises.json`. Not legal advice.

Constraints from `AGENTS.md` and D-8: never copy or re-host trainer content; YouTube is embed or link only; no AGPL code from wger or ExerciseDB (data only); no paid credits without approval; own generation (HY-Motion) is deferred, no GPU spend this milestone, the app shows the "film it" flag until clips exist.

## 1. Source table

| Source | Licence | Redistribute inside AGPL-3.0 app? | Attribution | Format and size | Match method | Coverage of 131 |
| --- | --- | --- | --- | --- | --- | --- |
| free-exercise-db (yuhonas) | Repo: Unlicense. **Image provenance unverified.** The maintainer said in issue #2 he does not know where the images came from or whether they are royalty-free; a commenter claims they are not (unverified). Upstream wrkout/exercises.json gives no image source either. | Licence-wise yes if the Unlicense is true. In practice a risk: a repo-level Unlicense cannot clear third-party copyright it does not own. | None required by the Unlicense. | 2 JPG per exercise (`0.jpg`, `1.jpg`, start/end), about 35-70 KB each (Pushups 67 KB and 64 KB). 876 entries. Raw GitHub URLs. | Already the catalogue's origin: `fed` id in `curated.ts` (69 of 131). More by name (see 2). | 99 (84 exact or by name, 15 approximate) |
| wger (wger.de API) | Per file. Images: CC BY-SA 4.0 for 244, CC BY-SA 3.0 for 88, CC0 for 6 (licence ids 2, 1, 3). 46 images are flagged AI-generated. Videos: all 176 are licence id 2 (CC BY-SA 4.0), author "Goulart". Code is AGPL, but we take media only. | Media as separate assets under its own licence: yes. ShareAlike applies to adaptations (cropping, GIF conversion), which must stay CC BY-SA 4.0. CC BY-SA 4.0 is one-way compatible with GPLv3 and so with AGPL; CC BY-SA 3.0 is not. Prefer 4.0 and CC0 only. | Required: author, licence, source link, changes. Many image records have a blank `license_author`, so attribute to "wger.de contributors" plus the exercise URL. Keep a per-file attribution file. | 395 images, mostly PNG or WebP, about 35 KB each, 1-9 per exercise (not always start/end pairs). 92 exercises have an MP4 of about 20 s, 7-15 MB each (too big to bundle). | Name match through `/api/v2/exerciseinfo/?language=2`, reviewed by hand. | 45 (37 exact, 8 approximate); 22 with video, 23 image only; 3 have AI-only images |
| Wikimedia Commons | Per file. CDC "strength training for older adults" GIFs: public domain (US government). Everkinetic-derived PNG pairs (e.g. `Push-up-1.png` and `-2.png`, `Calf-raises-1/2.png`): CC BY-SA 3.0. A few CC BY video clips (`Squat - exercise demonstration video.webm`, 565 KB, CC BY 3.0). Many photos are CC BY or CC BY-SA. | Public domain: yes. CC BY: yes with attribution. CC BY-SA 3.0: avoid (GPL-incompatible). CC BY-SA 4.0: as for wger. | Per file, shown on the file page. | Small GIFs (CDC about 25-30 KB), PNG pairs 10-40 KB, WebM 0.5-6 MB. | Per-file search. The API throttled me, so this is a sample, not a full audit. | About 14 usable (CDC set, mostly approximate), plus scattered extras (e.g. Straight Leg Raise, CC BY-SA 3.0). Patchy. |
| Everkinetic (everkinetic/data, via Commons or GymMane) | Repo data: CC BY-SA 4.0 (GitHub). Commons copies: CC BY-SA 3.0. | Yes for the 4.0 copy, as above. | Required. | Stick-figure SVG/PNG pairs, 10-40 KB. About 200 exercises. | Name match; not measured. | Not counted. Could fill some gaps (check per file). |
| ExerciseDB / exercisedb.dev (AscendAPI), "ExerciseDB-style" GIF APIs | Proprietary. Terms say content is the provider's property, access is a revocable licence for the subscription period, and storing data or media is prohibited. Free V1 has "1,500 exercises with GIFs"; its GIF licence is not stated. Paid tiers exist (not priced here). | **No.** Cannot bundle or cache, and the server and clients would need a live key or service. | n/a | GIF | n/a | Not used. Also a hard rule: no AGPL ExerciseDB code. |
| MuscleWiki API | Proprietary. Free Basic plan: 500 calls/month, Playground only; own-app keys need Testing ($10/month) or higher. Video must never be written to disk or a shared cache; no redistribution. | **No** (and costs money). | n/a | Video streamed through the API | n/a | Not used. |
| GymVisual-derived GIF sets (e.g. hasaneyldrm/exercises-dataset) | Copyright Gym visual. Repo says it is redistributed with permission, but the repo grants no rights to us. | **No** without our own licence from Gym visual. | n/a | 180x180 GIF | n/a | Not used. |
| YouTube embeds with start/end times (fallback) | Creator's video, YouTube ToS. Embed or link only, never download. | Yes as an embed (no copy). Needs network, and the video can be removed or blocked from embedding. | YouTube player shows it. | n/a (stream) | Hand-picked per exercise | Hand effort only (see 4) |
| Own clips (D-8) | Ours (HY-Motion output or self-filmed). HY-Motion licence territory question still open (issue #49 in its repo). | Yes, once licence is checked. | None | Short loops, small WebM or GIF | n/a | Up to 131. Deferred: needs GPU and Azhar's approval per batch. |

## 2. Coverage per source

Counts over the 131 catalogue ids.

| Source | Exact (by id, name or movement) | Approximate | Total |
| --- | --- | --- | --- |
| free-exercise-db | 84 (69 through the import `fed` field, 15 more by name) | 15 | 99 |
| wger | 37 | 8 | 45 |
| Commons (CDC GIFs only) | about 4 | about 10 | 14 |
| Union of the three | n/a | n/a | **104 of 131** |
| Gaps (no source) | | | **27** |

Free-exercise-db extras found by name and not in `fed`: quad_stretch (Quad_Stretch), farmer_carry (Farmers_Walk), broad_jump (Standing_Long_Jump), squat_jump (Freehand_Jump_Squat), box_jump (Front_Box_Jump), calf_raise (Standing_Calf_Raises), jump_rope (Rope_Jumping), stationary_bike x3 (Bicycling_Stationary), elliptical x3 (Elliptical_Trainer), rower_easy and rower_intervals (Rowing_Stationary). Approximate: butt_kicks, lateral_band_walk and glute_activation_walk (Monster_Walk), band_pallof_press (cable Pallof_Press), single_leg_hop, depth_drop_landing, a_skip, and the eight `run_*` ids (treadmill images only).

Caveat for the run, bike, elliptical and rower ids: these are session types, not single movements. A looping demo adds little; an icon or illustration may serve better.

## 3. Coverage table (exercise id to best permitted option)

"Best" order: wger exact (licence verified per file) first, then CDC GIF (public domain), then free-exercise-db exact (licence unverified, see section 5), then approximate matches. "mapped" = already in `fed`; "name" = found by name; "approx" = same family of movement only.

| id | free-exercise-db | wger | Commons CDC | Best permitted option |
| --- | --- | --- | --- | --- |
| bodyweight_squat | Bodyweight_Squat (mapped) | approx | Squat (chair, approx) | free-exercise-db (Bodyweight_Squat) |
| goblet_squat | Goblet_Squat (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| back_squat | Barbell_Squat (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| leg_press | Leg_Press (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| dumbbell_lunge | Dumbbell_Lunges (mapped) | yes | Lunge (bodyweight, approx) | wger (CC BY-SA, verified per image) |
| reverse_lunge | Dumbbell_Rear_Lunge (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| walking_lunge | Bodyweight_Walking_Lunge (mapped) | approx | - | free-exercise-db (Bodyweight_Walking_Lunge) |
| split_squat | Split_Squats (mapped) | - | - | free-exercise-db (Split_Squats) |
| dumbbell_split_squat | Split_Squat_with_Dumbbells (mapped) | approx | - | free-exercise-db (Split_Squat_with_Dumbbells) |
| step_up | Step-up_with_Knee_Raise (mapped) | - | Step up (approx) | free-exercise-db (Step-up_with_Knee_Raise) |
| romanian_deadlift | Romanian_Deadlift (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| dumbbell_rdl | Stiff-Legged_Dumbbell_Deadlift (mapped) | approx | - | free-exercise-db (Stiff-Legged_Dumbbell_Deadlift) |
| deadlift | Barbell_Deadlift (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| glute_bridge | Butt_Lift_Bridge (mapped) | - | - | free-exercise-db (Butt_Lift_Bridge) |
| single_leg_glute_bridge | Single_Leg_Glute_Bridge (mapped) | approx | - | free-exercise-db (Single_Leg_Glute_Bridge) |
| hip_thrust | Barbell_Hip_Thrust (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| banded_hip_lift | Hip_Lift_with_Band (mapped) | - | - | free-exercise-db (Hip_Lift_with_Band) |
| seated_leg_curl | Seated_Leg_Curl (mapped) | yes | Knee curl (approx) | wger (CC BY-SA, verified per image) |
| lying_leg_curl | Lying_Leg_Curls (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| nordic_curl | Natural_Glute_Ham_Raise (mapped) | - | - | free-exercise-db (Natural_Glute_Ham_Raise) |
| leg_extension | Leg_Extensions (mapped) | yes | Knee extension | wger (CC BY-SA, verified per image) |
| calf_raise | Standing_Calf_Raises (name) | yes | Toe stand (approx) | wger (CC BY-SA, verified per image) |
| dumbbell_calf_raise | Standing_Dumbbell_Calf_Raise (mapped) | - | - | free-exercise-db (Standing_Dumbbell_Calf_Raise) |
| banded_calf_raise | Calf_Raises_-_With_Bands (mapped) | - | - | free-exercise-db (Calf_Raises_-_With_Bands) |
| seated_calf_raise | Seated_Calf_Raise (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| clam | - | - | - | GAP |
| lateral_band_walk | Monster_Walk (approx) | - | - | free-exercise-db approx (Monster_Walk) |
| wall_sit | - | - | - | GAP |
| pushup | Pushups (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| incline_pushup | Incline_Push-Up (mapped) | - | Wall push-up (approx) | free-exercise-db (Incline_Push-Up) |
| feet_elevated_pushup | Push-Ups_With_Feet_Elevated (mapped) | - | - | free-exercise-db (Push-Ups_With_Feet_Elevated) |
| close_grip_pushup | Push-Ups_-_Close_Triceps_Position (mapped) | - | - | free-exercise-db (Push-Ups_-_Close_Triceps_Position) |
| dumbbell_bench_press | Dumbbell_Bench_Press (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| dumbbell_fly | Dumbbell_Flyes (mapped) | - | - | free-exercise-db (Dumbbell_Flyes) |
| dumbbell_shoulder_press | Standing_Dumbbell_Press (mapped) | yes | Overhead press | wger (CC BY-SA, verified per image) |
| band_shoulder_press | Shoulder_Press_-_With_Bands (mapped) | - | - | free-exercise-db (Shoulder_Press_-_With_Bands) |
| dumbbell_lateral_raise | Side_Lateral_Raise (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| band_lateral_raise | Lateral_Raise_-_With_Bands (mapped) | - | - | free-exercise-db (Lateral_Raise_-_With_Bands) |
| dumbbell_reverse_fly | Reverse_Flyes (mapped) | - | - | free-exercise-db (Reverse_Flyes) |
| band_pull_apart | Band_Pull_Apart (mapped) | - | - | free-exercise-db (Band_Pull_Apart) |
| face_pull | Face_Pull (mapped) | - | - | free-exercise-db (Face_Pull) |
| pullup | Pullups (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| lat_pulldown | Wide-Grip_Lat_Pulldown (mapped) | approx | - | free-exercise-db (Wide-Grip_Lat_Pulldown) |
| dumbbell_row | One-Arm_Dumbbell_Row (mapped) | yes | Upward row (approx) | wger (CC BY-SA, verified per image) |
| bent_over_dumbbell_row | Bent_Over_Two-Dumbbell_Row (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| barbell_row | Bent_Over_Barbell_Row (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| seated_cable_row | Seated_Cable_Rows (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| band_row | - | - | - | GAP |
| inverted_row | Inverted_Row (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| dumbbell_curl | Dumbbell_Bicep_Curl (mapped) | yes | Biceps curl | wger (CC BY-SA, verified per image) |
| hammer_curl | Hammer_Curls (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| triceps_pushdown | Triceps_Pushdown (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| triceps_kickback | Tricep_Dumbbell_Kickback (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| bench_dip | Bench_Dips (mapped) | - | - | free-exercise-db (Bench_Dips) |
| dead_bug | Dead_Bug (mapped) | - | - | free-exercise-db (Dead_Bug) |
| bird_dog | - | yes | - | wger (CC BY-SA, verified per image) |
| plank | Plank (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| side_plank | Side_Bridge (mapped) | - | - | free-exercise-db (Side_Bridge) |
| hollow_hold | - | yes | - | wger (CC BY-SA, verified per image) |
| superman | Superman (mapped) | - | - | free-exercise-db (Superman) |
| back_extension | Hyperextensions_With_No_Hyperextension_Bench (mapped) | - | Floor back extensions (approx) | free-exercise-db (Hyperextensions_With_No_Hyperextension_Bench) |
| reverse_hyper | Reverse_Hyperextension (mapped) | - | - | free-exercise-db (Reverse_Hyperextension) |
| cable_pallof_press | Pallof_Press (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| band_pallof_press | Pallof_Press (approx) | approx | - | wger approx |
| mountain_climber | Mountain_Climbers (mapped) | - | - | free-exercise-db (Mountain_Climbers) |
| hanging_leg_raise | Hanging_Leg_Raise (mapped) | - | - | free-exercise-db (Hanging_Leg_Raise) |
| cable_crunch | Cable_Crunch (mapped) | - | - | free-exercise-db (Cable_Crunch) |
| crunch | Crunches (mapped) | yes | Abdominal curl | wger (CC BY-SA, verified per image) |
| cat_cow | Cat_Stretch (mapped) | - | - | free-exercise-db (Cat_Stretch) |
| farmer_carry | Farmers_Walk (name) | - | - | free-exercise-db (Farmers_Walk) |
| tibialis_raise | - | - | - | GAP |
| banded_tibialis_raise | - | - | - | GAP |
| backward_walk | - | - | - | GAP |
| terminal_knee_extension | - | yes | - | wger (CC BY-SA, verified per image) |
| spanish_squat | - | - | - | GAP |
| step_down | - | - | - | GAP |
| single_leg_balance | - | - | - | GAP |
| straight_leg_raise | - | - | - | GAP |
| hamstring_stretch | Hamstring_Stretch (mapped) | - | Hamstring stretch | Commons CDC GIF (public domain) |
| calf_stretch | Calf_Stretch_Hands_Against_Wall (mapped) | - | - | free-exercise-db (Calf_Stretch_Hands_Against_Wall) |
| kneeling_hip_flexor_stretch | Kneeling_Hip_Flexor (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| quad_stretch | Quad_Stretch (name) | - | Quad stretch | Commons CDC GIF (public domain) |
| knee_to_wall | - | - | - | GAP |
| ankle_circles | Ankle_Circles (mapped) | approx | - | free-exercise-db (Ankle_Circles) |
| arm_circles | Arm_Circles (mapped) | - | - | free-exercise-db (Arm_Circles) |
| leg_swing | - | - | - | GAP |
| inchworm | Inchworm (mapped) | - | - | free-exercise-db (Inchworm) |
| hip_circles | Standing_Hip_Circles (mapped) | yes | - | wger (CC BY-SA, verified per image) |
| worlds_greatest_stretch | - | - | - | GAP |
| high_knees | - | yes | - | wger (CC BY-SA, verified per image) |
| butt_kicks | Double_Leg_Butt_Kick (approx) | - | - | free-exercise-db approx (Double_Leg_Butt_Kick) |
| jumping_jack | - | yes | - | wger (CC BY-SA, verified per image) |
| glute_activation_walk | Monster_Walk (approx) | - | - | free-exercise-db approx (Monster_Walk) |
| pogo_hop | - | - | - | GAP |
| single_leg_pogo | - | - | - | GAP |
| jump_rope | Rope_Jumping (name) | - | - | free-exercise-db (Rope_Jumping) |
| a_skip | Fast_Skipping (approx) | - | - | free-exercise-db approx (Fast_Skipping) |
| squat_jump | Freehand_Jump_Squat (name) | - | - | free-exercise-db (Freehand_Jump_Squat) |
| box_jump | Front_Box_Jump (name) | - | - | free-exercise-db (Front_Box_Jump) |
| broad_jump | Standing_Long_Jump (name) | - | - | free-exercise-db (Standing_Long_Jump) |
| lateral_bound | Lateral_Bound (mapped) | - | - | free-exercise-db (Lateral_Bound) |
| split_jump | - | - | - | GAP |
| single_leg_hop | Single-Leg_Hop_Progression (approx) | - | - | free-exercise-db approx (Single-Leg_Hop_Progression) |
| depth_drop_landing | Linear_Depth_Jump (approx) | - | - | free-exercise-db approx (Linear_Depth_Jump) |
| skater_hop | - | - | - | GAP |
| run_easy | Jogging_Treadmill (approx) | - | - | free-exercise-db approx (Jogging_Treadmill) |
| run_recovery | Jogging_Treadmill (approx) | - | - | free-exercise-db approx (Jogging_Treadmill) |
| run_long | Jogging_Treadmill (approx) | - | - | free-exercise-db approx (Jogging_Treadmill) |
| run_strides | Running_Treadmill (approx) | - | - | free-exercise-db approx (Running_Treadmill) |
| run_fartlek | Jogging_Treadmill (approx) | - | - | free-exercise-db approx (Jogging_Treadmill) |
| run_tempo | Jogging_Treadmill (approx) | - | - | free-exercise-db approx (Jogging_Treadmill) |
| run_intervals | Running_Treadmill (approx) | - | - | free-exercise-db approx (Running_Treadmill) |
| run_hills | Running_Treadmill (approx) | - | - | free-exercise-db approx (Running_Treadmill) |
| swim_easy | - | - | - | GAP |
| swim_drills | - | - | - | GAP |
| swim_intervals | - | - | - | GAP |
| swim_kick | - | - | - | GAP |
| swim_pull | - | - | - | GAP |
| swim_endurance | - | - | - | GAP |
| swim_mixed | - | - | - | GAP |
| stationary_bike_easy | Bicycling_Stationary (name) | - | - | free-exercise-db (Bicycling_Stationary) |
| stationary_bike_intervals | Bicycling_Stationary (name) | - | - | free-exercise-db (Bicycling_Stationary) |
| stationary_bike_long | Bicycling_Stationary (name) | - | - | free-exercise-db (Bicycling_Stationary) |
| elliptical_easy | Elliptical_Trainer (name) | - | - | free-exercise-db (Elliptical_Trainer) |
| elliptical_intervals | Elliptical_Trainer (name) | - | - | free-exercise-db (Elliptical_Trainer) |
| elliptical_long | Elliptical_Trainer (name) | - | - | free-exercise-db (Elliptical_Trainer) |
| rower_easy | Rowing_Stationary (name) | - | - | free-exercise-db (Rowing_Stationary) |
| rower_intervals | Rowing_Stationary (name) | - | - | free-exercise-db (Rowing_Stationary) |
| aqua_jog_easy | - | - | - | GAP |
| aqua_jog_intervals | - | - | - | GAP |
| aqua_jog_long | - | - | - | GAP |


### Gaps (27, nothing found)

clam, wall_sit, band_row, tibialis_raise, banded_tibialis_raise, backward_walk, spanish_squat, step_down, single_leg_balance, straight_leg_raise (a CC BY-SA 3.0 Commons file exists, not usable under the GPL-compatibility rule), knee_to_wall, leg_swing, worlds_greatest_stretch, pogo_hop, single_leg_pogo, split_jump, skater_hop, swim_easy, swim_drills, swim_intervals, swim_kick, swim_pull, swim_endurance, swim_mixed, aqua_jog_easy, aqua_jog_intervals, aqua_jog_long.

Many gaps are rehab movements (Spanish squat, tibialis raise, step-down, single-leg balance, clamshell) that matter most for a physio app. No free library covers them well. Swim and pool running need illustration, not stock exercise media.

## 4. Embed-only YouTube fallback (examples, not vetted)

Search results only; channel and embeddability not verified, and none is from a named clinic. Each needs vetting (channel authority, embeds allowed, start second) before use. Use `https://www.youtube.com/embed/<id>?start=<s>&end=<e>` (or the IFrame API to loop) and never download.

- Bird dog and dead bug (covers `bird_dog`, `dead_bug`): `a7h-3nBM8k8`, `oV1_T-5ksj8`
- Bird dog and dead bug progressions, chiropractor channel: `w2qcdzJBVB0`
- Clamshell, physio explainer (covers the `clam` gap): `6a2Yd7c7vwY`

Trade-offs: no storage or licence work, but needs network, is not a clean 2-5 s loop, shows related links, can vanish, and the creator's cues may conflict with ours. Fine as an optional "watch" link on rehab gap exercises, poor as the main session-card demo.

## 5. Licence and risk notes

1. **free-exercise-db is the widest and the riskiest.** Its Unlicense covers the maintainer's own work. He has said he does not know where the images came from. Shipping up to 99 of them in an AGPL app with no verified rights is the main legal exposure in this report. Options: accept the risk, hotlink instead of bundling (does not remove the risk, and raw.githubusercontent.com is not a CDN), or treat it as a stopgap and replace later.
2. **wger is the cleanest, with verifiable per-file licences.** Rules: take only CC BY-SA 4.0 and CC0 files (exclude the 88 CC BY-SA 3.0 files), exclude `is_ai_generated` images unless Azhar accepts them (3 of our matches), check `license_author` on each, ship a generated attribution file, keep any derived GIF under CC BY-SA 4.0 and labelled as changed. The 7-15 MB videos should be streamed or skipped, not bundled; check wger's terms before linking to their hosted media.
3. **CDC GIFs** are US government works (public domain), small and loopable, but only about 14 movements and aimed at older adults (chair squat, wall push-up).
4. The Strava rule is unaffected: no media source here touches Strava data.
5. Size for the bundled-image route: about 2 x 40 KB per exercise, so roughly 8-10 MB for about 100 exercises.
6. Start/end pairs must be animated by the app (cross-fade, two frames at about 0.8 s). That is cheap; true loops need video or GIF.

## 6. Recommendation and trade-offs

| Option | Licence safety | Quality | Effort | Size |
| --- | --- | --- | --- | --- |
| A. wger CC BY-SA 4.0 and CC0 images (+ CDC GIFs) | High, per-file proof | Mixed: some AI images, some single frames | Medium: name map, attribution file, filtering | About 2 MB for ~50 |
| B. free-exercise-db start/end JPGs for the rest | Low to medium (provenance unknown) | Consistent photos, clear start/end | Low: already mapped | About 8 MB for ~100 |
| C. YouTube embeds | High (no copy) | Variable, needs network | Medium per exercise | None |
| D. Own clips (HY-Motion or filming) | Highest once HY-Motion licence checked | Best fit to our cues | High, plus GPU spend and approval | Small loops |

Recommended: layered. Use A where it exists (about 50 exercises, licence proven). Use B for the other ~55 only if Azhar accepts the provenance risk, otherwise leave them as "film it". Use C as a link for key rehab gaps. Use D later for the 27 gaps and to replace B. Add per-exercise `source`, `licence` and `attribution` next to the existing `demo` field so a source can be swapped without touching the UI. No payment, key or GPU is needed for A, B or C.

## 7. Decisions needed from Azhar

1. Accept the free-exercise-db image provenance risk for roughly 55 exercises, or leave them as "film it"?
2. Accept wger CC BY-SA 4.0 media plus an in-app attribution screen? Accept or exclude AI-generated wger images?
3. Bundle images in the app, or fetch on first run? (No video bundling either way.)
4. Is a YouTube embed acceptable for rehab gaps, and who vets the videos?
5. Approve a later D-8 batch (GPU) to generate the 27 gap clips, after the HY-Motion licence check?
6. For run, swim, bike, elliptical, rower and pool sessions: demo media or a simple illustration?

## Sources

- free-exercise-db README and issue #2: https://github.com/yuhonas/free-exercise-db , https://github.com/yuhonas/free-exercise-db/issues/2
- wger API (live queries of `/api/v2/exerciseimage/`, `/api/v2/exerciseinfo/`, `/api/v2/license/`): https://wger.de/api/v2/
- Wikimedia Commons API (queries 2026-11-28): https://commons.wikimedia.org
- Everkinetic data (CC-BY-SA-4.0 per GitHub): https://github.com/everkinetic/data
- GymMane credits (Everkinetic CC BY-SA 4.0 reuse): https://raw.githubusercontent.com/InlitX/GymMane/master/CREDITS.md
- Gym visual notice: https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/NOTICE.md
- ExerciseDB: https://exercisedb.dev/ , terms: https://exercisedb.notion.site/ExerciseDB-API-Terms-of-Use-226983b728ca8090bf7be79564e4b356
- MuscleWiki API: https://api.musclewiki.com/
