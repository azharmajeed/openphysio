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
