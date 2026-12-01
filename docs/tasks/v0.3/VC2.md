# VC2: Cascade voice in Coach: on-device recognition, fast model, Android TTS
Project / milestone / feature: OpenPhysio / v0.3 slice 4 / PRD-003
Lane: Voice
Status: Ready
Approved scope reference: docs/tasks/v0.3/README.md (slice 4)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25)
Approved technical plan ID/version: TP-005 v1 sections 8.1, 8.2 (route B) (D-25)
Acceptance criteria covered: AC-16, AC-17
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: TP-005 8.2; journeys 4.2 (cascade for Coach chat, history interview, decided); VC1 mic sheet; S23 chat proposals; expo-speech (Android TTS)
Dependencies and required completion state: VC1 and S23 merged

Expected result:
1. Coach: hold-to-talk and a hands-free mode: on-device recognition -> red-flag check -> S23 chat -> reply text spoken with Android TTS (`expo-speech`); recognition stays open while TTS plays and speech start stops TTS (interruptible).
2. Proposals from chat still go to proposal review; values to confirm-before-save; nothing applied by voice without the confirm (apply by voice allowed after the before/after is shown, P6).
3. Mute button; the agent never reads fixed scripts (decided).
4. Without the server: speech in, text out, on-phone parser.

Allowed changes: apps/mobile/src/coach/**, apps/mobile/src/voice/**, apps/mobile/package.json and pnpm-lock.yaml (expo-speech), apps/mobile/.maestro/**
Explicit exclusions: no Gemini Live (VC3/VC4)
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; npx expo export -p android; Maestro flow and screenshots in light and dark (emulator only)
Required evidence/artifacts: screen recording or screenshots of a spoken exchange on the emulator
Agent/runtime preference, if any: Claude Sonnet 5.5 subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: per EXECUTION.md
Completion condition: validated result + PR -> In review
Merge authority: orchestrator into v0.1 after review and green CI (D-26); Azhar for v0.1 -> main
