# OpenPhysio visual direction

Status: Draft for Azhar's review, 2026-11-28
Wireframes: `docs/design/wireframes/index.html` (open in a browser; light, dark and system themes). Demo images in `wireframes/media/` are copies of catalogue media with their licences (CC BY-SA 4.0, credited on each frame).
Applies to: the v0.3 screens in `docs/design/user-journeys.md`, section 7

## The idea: the physio's tape and the anatomy chart

The current UI reads as generic because it borrows nothing from the subject. Physiotherapy has a visual world of its own: kinesiology tape on skin, anatomy charts in a clinic, the whiteboard numbers in a gym. This direction takes two things from that world and keeps everything else quiet.

1. **The body map is the signature.** A flat anatomy-chart figure (front and back) appears wherever muscles matter: the library, exercise detail, routine coverage, findings, and as the stand-in when an exercise has no demo. It is how people navigate the library. Rules: a neutral silhouette with each muscle group as its own region, drawn as left-half shapes mirrored so the figure is symmetric; regions are keyed by catalogue muscle ids (`quads`, `glutes`, …); nothing is drawn at the groin, and the hip flexors and adductors stop short of the midline. For the app, replace the wireframe paths with an illustrator-drawn SVG set to the same ids (a small, one-off design task).
2. **Tape marks what is active.** A strip of tape, with slanted cut ends, marks the selected tab, the chosen filter, the current step and the protected rehab priority. It is used sparingly, only where something is selected or protected, so it keeps its meaning.

Everything else is calm: chalk-coloured background, ink text, thin dividers, real content.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `chalk` | `#F2F4F1` | `#121C24` | Screen background (cool, not cream) |
| `surface` | `#FFFFFF` | `#1A2630` | Raised panels, sheets, media frames |
| `surface-2` | `#E6EAE6` | `#22313C` | Inset areas, steppers, inactive body regions |
| `ink` | `#1D2B33` | `#E4EAE6` | Text, icons (slate, not black) |
| `ink-2` | `#4A5A62` | `#9DAAB0` | Secondary text |
| `line` | `#CDD4D0` | `#2C3B46` | Dividers, outlines |
| `tape` | `#2346C8` | `#7D97FF` | Primary action, selection, primary muscle on the body map |
| `skin` | `#E8C9A4` | `#C9A47A` | Secondary muscle on the body map; tape-beige accents only |
| `stop` | `#C2362F` | `#F0776E` | Safety stop, red flags (TP-003 safety colours) |
| `watch` | `#A8660F` | `#E0A64A` | Cautions, injured area ring, "roughly" measurements |
| `good` | `#2F7D55` | `#62C08E` | Within limits, improvement beyond the error band |

Rules:
- Safety colours outrank everything; they are never used for decoration or branding.
- `tape` is the only accent. No gradients, no tinted shadows.
- Text on `tape` uses white in light mode and `#0E1630` in dark mode (contrast ≥ 4.5:1 in both).
- Dark mode is its own palette (deep slate blue), not an inverted light theme.

## Type

| Role | Face | Weights | Why |
| --- | --- | --- | --- |
| Display: screen titles, exercise names, big numbers (reps, load, angles, timers) | **Archivo, condensed width** (about 72%) | 600, 700 | A rep count readable at arm's length; long exercise names fit a phone width |
| Body: everything else | **Archivo, normal width** | 400, 500, 700 | Plain, sturdy numerals (no slashed zero), true tabular figures, very legible small |

One family with a width axis keeps display and body related while still clearly different. Google Fonts serves Archivo as a variable font (width 62–125, weight 100–900). React Native cannot drive the width axis, so the app bundles two static cuts: Archivo (normal) and a condensed instance generated from the variable font (or Archivo Narrow, `@expo-google-fonts/archivo-narrow`, if generating is not worth it).

Changed on 2026-11-28 after Azhar's review: the first choice (Barlow Condensed with Atkinson Hyperlegible) made numbers look odd, mainly Atkinson's slashed zero.

Scale (px, line-height): 13/18 caption · 15/22 body · 17/24 body large · 22/26 title (display) · 30/32 screen title (display) · 44/44 metric (display) · 72/68 rep counter (display).

- Sentence case everywhere. No all-caps labels, no tracked-out eyebrows.
- Numbers use tabular figures (`font-variant-numeric: tabular-nums`) so counters do not jump.
- Approximate values say so in words next to the number ("about 95°, roughly ±15°"), set in `watch`.
- Exercise demos sit on a light media panel in both themes: the licensed line drawings (Everkinetic) are black on white and disappear on a dark background.

## Space and shape

- 4 px grid. Screen gutters 20 px. Spacing steps: 4, 8, 12, 16, 20, 28, 40.
- Radius follows hierarchy, not one value for everything: media frames 20, sheets 24 (top corners), buttons 14, chips 10, list rows 0 (rows are separated by a hairline, not boxed).
- No card grids of identical boxes. Lists are lists; only the thing to act on next (today's session, the current exercise) gets a raised panel.
- Touch targets ≥ 48 px; primary actions sit in the bottom third for one-handed use.

## Motion

- One signature moment: when a muscle is chosen, its region fills with tape colour from the centre out (200 ms) while the sheet rises.
- Demos loop as two-frame image pairs (600 ms per frame) or GIFs; they pause when off-screen.
- Responsive motion only (sheets, set ticked, rest ring). No entrance animations on screens or cards.
- `prefers-reduced-motion` (and Android's "remove animations"): demos show a still frame with a play button; fills are instant.

## Components: shadcn (React Native Reusables) plus a few of our own

The app already uses shadcn's model: React Native Reusables on Uniwind, copied into `apps/mobile/src/components/ui` (D-16). The current screens look generic because they use the kit's default "new-york / neutral" theme unchanged. The fix is to theme it with these tokens, not to replace it. Reusables gives accessible behaviour (focus, screen readers, states); the look comes from `global.css`.

| Wireframe element | Reusables component | Change from the default |
| --- | --- | --- |
| Buttons (Start, Log set, Add to routine) | `Button` | Variants `primary` (tape), `quiet` (surface + line); 52 px tall, radius 14 |
| Exercises / Videos, My plan / My routines | `Tabs` or `ToggleGroup` | Inset segmented style (surface-2 track) |
| Filter chips, effort (Easy / Hard / Max) | `Toggle`, `ToggleGroup` | Selected state is the tape mark (slanted ends), not a filled pill |
| Proposal, weekly review, next-morning check | `Card` | Only for the thing to act on next; lists stay plain rows |
| Rows in lists | `Separator` + `Text` | Hairline rows, no boxes |
| Rehab tag, source grade | `Badge` | `skin` tag, outlined source chip |
| Confirm, safety stop | `Dialog`; sheets via Expo Router `formSheet` (D-16) | — |
| Text field in Coach, search | `Input` | Pill shape, mic button beside it |
| Progress strip in the session player, outline stages | `Progress` | Current segment in tape |
| Settings toggles | `Switch` | — |

Our own components (not in any kit): **Body map** (front/back, states off / primary / secondary / injured ring) · **Tape mark** (tab indicator, selected chip, current step, "Protected") · **Media frame** (image pair loop, GIF, video, no-demo fallback showing the body map, credit line, "close match" note) · **Dose pill** (`3 × 10`, tap to edit sets, reps, rest) · **Rep counter** · **Suggestion row** (reason + Add) · **Caution band** · **Proposal before/after**.
