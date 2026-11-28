# UI2a: Today: load gauge, session card, streak and points, week strip
Project / milestone / feature: OpenPhysio / v0.2 / PRD-002
Lane: UI
Status: In review
Approved scope reference: docs/tasks/v0.2/README.md, docs/tasks/EXECUTION.md
Approved product specification ID/version: PRD-002 0.2-draft, v0.2 slice (D-18)
Approved technical plan ID/version: TP-003 v1 sections 2 and 5 (D-19); kit D-16
Acceptance criteria covered: AC-1, AC-2 ("readiness or training-load gauge, today's session card, my streak and this week's consistency at a glance, without scrolling on a Pixel 8a")
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: docs/tech/TP-003-ui.md section 2 (tiles are doorways, one big number per tile, colour means state); apps/mobile/src/app/(tabs)/index.tsx (UI0's Today); apps/mobile/src/components (StatTile, Ring, WeekStrip, EmptyState from UI1b); apps/mobile/src/play/usePlay.ts (AP3b: streak, thisWeek, ledgerToday); apps/mobile/src/lib/plandb.ts; apps/mobile/src/health/BandCard.tsx; eslint.config.js legacy allowlist
Dependencies and required completion state: UI1b, AP3b, F4 merged

Expected result:
1. Today, top to bottom, all visible without scrolling on a 1080×2400 screen at default font size (when there is at most one session today):
   - **Week ring** (the gauge): this week's consistency, done ÷ planned from `usePlay().thisWeek`, label "3 of 5". State colour from data, not a magic number in the screen: good when on track for the streak threshold (`playRules.streak.threshold`), watch when behind, never stop (stop is reserved for pain and safety).
   - **Streak tile** (weeks, from `usePlay().streak.current`) and **points tile** (this week's points). Tapping the points tile opens a small sheet listing today's ledger entries (what earned what), so points are explainable.
   - **WeekStrip** for the current week from planned sessions (done vs planned dots; session-type colours from tokens).
   - **Today's session card(s)**: as UI0's card, but compact (title, type badge, exercise count, Start). With two sessions (one hard + one light, F4), both cards still fit or the second collapses to one line.
   - Rest day / no plan: EmptyState with the right action (existing logic).
   - "Review next week" stays as a slim banner when it applies.
2. The Band card moves below the fold (it may scroll) and is restyled on the kit (remove BandCard.tsx from the colour-lint allowlist).
3. Remove `(tabs)/index.tsx` and any other file you fully migrate from the legacy allowlist.
4. No new logic in the screen: derive tile values in a small pure helper with unit tests (e.g. `todaySummary(play, planned, today, rules)`).
5. Screenshots light and dark on the emulator (with a seeded plan and at least one logged session so the ring and tiles show real values), into docs/evidence/UI2a/.

Allowed changes: apps/mobile/src/app/(tabs)/index.tsx, apps/mobile/src/today/** (new: helper, sheet), apps/mobile/src/health/BandCard.tsx, apps/mobile/src/app/_layout.tsx (register the points sheet route only), eslint.config.js (allowlist removals only), docs/evidence/UI2a/**
Explicit exclusions: no engine or play-rule changes; other screens (UI2b–d).
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; npx expo export -p android; screenshots
Required evidence/artifacts: Today light and dark, plus the points sheet
Agent/runtime preference, if any: Claude Sonnet subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: per EXECUTION.md escalation conditions
Completion condition: validated result + PR -> In review
Merge authority: orchestrator into v0.1 after review (D-9); Azhar for v0.1 -> main

## Checkpoint (implementer, In review)
- Done: Today rebuilt as tiles: week ring (state from `todaySummary`), streak and points tiles, WeekStrip, compact session cards, slim review banner, Band card on the kit (below the fold). Points sheet (`today-points` route, `src/today/PointsSheet.tsx`) lists today's ledger. `(tabs)/index.tsx` was already off the allowlist; `BandCard.tsx` removed from it.
- Validation: lint (0 errors), typecheck, `expo export -p android` pass; `pnpm test` 41 files / 358 tests pass (new: `src/today/todaySummary.test.ts`).
- Evidence: `docs/evidence/UI2a/` (today and points sheet, light and dark, emulator, seeded plan with one finished session). Everything down to the second session card fits without scrolling at 1080x2400; the Band card is below the fold.
- Deviation: a thin route file `apps/mobile/src/app/today-points.tsx` (expo-router needs the route under `app/`); the sheet itself is in `src/today/`.
- Open: the tab header's Progress icon is invisible in dark mode (existing `(tabs)/_layout.tsx`, out of scope).

## Checkpoint (repair after review)
- Points sheet now groups today's ledger by event (count and summed points, first-seen order) via pure `groupLedger` in `src/today/todaySummary.ts`, with a unit test. Rebased on origin/v0.1. `points-sheet-light.png` retaken. Progress icon and header ripple go to UI2d.
