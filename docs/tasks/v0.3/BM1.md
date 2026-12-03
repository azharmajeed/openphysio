# BM1: Body map component (front and back, keyed by catalogue muscle ids)
Project / milestone / feature: OpenPhysio / v0.3 slice 2 / PRD-003
Lane: Mobile
Status: In review (screenshots pending, emulator run 2)
Approved scope reference: docs/tasks/v0.3/README.md (slice 2)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25)
Approved technical plan ID/version: TP-005 v1 section 12 (item 6), D-25 q8 (D-25)
Acceptance criteria covered: AC-19, AC-21
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: docs/design/visual-direction.md (body map rules: neutral silhouette, left-half shapes mirrored, regions keyed by catalogue muscle ids, nothing at the groin, hip flexors and adductors stop short of the midline; motion: 200 ms fill from the centre); docs/design/wireframes/index.html (the sketch paths to clean up, per D-25 q8); packages/knowledge data muscle-groups and body-map-areas.json; packages/catalog primaryMuscles ids; react-native-svg (installed)
Dependencies and required completion state: UI1d merged

Expected result:
1. `components/BodyMap.tsx`: front and back SVG from the cleaned-up wireframe paths (no new art commission, D-25 q8), one region per catalogue muscle group id, mirrored left/right.
2. Region states: off, primary (tape), secondary (skin), injured ring (watch); props for selected ids, injured areas, onPress(muscleId).
3. Selection fill motion (200 ms), instant under reduced motion; accessible labels per region.
4. A data test: every catalogue muscle group id maps to a region and every region id exists in the knowledge data.
5. Gallery entry in both themes.

Allowed changes: apps/mobile/src/components/BodyMap.tsx and assets under apps/mobile/src/components/bodymap/**, apps/mobile/src/app/gallery.tsx, tests, docs/evidence/BM1/**
Explicit exclusions: no groin detail; no screens (M40)
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; npx expo export -p android; Maestro flow for the screen and screenshots in light and dark
Required evidence/artifacts: gallery screenshots front/back, both themes, each state
Agent/runtime preference, if any: Claude Sonnet 5.5 subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: a muscle group that cannot be drawn without groin detail: stop and report
Completion condition: validated result + PR -> In review
Merge authority: orchestrator into v0.1 after review and green CI (D-26); Azhar for v0.1 -> main

## Checkpoint: BM1 / run 1 (code only)
Agent/runtime/model, if reported: Claude Sonnet 5.5 subagent, ponytail lite
Execution host and checkout: C:\w\BM1
Base commit / current branch / latest commit: origin/v0.1 / feat/bm1-body-map / see PR
Task/spec version: PRD-003 0.3.2, TP-005 v1 section 12 item 6, D-25 q8
Work completed: BodyMap component (front/back, mirrored halves, off/primary/secondary/injured ring, 200 ms fill from the region centre via clip circle, ReduceMotion.System, per-region accessible buttons), regions.ts geometry (wireframe paths, no new art), data + geometry test, gallery entry, Maestro flow `.maestro/body-map.yaml` (not run)
Uncommitted changes and where they are preserved: none after commit
Validation performed and results: pnpm lint, typecheck, test, `npx expo export -p android` all green; emulator not used (run 2)
Artifacts, preview, and PR links: PR into v0.1; screenshots pending (emulator run 2)
Failures and attempts already made: none outstanding
Open decisions/blockers: none. All 17 knowledge muscle groups drawn; none needs groin detail
Next action: run 2 with the emulator: run body-map.yaml, check the animated clip fill renders on device, capture front/back x light/dark x each state into docs/evidence/BM1/
Task state and reason: In review, awaiting screenshots
Usage/cost, or unavailable: unavailable
