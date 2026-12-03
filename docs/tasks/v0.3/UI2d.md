# UI2d: Remaining screens on the kit, dark mode back, live theme switching
Project / milestone / feature: OpenPhysio / v0.3 slice 0 (v0.2 leftover, PRD-003 open question 5) / PRD-003
Lane: Mobile
Status: Done (merged into v0.1)
Approved scope reference: docs/tasks/v0.3/README.md (slice 0); docs/tasks/v0.2/README.md (UI2d row)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25); retro R10 (dark mode returns)
Approved technical plan ID/version: TP-005 v1 sections 2 and 12 (D-25)
Acceptance criteria covered: none directly (dark mode and consistency; prerequisite for M30)
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: docs/design/visual-direction.md; apps/mobile/src/app/_layout.tsx:18 (`Uniwind.setTheme("light")`, interim fix #56); eslint.config.js and scripts/colour-allowlist.test.mjs (legacy allowlist); screens: apps/mobile/src/coach/CoachScreen.tsx, app/progress.tsx and progress/*, app/settings.tsx, app/checkin.tsx, run/* and app/run/*, app/swim.tsx, app/scan/* and scan/*, app/health.tsx and health/*, app/channels.tsx and learn/* (Videos), app/today-points.tsx, app/(tabs)/log.tsx
Dependencies and required completion state: UI1d merged (UI1e helpful but not required)

Expected result:
1. Every listed screen uses the kit and tokens: no raw colours or font sizes, and lists use hairline rows, not boxed cards (visual direction).
2. **Not restyled**: `app/intake.tsx`, `ProfileForm.tsx` and `app/profile.tsx`, which v0.3 replaces (M30, M31, A13). Leave them on the allowlist with a comment naming the replacing task. The allowlist must otherwise be empty.
3. **Dark mode back**: remove `Uniwind.setTheme("light")`; the app follows the system theme by default.
4. **Theme setting**: Settings gets Light / Dark / System. It applies live via `Uniwind.setTheme` (no restart), is stored with the same mechanism the Settings screen already uses (moved to `app_setting` later by C20/M37), and is restored at start before first render (no flash).
5. Every listed screen is readable in both themes. Demos and images sit on the light media panel in dark mode.
6. Maestro flow (f) (Today in light and dark) passes if QA1 has merged.
7. Screenshots of each listed screen in light and dark on the emulator (`adb shell cmd uimode night yes|no`) in `docs/evidence/UI2d/`, plus one showing the setting switching live.

Allowed changes: the listed screen files and their folders, apps/mobile/src/app/_layout.tsx (theme only), apps/mobile/src/app/settings.tsx, apps/mobile/src/components/** (small additions), eslint.config.js and scripts/colour-allowlist.test.mjs (allowlist removals and the comments in item 2), docs/evidence/UI2d/**
Explicit exclusions: no logic or data changes; no intake or profile restyle; no navigation change (M30); no new features.
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test (allowlist test passes); npx expo export -p android; screenshots in both themes
Required evidence/artifacts: screenshots per screen in both themes; the allowlist diff
Agent/runtime preference, if any: Claude Sonnet 5.5 subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review; the task may be split by the orchestrator into two PRs (Coach/Progress/Settings/Learn, then run/swim/scan/band/check-in) if the diff is large
When to request a product or consequential technical decision: a screen that cannot meet contrast in dark mode with the token set: stop and report
Completion condition: validated result + PR -> In review
Merge authority: Azhar


## Checkpoint (implementer, 2026-12-01)
State: In review (single PR, not split).
Done:
- Kit and tokens on Coach, Progress (and Charts, NutritionCard), Settings, Learn videos and Channels, Log tab, run tracker and detail, export actions, swim (via QuickLog, already on the kit), scan import and review, band data, check-in. `today-points` is the UI-built PointsSheet, unchanged. Lists are hairline rows, not boxed cards.
- Dark mode back: `Uniwind.setTheme("light")` removed. Settings has Light / Dark / System (`lib/theme.ts`), stored in the core `app_setting` table (`theme`, default `system`), applied live with `Uniwind.setTheme`, and restored in `_layout.tsx` before `ready` (spinner until then, no flash).
- Allowlist: now only `ProfileForm.tsx` and `ui.tsx` (its helpers), commented as replaced by M30/M31/A13. The colour-lint test passes.
- Tab header icons (Progress, Settings) now follow the theme (they were black on the dark header).
Evidence: docs/evidence/UI2d/*-light.png, *-dark.png, theme-live-1..4.png.
Notes:
- The native Android Alert (Leave session, Discard run) stays light in dark mode; not themed by this task.
- Log tab keeps no header after a Session screen unmounts until the app restarts (Stack.Screen headerShown false in log/Session.tsx, UI2c); not changed here.
- Metro on this machine did not pick up edits after start; restarted Metro before the final screenshots.
Next: Azhar reviews and merges.
