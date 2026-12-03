# UI1d: Visual direction on the kit (palette, type, radii, component variants)
Project / milestone / feature: OpenPhysio / v0.3 slice 0 / PRD-003
Lane: Mobile
Status: Done (merged into v0.1)
Approved scope reference: docs/tasks/v0.3/README.md (slice 0)
Approved product specification ID/version: PRD-003 0.3.2 (D-23, D-24, D-25)
Approved technical plan ID/version: TP-005 v1 section 12 (D-25); kit D-16
Acceptance criteria covered: AC-9 (look); groundwork for every screen
Repository and base branch/commit: azharmajeed/openphysio, base v0.1
Relevant files/context links: docs/design/visual-direction.md (colour table, type, space and shape, components table); docs/design/wireframes/index.html (open in a browser for reference); packages/ui-tokens (tokens.json, src/gen.ts, src/tokens.ts, src/color.ts, tokens.test.ts); apps/mobile/global.css (generated, do not hand-edit); apps/mobile/src/components/ui/* (Reusables copies); apps/mobile/src/app/gallery.tsx; apps/mobile/src/app/_layout.tsx
Dependencies and required completion state: none

Expected result:
1. `packages/ui-tokens/tokens.json` holds the visual direction's light and dark palettes (`chalk`, `surface`, `surface-2`, `ink`, `ink-2`, `line`, `tape`, `skin`, `stop`, `watch`, `good`). The generator maps them onto the Reusables variables in `global.css`: background = chalk, card and popover = surface, muted, secondary and accent = surface-2, foreground = ink, muted-foreground = ink-2, border and input = line, primary and ring = tape, primary-foreground = white (light) / `#0E1630` (dark), destructive = stop. It also emits `skin`, `watch`, `good` and `stop` as their own colour variables.
2. Contrast tests cover every pair the visual direction relies on (ink and ink-2 on chalk and surface, white or `#0E1630` on tape, stop, watch and good on chalk and surface), at least 4.5:1 for text pairs, in both themes.
3. Fonts: Archivo (normal width, 400/500/700) and a condensed display cut (Archivo Narrow 600/700 via `@expo-google-fonts/archivo-narrow`, or a generated static condensed instance if that is simple) loaded with `expo-font` before first render. Text variants in `components/ui/text.tsx` for the scale: caption 13/18, body 15/22, body-large 17/24, title 22/26 (display), screen-title 30/32 (display), metric 44/44 (display), counter 72/68 (display). Numbers use tabular figures. Sentence case, no all-caps variants.
4. Radii and spacing tokens per the visual direction: media 20, sheet 24, button 14, chip 10, row 0; 4 px grid steps 4, 8, 12, 16, 20, 28, 40.
5. Component variants in the copied Reusables components: `Button` `primary` (tape) and `quiet` (surface + line), 52 px tall, radius 14; `Tabs`/`ToggleGroup` inset segmented (surface-2 track); `Toggle` selected state ready for the tape mark (UI1e adds the mark itself); `Badge` `rehab` (skin) and `source` (outlined); `Input` pill shape with room for a mic button. Keep the existing variant names working, or update their call sites in the same PR.
6. The gallery screen shows every component and the type scale in both themes. The app stays forced light until UI2d; the gallery may switch theme locally for screenshots.
7. Screenshots of the gallery in light and dark on the emulator in `docs/evidence/UI1d/`.

Allowed changes: packages/ui-tokens/**, apps/mobile/global.css (regenerated only), apps/mobile/src/components/ui/**, apps/mobile/src/app/gallery.tsx, apps/mobile/src/app/_layout.tsx (font loading only), apps/mobile/package.json and pnpm-lock.yaml (font packages only), apps/mobile/assets/fonts/** (if a generated cut is used, with its OFL licence file), docs/evidence/UI1d/**
Explicit exclusions: no screen redesigns (UI2c, UI2d); no tape mark, media frame or body map (UI1e, BM1); do not remove `Uniwind.setTheme("light")` (UI2d does).
Setup and validation commands: pnpm lint; pnpm typecheck; pnpm test; pnpm --filter @openphysio/ui-tokens gen (no drift); npx expo export -p android; gallery screenshots on the emulator
Required evidence/artifacts: contrast test output; gallery screenshots light and dark
Agent/runtime preference, if any: Claude Sonnet 5.5 subagent, ponytail lite
Execution budget and retry limit: one implementation run + one repair after review
When to request a product or consequential technical decision: if a visual-direction colour pair fails contrast, stop and report the pair and the nearest passing value (do not pick silently)
Completion condition: validated result + PR -> In review
Merge authority: Azhar
