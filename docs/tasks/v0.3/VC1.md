# VC1: Mic sheet on every input screen (on-device recognition, confirm before save)
Project / milestone / feature: OpenPhysio / v0.3 slice 1 / PRD-003
Lane: Voice
Status: Ready
Approved scope reference: docs/tasks/v0.3/README.md (slice 1)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25)
Approved technical plan ID/version: TP-005 v1 section 8.1 (D-25)
Acceptance criteria covered: AC-16
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: journeys pattern 4.1; apps/mobile/src/log/useVoice.ts; core parser and red flags (C24); UI1e components
Dependencies and required completion state: UI1e and C24 merged

Expected result:
1. `MicSheet`: hold to speak, live transcript, release -> fields (each screen passes a zod schema and parser); uncertain fields in `watch`; edit or say again; confirm saves; nothing saved on release.
2. On-device recognition; off-device only via a setting (one key in settings defaults).
3. Every transcript goes through the core red-flag check first -> safety stop.
4. On-phone parser now; an `extract` hook for S24.
5. Wired into set logging (replacing the current voice path), screening and history (if A13 merged), Profile injury story (if M31 merged).

Allowed changes: apps/mobile/src/voice/** (new), apps/mobile/src/log/useVoice.ts and callers, listed input screens (mic slot only), packages/core/src/settings/defaults.json (one key), apps/mobile/.maestro/**
Explicit exclusions: no AI calls, no live agent
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; npx expo export -p android; Maestro flow for the screen (QA1) and screenshots in light and dark
Required evidence/artifacts: screenshots: transcript and fields, uncertain field, red-flag stop
Agent/runtime preference, if any: Claude Sonnet 5.5 subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: per EXECUTION.md
Completion condition: validated result + PR -> In review
Merge authority: orchestrator into v0.1 after review and green CI (D-26); Azhar for v0.1 -> main

## Checkpoint: VC1 / run 1
Agent/runtime/model, if reported: Claude Sonnet 5.5 subagent, ponytail lite
Execution host and checkout: laptop, `C:\w\VC1`
Base commit / current branch / latest commit: origin/v0.1 (ddf2690) / feat/vc1-mic-sheet / see PR
Task/spec version: VC1 Ready, PRD-003 0.3.2, TP-005 v1 8.1
Work completed: items 1 to 4 and the set-logging and Profile injury wiring of item 5. `apps/mobile/src/voice/`: `MicSheet` (hold to speak, live transcript, fields beside it, unsure fields in `watch`, edit by typing or say again, Confirm), `MicButton`, `SafetyStop`, `useSpeech` (on-device only unless the new setting is on; no silent fallback to cloud), pure `interpret()` (red-flag check, then optional `extract` hook, then the phone parser, then schema cleaning) and `setLogParser` / `injuryParser`. One new setting key `voice.offDeviceRecognition` (default false) with a Voice choice in Settings. Set logging uses the sheet in place of `log/useVoice.ts` (deleted). The Profile injury editor has a mic that fills area, side and behaviour. Maestro flow `.maestro/voice.yaml` written, not run. A13 screens (screening, history, intake) not touched; the adoption API is in the PR.
Uncommitted changes and where they are preserved: none after commit
Validation performed and results: see PR
Artifacts, preview, and PR links: see PR. Screenshots pending (emulator run 2)
Failures and attempts already made: none
Open decisions/blockers: (1) the safety stop cannot name the triggering record: core `detectRedFlag` returns a boolean, and a new function was out of scope. (2) Pattern 4.5's "planning resumes only after a professional has cleared" is not built here; the mic stop only shows the advice and discards the transcript (`onSafetyStop` lets a screen pause its flow). (3) Confirm on the Profile injury editor fills the form; saving stays the form's own Save injury. (4) No haptics module is installed, so Confirm uses `Vibration` (react-native). (5) Transcripts are not stored (history interview keeps them: A13's call).
Next action: review, merge; emulator run 2 for screenshots and the Maestro flow; A13 follow-up wires its screens
Task state and reason: In review (PR open)
Usage/cost, or unavailable: unavailable
