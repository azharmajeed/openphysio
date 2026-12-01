# VC4: Live agent on the chosen route in the assessment guide and session player
Project / milestone / feature: OpenPhysio / v0.3 slice 4 / PRD-003
Lane: Voice
Status: Ready
Approved scope reference: docs/tasks/v0.3/README.md (slice 4)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25)
Approved technical plan ID/version: TP-005 v1 section 8.2 (D-25)
Acceptance criteria covered: AC-17
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: D-27 (route chosen in VC3); VC3 interface and tools; A14 assessment runner; UI2c session player; journeys 4.2, P4, P6
Dependencies and required completion state: VC3 decided (D-27); A14 and UI2c merged

Expected result:
1. The chosen route wired into the assessment guide (sets up tests, counts holds, hears results as pending values, safety warnings) and the session player (rest-end prompts, answers questions), speaking only when it helps; silent by default; one-tap mute; audio follows the phone output.
2. Reconnect between tests when a provider session ends (Gemini about 15 min) without the user noticing, or the guide continues by screen.
3. Live-agent minutes and spend shown; stops at its cap with the screen/tap fallback.
4. Tests with a stubbed session; device check by Azhar.

Allowed changes: apps/mobile/src/agent/**, apps/mobile/src/assessment/** (agent hooks), apps/mobile/src/log/** (agent hooks), apps/server/src/ai/live/**
Explicit exclusions: no fixed scripts read aloud
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; npx expo export -p android; Maestro flow and screenshots in light and dark (emulator only)
Required evidence/artifacts: device check checklist results from Azhar
Agent/runtime preference, if any: Opus
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: per EXECUTION.md
Completion condition: validated result + PR -> In review
Merge authority: orchestrator into v0.1 after review and green CI (D-26); Azhar for v0.1 -> main
