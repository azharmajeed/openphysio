# VC3: Live agent evaluation: Gemini Live vs event-driven cascade
Project / milestone / feature: OpenPhysio / v0.3 slice 4 / PRD-003
Lane: Voice
Status: Ready
Approved scope reference: docs/tasks/v0.3/README.md (slice 4)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25)
Approved technical plan ID/version: TP-005 v1 section 8.2 (D-25)
Acceptance criteria covered: AC-17
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: TP-005 8.2 (routes, shared tools, scenarios, metrics); docs/research/v0.3-ai-voice-pose.md sections 2-4; D-25 q4 (evaluation approved, paid calls capped at about $3, Azhar runs it on his phone, Google AI Studio key on the paid tier in the server .env as GEMINI_API_KEY)
Dependencies and required completion state: S21, VC2 and A12 merged; Azhar's phone time

Expected result:
1. One live-agent interface on the phone with two routes: (A) Gemini Live over WebSocket with a short-lived token issued by the server from GEMINI_API_KEY, PCM audio in and out (spike `react-native-audio-api` or similar first; report if RN 0.88 audio streaming fails); (B) event-driven cascade (VC2 plus app events: test started, hold reached, rest ended, reading confirmed, pain reported) where the model decides to speak via a `say` tool or stay silent.
2. Shared phone-side tools: record_pending_value, next_step, repeat_instruction, safety_warning (always spoken), mute.
3. Three scripted scenarios (three assessment tests with a hold count and a spoken result; a rest period with a rest-end prompt and a mid-rest question; an interruption and a spoken red-flag phrase), with a metrics logger: end-of-speech to first audio (median, 90th percentile), stop-on-interrupt time, unwanted and missed utterances, numbers and sides heard correctly, tool-call correctness, reconnect gap, battery and heat over 25 min, cost per minute.
4. Azhar runs each scenario on both routes on the Pixel (about an hour). Paid calls only in that approved batch (D-25 q4, cap about $3); the app enforces the cap from the ledger. Results and Azhar's preference go into a decision record (D-27) choosing the route.

Allowed changes: apps/mobile/src/agent/** (new), apps/mobile/package.json and pnpm-lock.yaml (audio package), apps/server/src/ai/live/** (token issuer, minutes ledger), .env.example (GEMINI_API_KEY name only), docs/decisions/D-27.md (results), docs/tasks/v0.3/VC3.md (checkpoint)
Explicit exclusions: never read .env; no calls outside the approved batch; agents never touch the phone (Azhar runs the scenarios)
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; npx expo export -p android; Maestro flow and screenshots in light and dark (emulator only); server tests with stubbed sessions
Required evidence/artifacts: metrics table from Azhar's runs; D-27
Agent/runtime preference, if any: Opus
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: audio streaming not workable on RN 0.88: stop and report options
Completion condition: validated result + PR -> In review
Merge authority: orchestrator into v0.1 after review and green CI (D-26); Azhar for v0.1 -> main
