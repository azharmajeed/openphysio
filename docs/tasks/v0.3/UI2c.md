# UI2c: Session player redesign
Project / milestone / feature: OpenPhysio / v0.3 slice 0 (v0.2 leftover, PRD-003 open question 5) / PRD-003
Lane: Mobile
Status: Ready
Approved scope reference: docs/tasks/v0.3/README.md (slice 0); docs/tasks/v0.2/README.md (UI2c row)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25)
Approved technical plan ID/version: TP-005 v1 sections 2 and 12 (D-25)
Acceptance criteria covered: AC-9 (session cards with a demo, target, one cue and "Why and how")
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: docs/design/user-journeys.md J5 (a training day) and pattern 4.1 (voice capture); docs/design/wireframes/index.html (session player frames); docs/design/visual-direction.md; apps/mobile/src/app/session/[id].tsx; apps/mobile/src/log/Session.tsx, Rest.tsx, Pain.tsx, Picker.tsx, useVoice.ts; packages/core/src/safety/pain-monitor.ts and its tests; packages/core/src/play (points after finish and pain stop); packages/knowledge (cues, claims, exercise muscles); components from UI1d and UI1e
Dependencies and required completion state: UI1e merged

Expected result:
1. **One exercise per screen**, swiped or stepped with Next and Back:
   - a progress strip (current segment as the tape mark);
   - the media frame;
   - the exercise name (display type);
   - the target as a dose pill;
   - one cue (the first catalogue cue);
   - a "Why and how" button;
   - set rows to log: tap and voice, as today.
2. **Why and how sheet** (simple version; the full exercise page is M41): primary and secondary muscles from knowledge `exerciseMuscles`, the purpose claim, up to three cues, up to two common mistakes with fixes, and source chips with the draft label.
3. **Rest timer as a ring** after a logged set, with skip and +30 s. The rest length comes from the planned item (no new constants).
4. **Pain check as a sheet** (formSheet) with the same fields and the same outcome as today. The pain monitor's advice (continue, easier variant, stop and see a physio) and the points guard after a pain stop behave exactly as before; existing tests stay green unchanged.
5. **Session summary** at the end with sets done and the points earned (existing ledger).
6. Remove the session files from the colour-lint allowlist; no raw colours or font sizes.
7. Maestro flow (c) from QA1 updated if QA1 has merged; otherwise list the selectors QA1 should use in the PR.
8. Screenshots in light (the app is forced light until UI2d) on the emulator: exercise with an image pair, exercise with no media, Why and how open, rest ring, pain sheet, summary; into `docs/evidence/UI2c/`.

Allowed changes: apps/mobile/src/app/session/**, apps/mobile/src/log/**, apps/mobile/src/components/** (small additions only), eslint.config.js (allowlist removals only), apps/mobile/.maestro/** (session flow only), docs/evidence/UI2c/**
Explicit exclusions: no change to pain-monitor, points or logging logic in packages/core; no live agent (VC4); no new dose numbers anywhere; no plan engine changes.
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test (pain and points tests unchanged and passing); npx expo export -p android; screenshots
Required evidence/artifacts: the six screenshots; a note confirming the pain flow tests were not edited
Agent/runtime preference, if any: Claude Sonnet 5.5 subagent, ponytail lite; Opus review of the pain flow before the PR goes to Azhar (safety)
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: any change to what the pain check asks or advises: stop and report
Completion condition: validated result + PR -> In review
Merge authority: Azhar
