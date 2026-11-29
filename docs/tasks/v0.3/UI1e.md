# UI1e: Own components I (tape mark, media frame, dose pill, source chip, connection badge)
Project / milestone / feature: OpenPhysio / v0.3 slice 0 / PRD-003
Lane: Mobile
Status: Ready
Approved scope reference: docs/tasks/v0.3/README.md (slice 0)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25)
Approved technical plan ID/version: TP-005 v1 sections 10.2 and 12 (D-25)
Acceptance criteria covered: AC-9; groundwork for AC-2 (source chips), AC-11 (connection badge), AC-19
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: docs/design/visual-direction.md ("Our own components", Motion); docs/design/user-journeys.md patterns 4.4 (connection state) and 4.6 (draft label); docs/design/wireframes/index.html; packages/catalog/src/media.json and packages/catalog/media/** (bundled image pairs with credits); packages/catalog/README.md (media and licences); packages/knowledge review states (draft, source-checked, clinician-reviewed); apps/mobile/src/components/**
Dependencies and required completion state: UI1d merged

Expected result:
1. **Tape mark** (`components/TapeMark.tsx`): a tape strip with slanted cut ends in the `tape` colour, used as a tab indicator, selected chip and current step, plus a "Protected" label variant. Wire it into `Toggle`/`ToggleGroup` selected state.
2. **Media frame** (`components/MediaFrame.tsx`) for an exercise id:
   - an image pair looping at 600 ms per frame, or a GIF, from the bundled catalogue media;
   - video from a URL prop (playback only; the server cache comes in S20);
   - no-demo fallback: a neutral placeholder with the primary muscle names (the body map replaces it in BM1);
   - a credit line from `media.json` (author, licence) and the "close match" note where the media entry says so;
   - a light media panel in both themes;
   - pauses when off-screen or when the app is in the background;
   - reduced motion shows a still frame with a play button.

   Bundled images need static `require` calls for Metro: generate a `require` map from `media.json` with a small script (committed output and a drift test), not hand-written.
3. **Dose pill** (`components/DosePill.tsx`): shows `3 × 10`, `3 × 30 s`, `20 min` from sets, amount and unit, rest optional. It has an `onEdit` callback for tap-to-edit (the editor sheet itself is out of scope); it is display only without the callback.
4. **Source chip** (`components/SourceChip.tsx`): grade letter and short citation; a "not yet reviewed" variant for draft records; `onPress` opens a sheet with the citation, grade and review state.
5. **Connection badge** (`components/ConnectionBadge.tsx`): states On phone / Laptop / Laptop + AI (with model name), and a sheet that explains what works in each state (text from journeys 4.4 and TP-005 10.4). It takes the state as a prop; no new networking.
6. Each component appears in the gallery in both themes, with the media frame shown for an image-pair exercise, a GIF exercise, a video URL and an exercise with no media.
7. Unit tests for the pure parts (dose formatting, media lookup and fallback choice, require-map drift).

Allowed changes: apps/mobile/src/components/** (new files; Toggle/ToggleGroup in ui/ for the tape mark), apps/mobile/src/app/gallery.tsx, apps/mobile/scripts/** (require-map generator), packages/catalog/src/index.ts (export helpers only), apps/mobile/package.json and pnpm-lock.yaml (only if a video player package is needed: prefer `expo-video`), docs/evidence/UI1e/**
Explicit exclusions: no screen changes; no body map (BM1); no server media cache (S20); no data edits in media.json.
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; npx expo export -p android; gallery screenshots light and dark
Required evidence/artifacts: gallery screenshots; a short screen recording or two frames showing the image-pair loop
Agent/runtime preference, if any: Claude Sonnet 5.5 subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: if a credit cannot be shown as the licence requires, stop and report
Completion condition: validated result + PR -> In review
Merge authority: Azhar
