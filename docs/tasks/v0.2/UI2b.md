# UI2b: Plan: compact week strip, day detail, collapsible "Not everything fit"
Project / milestone / feature: OpenPhysio / v0.2 / PRD-002
Lane: UI
Status: In review
Approved scope reference: docs/tasks/v0.2/README.md, docs/tasks/EXECUTION.md
Approved product specification ID/version: PRD-002 0.2-draft, v0.2 slice (D-18)
Approved technical plan ID/version: TP-003 v1 sections 2 and 5 (D-19); kit D-16
Acceptance criteria covered: AC-1
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: docs/tech/TP-003-ui.md section 5 (Plan row); apps/mobile/src/app/(tabs)/plan.tsx (v0.1 grid); apps/mobile/src/plan/SessionCard.tsx, QuickLog.tsx; apps/mobile/src/lib/plan.ts (calendar, planColors, describeItem); apps/mobile/src/components (WeekStrip, EmptyState, IconButton, sheet.ts); apps/mobile/src/app/(tabs)/index.tsx and src/today (UI2a: card style to match); eslint.config.js legacy allowlist
Dependencies and required completion state: UI2a merged

Expected result:
1. Plan screen: one WeekStrip per week of the 4-week block (or a week pager with the current week first), small type dots, done/missed states; tapping a day shows that day's sessions below (compact cards like UI2a's, expandable to the full exercise list with targets via SessionCard restyled on the kit).
2. "Not everything fit": a collapsed row with a count ("3 changes to your goals") that expands to the warning list (existing `savedWarnings()`), instead of the large banner.
3. Generate / Regenerate: Generate is the empty-state action; Regenerate moves to a header overflow (IconButton) with the existing confirm dialog (use the kit Dialog).
4. SessionCard and QuickLog restyled on the kit; remove plan.tsx, SessionCard.tsx and QuickLog.tsx from the colour-lint allowlist. Keep the F1 rule (session-type colours handed out in order, from tokens).
5. No logic changes; any new derivation in a pure helper with a unit test.
6. Screenshots (light; the app is forced light until UI2d) on the emulator: a week with sessions, a selected day expanded, the warnings expanded, and the empty state; into docs/evidence/UI2b/.

Allowed changes: apps/mobile/src/app/(tabs)/plan.tsx, apps/mobile/src/plan/**, apps/mobile/src/app/(tabs)/_layout.tsx (header action only), eslint.config.js (allowlist removals only), docs/evidence/UI2b/**
Explicit exclusions: plan engine; Today; session player (UI2c).
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; npx expo export -p android; screenshots
Required evidence/artifacts: the four screenshots
Agent/runtime preference, if any: Claude Sonnet subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: per EXECUTION.md escalation conditions
Completion condition: validated result + PR -> In review
Merge authority: orchestrator into v0.1 after review (D-9); Azhar for v0.1 -> main

## Checkpoint
# UI2b / run 1
Agent/runtime/model, if reported: Claude Sonnet subagent, ponytail lite
Execution host and checkout: C:\w\UI2b, branch feat/ui2b-plan
Base commit / current branch / latest commit: origin/v0.1 25e1413 / feat/ui2b-plan / see PR
Task/spec version: UI2b contract, TP-003 v1 sections 2 and 5
Work completed: Plan screen on the kit (one week row per week, tap a day for compact collapsible session cards, collapsed "N changes to your goals" row, Generate as empty-state action, Regenerate icon with kit Dialog); SessionCard and QuickLog restyled; three files removed from the colour allowlist; pure helpers with a unit test; four screenshots plus the QuickLog one.
Uncommitted changes and where they are preserved: none after commit
Validation performed and results: pnpm lint (0 errors; 1 warning in generated .expo/types), pnpm typecheck, pnpm test (42 files, 358 tests) pass; npx expo export -p android ok; emulator screenshots in docs/evidence/UI2b/
Artifacts, preview, and PR links: see PR
Failures and attempts already made: none
Open decisions/blockers: none
Next action: review
Task state and reason: In review (PR open)
Usage/cost, or unavailable: unavailable
