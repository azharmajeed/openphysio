# packages/catalog

Exercise catalogue (C1, A1). Evidence sources and coaching notes live in `packages/knowledge`.

- `src/exercises.json` is the committed, curated catalogue (144 entries: 118 movements, 26 run/swim/conditioning templates). `src/index.ts` types it and exports `libraryExercises` and `getLibraryExercise` (everything, for the exercise library) and `exercises`, `getExercise`, `bySessionType` (entries with a default dose `rx`, for the plan engine and logging).
- Library additions (v0.3, D-24) have no `rx`: doses come from knowledge dose records (D-23), so the plan engine does not use them until those exist. Each carries `credit` (wger or Everkinetic data source, licence, attribution).
- Primary-muscle tags: free-exercise-db tags are overridden in `MUSCLE_FIX` (`curated.ts`) where they were wrong. What an exercise trains in detail (primary, secondary, stabiliser muscles) lives in `packages/knowledge` (`exercise-muscles/`); a knowledge test keeps the catalogue tags in line with it.
- Easier and harder versions: `regressionId` (also the plan engine pain swap) and `progressionId`. The library reads both directions: the easier versions of X are the ones whose `progressionId` is X.
- Regenerate with `pnpm --filter @openphysio/catalog import:fed` (fetches free-exercise-db, merges `scripts/curated.ts`). `curated.ts` holds our session types, injury flags (`avoidIf`), prescriptions and cues.
- Runs and swims are session templates (unit minutes / meters), not movements.
- `demo.status: "film-it"` until a clip exists.

## Movement demos (`src/media.json`, `media/`)

Licensed demos for session cards and guided tests, exported as `exerciseMedia`. Research, sources and licence rules: [docs/research/exercise-media.md](../../docs/research/exercise-media.md).

- `entries`: one or more per exercise id. Fields: `type` (`image`, `image-pair`, `gif`, `video`), `files` (bundled, paths relative to this package) or `urls` (videos only, never bundled), `source`, `licence`, `author`, `attribution`, `sourcePage`, `match` (`exact` or `close`, with `differs` saying what is different), `aiGenerated`, and `check` (one line on what the media shows). The first entry for an exercise is the preferred one.
- `templates`: run, swim, bike, elliptical, rower and pool sessions. They get a modality icon, not a demo.
- `watch`: YouTube embed candidates (`youtube-nocookie.com`, never downloaded) for exercises and tests without media. Keep them hidden in the app while `vetted` is false; Azhar vets the channel, content and start/end.
- `credits`: every distinct attribution line once, for a credits screen. Each entry also carries its own `attribution`, so a card can show the credit next to the media.
- `media/`: bundled files by source (`everkinetic/`, `wger/`, `cdc/`). The total must stay under 20 MB; ask Azhar before adding more.

Allowed licences: CC BY-SA 4.0, CC0 and US-government public domain. Not allowed: free-exercise-db images (scraped, not cleared), CC BY-SA 3.0 files, wger images whose source field names a commercial site, ExerciseDB, MuscleWiki or other paid sets, and any downloaded or re-hosted trainer or YouTube content.

To add a demo:

1. Find a file under an allowed licence. Credit the original author: for a re-upload, look up the original (e.g. the Commons file page).
2. Look at it and confirm it shows our exercise. If it is a variant, use `match: "close"` and fill `differs`.
3. Copy the image into `media/<source>/` (videos: add the URL only), then add an entry to `entries`. Add its attribution line to `credits` if it is new.
4. Run `pnpm test`: `src/media.test.ts` checks every entry (licence, attribution, source page, files present, no unreferenced files, size limit) and prints the coverage report.

## Attribution

Exercise names, equipment and primary muscles for part of the list come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (public domain, Unlicense). Cues and prescriptions are our own; free-exercise-db instructions and images are not used. Import data only from wger/ExerciseDB; never their AGPL code.
