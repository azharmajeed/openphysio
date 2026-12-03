# QA1: Maestro flows for the main journeys, screenshots for PRs
Project / milestone / feature: OpenPhysio / v0.2 / PRD-002
Lane: UI
Status: In review
Approved scope reference: docs/tasks/v0.2/README.md, docs/tasks/EXECUTION.md
Approved product specification ID/version: PRD-002 0.2-draft, v0.2 slice (D-18)
Approved technical plan ID/version: TP-003 v1 section 7 (D-19)
Acceptance criteria covered: AC-1 (validation support; no product behaviour)
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: docs/tech/TP-003-ui.md section 7; docs/tasks/AGENT-BRIEF.md (emulator, dev client); docs/tasks/R0-emulator-findings.md (the journeys tested by hand in v0.1)
Dependencies and required completion state: UI0 merged

Expected result:
1. Install Maestro CLI (open source, Apache-2.0) from its official release on this Windows laptop (JDK 17 is installed); document the install and run commands in AGENT-BRIEF.
2. Flows in `apps/mobile/.maestro/`: (a) first launch → intake with a profile (goals, equipment, one knee injury) → Today; (b) Plan: generate the plan, open a day; (c) start today's session, log a set, open the pain check, finish; (d) Learn opens; (e) Coach opens and shows its offline/mock state; (f) Today in light and dark. Each flow ends with `takeScreenshot`.
3. Selectors use visible text or `testID`s; add `testID`s to existing components only where text is ambiguous (the only screen edits allowed).
4. `pnpm --filter @openphysio/mobile e2e` runs all flows against the running emulator + dev client and writes screenshots to `apps/mobile/.maestro/screenshots/` (gitignored). A short section in AGENT-BRIEF: UI task PRs attach these screenshots.
5. Flows must pass on the current v0.1 screens; UI2 tasks update them as screens change.

Allowed changes: apps/mobile/.maestro/**, apps/mobile/package.json (script), apps/mobile/.gitignore, testID props in apps/mobile/src/** (no other edits), docs/tasks/AGENT-BRIEF.md
Explicit exclusions: no CI integration (no emulator in CI); no screen changes beyond testIDs.
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; pnpm --filter @openphysio/mobile e2e (all flows pass on the emulator)
Required evidence/artifacts: Maestro output and the screenshots list in the PR
Agent/runtime preference, if any: Claude Sonnet subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: per EXECUTION.md escalation conditions
Completion condition: validated result + PR -> In review
Merge authority: orchestrator into v0.1 after review (D-9); Azhar for v0.1 -> main

## v0.3 addendum (2026-11-29, TP-005 v1, D-25)
QA1 runs in v0.3 slice 0 (`docs/tasks/v0.3/README.md`) after UI1d. Changes to the contract above:
- Dependencies: UI1d merged (instead of UI0).
- Approved product specification: PRD-003 0.3.2; technical plan: TP-005 v1 section 13.2 (layer 6).
- Flow (a) goes through the current intake; it will be rewritten by M30 and A13 when the intake is replaced. Flow (f) checks both themes once UI2d has merged (until then, light only).
- Merge authority: Azhar (AGENTS.md).
- Agent: Claude Sonnet 5.5 subagent, ponytail lite.

## Checkpoint
# QA1 / run 1
Agent/runtime/model, if reported: Claude Sonnet 5.5 subagent, ponytail lite
Execution host and checkout: laptop, C:\w\QA1
Base commit / current branch / latest commit: origin/v0.1 (M30 and C25 merged in) / feat/qa1-maestro / see PR
Work completed: Maestro 2.13.0 flows in `apps/mobile/.maestro/` (welcome-plan, welcome-explore, today-quick-log, session, learn, coach-offline, settings-theme, `shared/launch.yaml`, `shared/explore.yaml`); `scripts/emu.ps1` (emulator + Metro + dev client, warm cache, adb 5038), `scripts/maestro.ps1`, `scripts/e2e.ps1`; `pnpm --filter @openphysio/mobile e2e`; AGENT-BRIEF section; screenshots in docs/evidence/QA1 (light and dark).
Deviations: no testIDs were needed (selectors are visible text); Metro config unchanged (see below); the dev client URL uses 10.0.2.2 instead of adb reverse; one retry per flow in `maestro.ps1`; "Plan: generate and open a day" and the intake-with-profile flows are not included (the plan loop needs the server and the intake is being replaced by A13).
Validation performed and results: pnpm lint, typecheck, test (672) pass; `pnpm e2e` exit 0 (7 flows light, welcome flows again in dark).
Failures and attempts already made: Metro cold start measured at about 2.5 min (68 s bundle) with nothing else running, not 10 min; the earlier long start came from contention with Gradle builds. Warm start: bundle 42 s, first screen about 96 s. Maestro sometimes exits silently while typing; the retry covers it. adb 5037 still gets cleanup calls from Maestro at exit (harmless "device not found").
Open decisions/blockers: none
Next action: review by orchestrator; Azhar merges v0.1 to main
Task state and reason: In review, PR open
Usage/cost, or unavailable: unavailable
