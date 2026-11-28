# Exercise media: sources, licences and coverage (Phase 1)

Checked 2026-11-28. Goal: show each exercise's movement on the session card (looping clip, GIF, or a start/end image pair) instead of a text list. This is a data and licensing survey only; no app code. Phase 2 (collecting the chosen media into `packages/catalog/src/media.json`) waits for Azhar's choice of sources.

## Summary

- The catalogue has **131 entries**: **105 movements** and **26 session templates** (runs, swims, bike, elliptical, rower, pool running). Templates are not a single movement; they need an icon or illustration per modality, not a demo, and are left out of the coverage count.
- **free-exercise-db images cannot be used.** The dataset is Unlicense, but its owner says he does not know where the images came from, and the upstream project (wrkout/exercises.json) says they were scraped from the internet and advises against using them. Reverse image searches point to bodybuilding.com and ExRx. The public-domain dedication only covers what the author owned, so the images are not cleared. Our names and muscle data from it are facts and stay as they are.
- Two open sources cover most of the list with start/end images, and wger adds short videos:
  - **Everkinetic** (CC BY-SA 4.0): 289 exercises, two line drawings each (start and end), SVG and PNG, about 30–50 KB per image. This is the original source of the line drawings in wger.
  - **wger** (images CC BY-SA 3.0/4.0, a few CC0; videos CC BY-SA 4.0): 395 images and 176 videos over 327 exercises. Videos are 1080p H.264, about 16 s and about 10 MB each. 46 images are flagged as AI-generated.
- Coverage of the 105 movements, by name and movement, before visual checks: **58 exact, 16 close (same movement, different equipment or a near variant), 31 gaps**. Best option per exercise: wger 50, Everkinetic 23, Wikimedia Commons 1. **24 exercises** have a wger video as the best option.
- The gaps are mostly **plyometrics (12 of 12 have nothing)** and **physio and warm-up drills** (dead bug, clamshell, band walks, tibialis raises, Spanish squat, step-down, single-leg balance, straight leg raise, cat-cow, inchworm, leg swings, arm circles, mountain climber, farmer carry, Nordic curl, incline push-up). These are exactly the exercises where a demo helps most for injury work, so they need a second route: Wikimedia Commons per file, a YouTube embed with a start time, or our own generated clips later (D-8).

## Source table

| Source | Licence | Redistribute inside an open-source app? | Attribution | Format and size | Coverage of our 105 movements | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Catalogue `demo` field | n/a | n/a | n/a | All 131 are `{ "status": "film-it" }`; no media yet | 0 | Keep as the "no media" fallback |
| free-exercise-db images (yuhonas, fork of wrkout/exercises.json) | Repo says Unlicense, but image provenance unknown ([#2](https://github.com/yuhonas/free-exercise-db/issues/2), [#13](https://github.com/yuhonas/free-exercise-db/issues/13)); upstream says images were scraped and it does not own copyright ([wrkout #305](https://github.com/wrkout/exercises.json/issues/305)) | **No** (not cleared) | n/a | 2 JPG photos per exercise, 30–50 KB | 69 linked by id (+~15 by name) | **Excluded** |
| [Everkinetic data](https://github.com/everkinetic/data) | CC BY-SA 4.0 (repo licence) | Yes, with attribution; adaptations (e.g. turning the pair into an animation) must stay CC BY-SA | "Illustration: Everkinetic (everkinetic.com, Greg Priday), CC BY-SA 4.0" plus a link | Start ("relaxation") and end ("tension") line drawings, SVG and PNG, ~30–50 KB each; use `dist/` only (built from `src/exercises`), not `src/images-ai` or `src/images-png-unknown` | 23 best, 43 anywhere | **Recommended** (commit files; ~43 exercises × 2 SVGs is well under 5 MB) |
| [wger](https://wger.de) images, via public API `/api/v2/exerciseimage/` (no key) | Per image: CC BY-SA 3.0 (88), CC BY-SA 4.0 (301), CC0 (6); `license_author` per image | Yes, with attribution per image; share-alike for adaptations. Import data only, never wger's AGPL code | Per image author + licence + source page; older CC BY-SA 3.0 images often have an empty author field (credit "wger.de contributors" and the image page) | PNG/JPG, thumbnails at 200 and 400 px; 46 flagged `is_ai_generated` | 50 best, 65 anywhere (images or videos) | **Recommended** for images; skip AI-flagged images unless Azhar accepts them |
| wger videos, `/api/v2/video/` | CC BY-SA 4.0 (all 176), author per video | Yes, with attribution; share-alike | Per video author + licence | MP4 1080p H.264, ~16 s, ~10 MB each (24 best-match videos ≈ 230 MB) | 24 best | **Optional**: store URLs only (too big to commit); a later step could transcode to small loops (still CC BY-SA) |
| [Wikimedia Commons](https://commons.wikimedia.org) | Per file (CC BY, CC BY-SA, CC0, public domain; some non-free-looking uploads exist) | Yes for free-licensed files, each checked on its file page | Per file: author, licence, file page link | Mixed: GIF animations, SVG, JPG, WebM; quality and style vary | Patchy. Samples found: "Squat - exercise demonstration video.webm", "Jumping jack Animation.gif", "Glute-bridge.png", "Bird dog exercise.jpg", calf raise PNG/GIF pairs. Nothing for dead bug or clamshell. Many Commons fitness SVGs are Everkinetic copies | **Gap filler**, per file, after a licence check |
| ExerciseDB (exercisedb.dev / RapidAPI, [repo](https://github.com/ExerciseDB/exercisedb-api)) | Code AGPL-3.0; media proprietary under its terms of use; paid plans, account and API key | **No** (proprietary media, needs account and payment; AGENTS.md also forbids embedding its AGPL code) | n/a | 5,000+ GIFs | Large | **Excluded** |
| wrkout.xyz, MuscleWiki and similar commercial sets | Proprietary, paid | No | n/a | Videos and 3D renders | Large | **Excluded** |
| YouTube (trainer channels) | YouTube standard licence: **embed only** | Never download or re-host; embed with a start time | Channel + title + link | Full videos; the card would play an embedded segment | K5 already drafts segments in `packages/knowledge` (other workstream): `glute_bridge`/`banded_hip_lift` (tLkmn3tXNd0) and `backward_walk` (dhUHKsnN--0), both "timestamp needed" | **Fallback** for gaps; reuse K5 records, do not duplicate them here |
| Own generation, [D-8](../decisions/D-8.md): HY-Motion text-to-motion rendered on a neutral mannequin | Our own output, subject to the HY-Motion model licence (territory question open: [HY-Motion #49](https://github.com/Tencent-Hunyuan/HY-Motion-1.0/issues/49)) | Yes if the model licence allows it for our use and territory | Our own credit | Short looping mannequin clips in one consistent style | Could cover all 31 gaps and replace mixed styles | **Deferred**: needs a GPU run (Azhar's approval per batch) and a licence check first; D-8 says no GPU spend this milestone |

### Licence notes for an AGPL app

- The repo is AGPL-3.0. CC BY-SA images and videos stored alongside it are separate works; they keep their own licence and do not change the code licence. A `media.json` entry must carry the licence and attribution, and the app must show the credit (on the card or a credits screen).
- Share-alike applies only if we adapt the media (crop, animate a start/end pair into a loop, transcode). The adaptation must then be CC BY-SA too, with the change noted. Simply displaying or resizing for display is not a problem.
- Hot-linking wger media from every phone puts load on a volunteer project. If we use their URLs, the self-hosted server should fetch and cache them once (allowed by the licence) rather than each app hitting wger.de.

## Coverage table (105 movements)

"Match" is from names, aliases and the described movement, not yet from looking at the images. Phase 2 checks each pick visually and records a one-line "shows our exercise" note. "Close" means the same movement with different equipment (e.g. band vs cable Pallof press) or a near variant; Azhar decides whether close is good enough. "AI image" marks wger images flagged as AI-generated.

| Exercise | Match | Best permitted option | Alternatives / notes |
| --- | --- | --- | --- |
| Bodyweight Squat (`bodyweight_squat`) | exact | wger 615 Squats (4 videos) | Commons: Squat - exercise demonstration video.webm |
| Goblet Squat (`goblet_squat`) | exact | wger 203 Dumbbell Goblet Squat (3 img) |  |
| Barbell Squat (`back_squat`) | exact | Everkinetic Barbell Squat | wger 1801 Barbell Full Squat |
| Leg Press (`leg_press`) | exact | wger 371 Leg Press (3 videos) | Everkinetic Leg Press |
| Dumbbell Lunges (`dumbbell_lunge`) | exact | wger 205 Dumbbell Lunges Standing (2 videos) | Everkinetic Lunges: Dumbbell |
| Dumbbell Rear Lunge (`reverse_lunge`) | exact | Everkinetic Lunges: Dumbbell (Rear) | wger 1651 Dumbbell Rear Lunge |
| Bodyweight Walking Lunge (`walking_lunge`) | exact | wger 206 Dumbbell Lunges Walking (1 video) | Everkinetic Lunges: Dumbbell (Walking) |
| Split Squats (`split_squat`) | close | wger 1593 Smith Machine Split Squat (5 videos) | bodyweight version not found |
| Split Squat with Dumbbells (`dumbbell_split_squat`) | close | wger 1706 Bulgarian Squat with Dumbbells | Bulgarian = rear foot raised; check ours |
| Step-up with Knee Raise (`step_up`) | exact | Everkinetic Step Ups: Dumbbell | wger 981 Step-ups (AI image) |
| Romanian Deadlift (`romanian_deadlift`) | exact | wger 507 Romanian Deadlift (3 videos) | Everkinetic Romanian Dead Lift |
| Stiff-Legged Dumbbell Deadlift (`dumbbell_rdl`) | exact | wger 1652 Dumbbell Romanian Deadlift | Everkinetic Dead Lifts: Dumbbell |
| Barbell Deadlift (`deadlift`) | exact | Everkinetic Dead Lifts: Barbell | wger 184 Deadlifts (1 video) |
| Butt Lift (Bridge) (`glute_bridge`) | exact | Everkinetic Bridging | wger 265 Glute Bridge; Commons Glute-bridge.png |
| Single Leg Glute Bridge (`single_leg_glute_bridge`) | close | Everkinetic Bridging (two-leg) | no single-leg found |
| Barbell Hip Thrust (`hip_thrust`) | exact | wger 294 Hip Thrust (2 videos) | wger 1642 Dumbbell Hip Thrust |
| Hip Lift with Band (`banded_hip_lift`) | close | wger 294 Hip Thrust | YouTube embed (K5 draft) tLkmn3tXNd0 |
| Seated Leg Curl (`seated_leg_curl`) | exact | wger 366 Leg Curls (sitting) (1 video) | Everkinetic Seated Leg Curl |
| Lying Leg Curls (`lying_leg_curl`) | exact | wger 365 Leg Curls (laying) (2 videos) | Everkinetic Lying Leg Curl Machine |
| Natural Glute Ham Raise (`nordic_curl`) | gap | — |  |
| Leg Extensions (`leg_extension`) | exact | Everkinetic Leg Extensions | wger 369 Leg Extension |
| Calf Raise (`calf_raise`) | exact | wger 622 Standing Calf Raises (2 videos) | wger 1243 Double Leg Calf Raise |
| Standing Dumbbell Calf Raise (`dumbbell_calf_raise`) | exact | Everkinetic Standing Calf Raise with Dumbbell |  |
| Calf Raises - With Bands (`banded_calf_raise`) | exact | Everkinetic Calf Raises with Band |  |
| Seated Calf Raise (`seated_calf_raise`) | exact | wger 590 Sitting Calf Raises (1 video) | Everkinetic Seated Calf Raise using Machine |
| Clamshell (`clam`) | gap | — |  |
| Lateral Band Walk (`lateral_band_walk`) | gap | — | wger 2618 Hip-Out/Hip-In Lateral Steps (check) |
| Wall Sit (`wall_sit`) | close | wger 1733 Isometric Squat to Failure (check: wall?) |  |
| Pushups (`pushup`) | exact | Everkinetic Push Up: Body Weight | wger 1551 Push-Up |
| Incline Push-Up (`incline_pushup`) | gap | — |  |
| Push-Ups With Feet Elevated (`feet_elevated_pushup`) | exact | Everkinetic Push Up: Bench (Feet Elevated) | wger 1112 Push-Ups / Decline |
| Push-Ups - Close Triceps Position (`close_grip_pushup`) | exact | Everkinetic Close Triceps Pushup |  |
| Dumbbell Bench Press (`dumbbell_bench_press`) | exact | Everkinetic Bench Press: Dumbbell |  |
| Dumbbell Flyes (`dumbbell_fly`) | exact | wger 238 Fly With Dumbbells (1 video) | Everkinetic Dumbbell Flys |
| Standing Dumbbell Press (`dumbbell_shoulder_press`) | exact | wger 567 Shoulder Press, Dumbbells (5 videos) | Everkinetic Dumbbell Shoulder Press |
| Shoulder Press - With Bands (`band_shoulder_press`) | close | wger 567 (dumbbell version) |  |
| Side Lateral Raise (`dumbbell_lateral_raise`) | exact | wger 348 Lateral Raises (1 video) | Everkinetic Lateral Dumbbell Raises |
| Lateral Raise - With Bands (`band_lateral_raise`) | close | wger 348 (dumbbell version) |  |
| Reverse Flyes (`dumbbell_reverse_fly`) | exact | wger 487 Rear Delt Raises | Everkinetic Bent Over Rear Deltoid Raise |
| Band Pull Apart (`band_pull_apart`) | close | Everkinetic Back Flys with Exercise Band (check) |  |
| Face Pull (`face_pull`) | exact | wger 222 Facepull (2 videos) | wger 1732 band face pull |
| Pullups (`pullup`) | exact | wger 475 Pull-ups (1 video) | Everkinetic Pull Ups |
| Wide-Grip Lat Pulldown (`lat_pulldown`) | exact | wger 2623 Plate-Loaded Lat Pulldown (3 videos) | Everkinetic Pull Down: Wide Bar |
| One-Arm Dumbbell Row (`dumbbell_row`) | exact | wger 81 Bent Over Dumbbell Rows (Single Arm) (1 video) |  |
| Bent Over Two-Dumbbell Row (`bent_over_dumbbell_row`) | exact | wger 2669 Bent Over Dumbbell Rows (Two Arms) (1 video) |  |
| Bent Over Barbell Row (`barbell_row`) | exact | wger 83 Bent Over Rowing (3 videos) | Everkinetic Bent Over Row with Barbell |
| Seated Cable Rows (`seated_cable_row`) | exact | wger 1117 Seated Cable Row (2 videos) | Everkinetic Seated Cable Rows |
| Banded Seated Row (`band_row`) | close | wger 1117 (cable version) |  |
| Inverted Row (`inverted_row`) | exact | Everkinetic Body Row | wger 1198 Inverted Rows |
| Dumbbell Bicep Curl (`dumbbell_curl`) | exact | wger 92 Biceps Curls With Dumbbell (1 video) | Everkinetic Biceps Curl: Dumbbell |
| Hammer Curls (`hammer_curl`) | exact | wger 272 Hammer Curls (1 video) | Everkinetic Biceps Curl: Dumbbell (Hammer) |
| Triceps Pushdown (`triceps_pushdown`) | exact | Everkinetic Triceps Pushdown: Cable | wger 1185 Triceps Pushdown |
| Tricep Dumbbell Kickback (`triceps_kickback`) | exact | wger 655 Tricep Dumbbell Kickback (4 videos) | Everkinetic Triceps Kickback with Dumbbell |
| Bench Dips (`bench_dip`) | exact | Everkinetic Bench Dips | wger 197 Dips Between Two Benches |
| Dead Bug (`dead_bug`) | gap | — |  |
| Bird Dog (`bird_dog`) | exact | wger 1572 Bird Dog | Commons Bird dog exercise.jpg |
| Plank (`plank`) | exact | wger 458 Plank (9 img) |  |
| Side Bridge (`side_plank`) | exact | Everkinetic Side Plank |  |
| Hollow Hold (`hollow_hold`) | close | wger 297 Hollow Hold (AI image only) |  |
| Superman (`superman`) | exact | Everkinetic Supermans |  |
| Hyperextensions With No Hyperextension Bench (`back_extension`) | exact | Everkinetic Hyperextensions | wger 301 Hyperextensions |
| Reverse Hyperextension (`reverse_hyper`) | close | Everkinetic Old School Reverse Extensions (check) |  |
| Pallof Press (`cable_pallof_press`) | exact | wger 1194 Pallof Press (2 of 3 img AI) |  |
| Banded Pallof Press (`band_pallof_press`) | close | wger 1194 (cable version) |  |
| Mountain Climbers (`mountain_climber`) | gap | — |  |
| Hanging Leg Raise (`hanging_leg_raise`) | exact | wger 979 Leg raises pull up bar (AI image only) |  |
| Cable Crunch (`cable_crunch`) | close | Everkinetic Seated Ab Crunch with Cable (ours may be kneeling) |  |
| Crunches (`crunch`) | exact | wger 167 Crunches | Everkinetic Crunches |
| Cat Stretch (`cat_cow`) | gap | — |  |
| Farmer Carry (`farmer_carry`) | gap | — |  |
| Tibialis Raise (`tibialis_raise`) | gap | — |  |
| Banded Tibialis Raise (`banded_tibialis_raise`) | gap | — |  |
| Backward Walking (`backward_walk`) | gap | — | YouTube embed (K5 draft) dhUHKsnN--0, class video |
| Banded Terminal Knee Extension (`terminal_knee_extension`) | exact | wger 2494 Band Terminal Knee extension (2 img) |  |
| Spanish Squat Hold (`spanish_squat`) | gap | — |  |
| Slow Step-Down (`step_down`) | gap | — |  |
| Single-Leg Balance (`single_leg_balance`) | gap | — |  |
| Straight Leg Raise (`straight_leg_raise`) | gap | — | wger 377 Leg Raises, Lying is two-leg (variant) |
| Hamstring Stretch (`hamstring_stretch`) | close | wger 1870 Lying Hamstring Stretch with Band (check ours) |  |
| Calf Stretch Hands Against Wall (`calf_stretch`) | exact | wger 1239 Standing Calf Stretch | wger 1876 Supported Calf Stretch |
| Kneeling Hip Flexor (`kneeling_hip_flexor_stretch`) | exact | wger 1867 Hip Flexor Stretch (check kneeling) | wger 1874 Runners Lunge Stretch |
| Standing Quad Stretch (`quad_stretch`) | exact | wger 2687 Quadriceps Stretch (check standing) |  |
| Knee-to-Wall Ankle Mobilisation (`knee_to_wall`) | close | wger 1804 ankle dorsiflexion rocks |  |
| Ankle Circles (`ankle_circles`) | exact | Everkinetic Ankle Circles |  |
| Arm Circles (`arm_circles`) | gap | — |  |
| Leg Swing (`leg_swing`) | gap | — |  |
| Inchworm (`inchworm`) | gap | — |  |
| Standing Hip Circles (`hip_circles`) | exact | wger 1862 Hip Circles |  |
| Lunge with Rotation (`worlds_greatest_stretch`) | close | wger 1868 Lunge with Twist Stretch |  |
| High Knees (`high_knees`) | exact | wger 983 High knees |  |
| Butt Kicks (`butt_kicks`) | exact | wger 1285 Talons fesses (= butt kicks) | wger 1387 Hamstring Kicks |
| Jumping Jack (`jumping_jack`) | exact | Commons Jumping jack Animation.gif (check licence) | wger 320 Jumping Jacks (AI images) |
| Banded Side Step (`glute_activation_walk`) | gap | — | same movement as lateral_band_walk |
| Pogo Hop (`pogo_hop`) | gap | — |  |
| Single-Leg Pogo Hop (`single_leg_pogo`) | gap | — |  |
| Jump Rope (`jump_rope`) | gap | — |  |
| A-Skip (`a_skip`) | gap | — |  |
| Squat Jump (`squat_jump`) | gap | — |  |
| Box Jump (`box_jump`) | gap | — |  |
| Broad Jump (`broad_jump`) | gap | — |  |
| Lateral Bound (`lateral_bound`) | gap | — |  |
| Split Jump (`split_jump`) | gap | — |  |
| Single-Leg Hop (`single_leg_hop`) | gap | — |  |
| Depth-Drop Landing (`depth_drop_landing`) | gap | — |  |
| Skater Hop (`skater_hop`) | gap | — |  |

## Session templates (26, not counted above)

Runs (8), swims (7), stationary bike (3), elliptical (3), rower (2) and pool running (3) are sessions, not single movements. Recommendation: one icon or illustration per modality from the UI design work, not a demo clip. wger has a single "Stationary bike cardio" image (1618) and free-exercise-db's treadmill/rower photos are excluded for the provenance reason above. Swim technique drills could later link K5-style YouTube segments.

## Gaps (31)

| Group | Exercises | Best route |
| --- | --- | --- |
| Plyometrics (12) | pogo hop, single-leg pogo, jump rope, A-skip, squat jump, box jump, broad jump, lateral bound, split jump, single-leg hop, depth-drop landing, skater hop | Commons per file (some animations exist for jumping movements); YouTube embed fallback; own generation (D-8) is the clean long-term answer |
| Physio and rehab drills (11) | Nordic curl, clamshell, lateral band walk / banded side step (same movement), tibialis raise, banded tibialis raise, backward walking, Spanish squat, slow step-down, single-leg balance, straight leg raise | Commons per file; K5 YouTube segments (backward walking already drafted); own generation |
| Trunk and warm-up (8) | incline push-up, dead bug, mountain climber, cat-cow, farmer carry, arm circles, leg swing, inchworm | Commons per file (cat-cow and push-up variants likely); YouTube embed; own generation |

Until a gap is filled, the card keeps today's `film-it` state with the text cues.

## Recommendation

1. **Phase 2 core: Everkinetic + wger images.** Start/end image pairs for about 74 movements (58 exact + 16 close), in two consistent styles (Everkinetic line drawings; wger is a mix of line drawings and photos). Commit Everkinetic SVGs (small); store wger image URLs plus licence and author per image, and commit only small thumbnails if the total stays well under 20 MB. Skip AI-flagged wger images.
2. **Add wger video URLs** for the 24 exercises that have them (not committed; ~10 MB each). The card can prefer the video and fall back to the image pair.
3. **Fill gaps from Wikimedia Commons** where a file is free-licensed and clearly shows our exercise; record the file page, author and licence per file.
4. **Leave YouTube to K5.** For any remaining gap the app can show K5's embedded segment where one exists; this task does not add YouTube records.
5. **Own generation (D-8) stays deferred.** If Azhar wants one consistent style and full coverage of the plyo and physio drills, the next step is a HY-Motion licence check and a costed GPU batch request, not part of this task.

Proposed `media.json` entry (one or more per exercise): `exerciseId`, `type` (`image-pair` | `video` | `gif` | `embed`), `urls` or `files`, `licence` (SPDX-like id, e.g. `CC-BY-SA-4.0`), `attribution` (display text), `author`, `sourcePage`, `match` (`exact` | `close`), `check` (one line: what the media shows and why it is our exercise), `aiGenerated` (bool). A schema test requires licence and attribution on every entry; a coverage report (not a failure) lists exercises without media.

## Decision for Azhar

Which sources should Phase 2 use?

- **A (recommended):** Everkinetic + wger images, wger video URLs, Commons for gaps.
- **B:** A without wger videos (images only, simplest card).
- **C:** A, and also accept "close" matches (different equipment) and wger AI-flagged images.
- **D:** Skip collection; go straight to own generation (D-8) for one consistent style (needs GPU approval and a licence check).
