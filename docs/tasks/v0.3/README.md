# v0.3 tasks: plans from physio knowledge and AI

> **TP-005 approved ([D-25](../../decisions/D-25.md), 2026-11-29).** Tasks stay Draft until their contract (`docs/tasks/v0.3/<ID>.md`, template section 4) is written; the contract moves a task to Ready.
>
> **Ready (contracts written 2026-11-29):** slice 0: [UI1d](UI1d.md), [UI1e](UI1e.md), [UI2c](UI2c.md), [UI2d](UI2d.md), [QA1](../v0.2/QA1.md) (v0.3 addendum), [K20](K20.md), [C20](C20.md), [A10](A10.md); slice 1: [K21](K21.md), [K22](K22.md), [K23](K23.md), [K24](K24.md), [K25](K25.md), [K26](K26.md), [K27](K27.md), [C21](C21.md), [C22](C22.md), [C23](C23.md), [C24](C24.md), [M30](M30.md), [M31](M31.md), [A13](A13.md), [VC1](VC1.md), [M32](M32.md), [M34](M34.md), [M35](M35.md), [M36](M36.md), [S21](S21.md), [S27](S27.md); slice 4 (started): [S22](S22.md), [S23](S23.md); slice 2: [BM1](BM1.md), [M40](M40.md), [M41](M41.md), [K28](K28.md), [M42](M42.md), [S20](S20.md); slice 3: [K29a](K29a.md), [K29b](K29b.md), [A11](A11.md), [A12](A12.md), [A14](A14.md), [A15](A15.md), [A16](A16.md), [M33](M33.md); slice 4: [S24](S24.md), [S25](S25.md), [S26](S26.md), [M37](M37.md), [VC2](VC2.md), [VC3](VC3.md), [VC4](VC4.md), [C25](C25.md) (S22 and S23 contracts written by their implementers). Everything else is Draft. Merges into `v0.1`: orchestrator after review and green CI (D-26).

> **Priority (2026-12-06, Azhar: "we need a working app, not hard coded poc"):** shortest path to testing workouts and the camera on the phone first: A12 + A10b → A13 (repair 2, [D-27](../../decisions/D-27.md)) → BM1 → M40 → M41 → M42 → A14b (test run, user-facing Measure) → [K34](K34.md) + [A17](A17.md) (live rep counting, [D-29](../../decisions/D-29.md)) → A14a → A15. Then [K32](K32.md) and [M43](M43.md) (new, D-27), VC1, M32–M36, G1, and the rest. A14 is split, with A14b (test run methods) first.

PRD: PRD-003 v0.3.2 ([D-23](../../decisions/D-23.md), [D-24](../../decisions/D-24.md), [D-25](../../decisions/D-25.md)), AC-1 to AC-22
Plan: [TP-005](../../tech/TP-005.md)
Replaces the earlier PRD-002 v0.3 list (camera counting and local AI); see "Superseded" at the end.

**Owner**: **Sonnet** = a Sonnet implementer subagent with ponytail lite, for well-specified work with clear tests. **Opus** = the orchestrator or an Opus implementer, for hubs other tasks build on, safety logic, native or unverified tech, and content where a wrong record could hurt someone. Every PR is reviewed by the orchestrator, waits for CI, and is merged only by Azhar.

**Sizes**: S â‰ˆ half a day of agent work, M â‰ˆ one to two days, L â‰ˆ more than two days (split before starting).

## Tasks

### Slice 0: finish v0.2, start the hubs (PRD-003 open question 5: UI2c and UI2d first)

| ID | Task | Lane | Needs | Size | ACs | Done when | Owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UI1d | Visual direction on the kit: new palette (light and dark) in `tokens.json` mapped to the Reusables variables, Archivo and condensed fonts, type scale, radii, component variants (button, tabs, toggle, badge, input) | Mobile | â€” | M | AC-9 (look) | Gallery shows every component in both themes; contrast tests pass for every listed pair | Sonnet |
| UI1e | Own components I: tape mark, media frame (image pair, GIF, video, no-demo fallback, credit line), dose pill, source chip with draft label, connection badge | Mobile | UI1d | S | AC-9 | Gallery shows each in both themes; media frame plays bundled pairs and pauses off-screen | Sonnet |
| UI2c | Session player redesign: one exercise per screen, media frame, target, one cue, "Why and how", dose pill, rest ring, pain check as a sheet; voice set logging kept | Mobile | UI1e | M | AC-9 | Pain flow unchanged in tests; screenshots approved | Opus |
| UI2d | Remaining screens on the kit (Coach, Progress, Settings, check-in, run, swim, scan, band, channels, Learn videos; **not** intake or profile, which are replaced); dark mode back; light/dark/system setting applied live | Mobile | UI1d | M | â€” | Colour allowlist empty; `Uniwind.setTheme("light")` removed; every listed screen readable in both themes | Sonnet |
| QA1 | Maestro flows for the main journeys, screenshots in PRs (existing contract) | Mobile | UI1d | S | all UI ACs | Flows pass on the emulator | Sonnet |
| K20 | Knowledge schema v2: the record types in TP-005 4.2 with validators, cross-reference tests and review-page support; merge `catalog/knowledge` (evidence cards, red flags) into `packages/knowledge` | Knowledge | â€” | M | AC-5 | Every type has schema and cross-reference tests; one knowledge store; review page lists the new types | Opus |
| C20 | Data model v3: schema migration (TP-005 section 11), sync for new tables, `PlanProposal` and related types in zod, catalogue fact fields (`pattern`, `loadType`, `impact`) | Core | â€” | M | AC-1â€“AC-4 | Migration from v2 keeps existing data; sync round-trips every new table; types compile on phone and server | Opus |
| A10 | Spike: vision-camera v5 + own Kotlin MediaPipe PoseLandmarker plugin, landmarks and fps on screen (lite and full models) | Assessment | â€” | M | AC-13 | Measured fps and landmark stability on the Pixel 8a, recorded in the task (Azhar runs the build) | Opus |
| G0 | Device gate: slice 0 on Azhar's phone (replaces v0.2 R1) | Release | slice 0 UI tasks | S | â€” | Azhar signs off or findings become fix tasks | Opus |

### Slice 1: plans from knowledge (works without AI)

| ID | Task | Lane | Needs | Size | ACs | Done when | Owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| K21 | Dose records: lower-body muscle groups Ã— strength, hypertrophy, endurance, rehab (was K4) | Knowledge | K20 | M | AC-2, AC-5, AC-19 | Every lower-body group has a sourced, graded dose record per quality | Sonnet |
| K22 | Dose records: upper body and trunk (was K4) | Knowledge | K20 | M | as K21 | as K21 | Sonnet |
| K23 | Dose records: run, swim, cardio, plyometric contacts, isometric holds, mobility | Knowledge | K20 | M | as K21 | Every modality in the catalogue has a dose record | Sonnet |
| K24 | Planning rules and goals: session rules, load limits, progression, periodisation and priority-weight records porting every constant in TP-005 1.4 with its source; nine goal records with needs and progress measures; nutrition records | Knowledge | K20 | M | AC-1, AC-5, AC-7, AC-10 | Every constant in TP-005 1.4 has a record; nine goals exist | Sonnet |
| K25 | Rehab stages: lower limb (hip, knee, ankle, Achilles, foot, calf, hamstring, groin) general stages plus specific types with good evidence | Knowledge | K20 | L â†’ split by area | AC-6, AC-21 | Every lower-limb body area has stages with includes, excludes and progress criteria, sourced | Opus |
| K26 | Rehab stages: trunk and upper body (lower back, upper back, neck, shoulder, elbow, wrist) | Knowledge | K20 | M | AC-6, AC-21 | as K25 for these areas | Opus |
| K27 | Safety records: pain model (incl. next-morning check and flare rules), screening items (PAR-Q+ style), red-flag phrases, "worth seeing a physio" patterns | Knowledge | K20 | M | AC-5, AC-12, AC-22 | Pain monitor and red-flag check read only records; tests show each stop answer | Opus |
| C21 | Validator in core: every check in TP-005 5.2, mode-dependent verdicts, record citations; `no-magic-numbers` lint and record-mutation test for planning folders | Core | C20, K20 | M | AC-3, AC-5, AC-6, AC-21 | All checks tested; changing any record limit changes the verdict; a new constant fails CI | Opus |
| C22 | Rule composer replacing `generate.ts`: outline and week from ranked goals, findings, rehab stages, dose and session records; delete `goals.ts`, `rx`, `PLAN_CONFIG`, `STARTER`, `DELOAD*`; server `propose.ts` uses the validator | Core | C21, K21â€“K26 | L â†’ split: outline / week | AC-6, AC-7 | Scenario tests pass (TP-005 13.2); composer output always passes the validator; no template code left | Opus |
| C23 | Adaptation on progression records; next-morning check scheduling and effect; re-test cadence and flare trigger | Core | C21, K24, K27 | M | AC-10, AC-15, AC-22 | `ADAPT_CONFIG` gone; morning check asked only after loaded sessions on injured areas | Sonnet |
| C24 | Red-flag check and voice parsers in core: move `detectRedFlag` to core on screening records; parser for sides, test values, durations, dates | Core | K27 | S | AC-12, AC-16 | Phone runs the red-flag check offline; parser tests pass | Sonnet |
| M30 | Navigation: tabs Today Â· Plan Â· Coach Â· Learn Â· Profile; first launch with two doors; "Anything hurting?" (optional) and red-flag information on the free route | Mobile | UI2d, C20 | S | AC-18 | Both doors reach their screens; no step forced | Sonnet |
| M31 | Profile tab: ranked goals, injuries (area, side, stage with criteria, irritability), training days, session length, equipment and pool days, experience; Settings home | Mobile | M30, K24, K25 | M | AC-1 | Each change saves and offers a re-plan proposal | Sonnet |
| A13 | Screening and history (J1): readiness and red-flag questions, history steps saved per answer, safety stop screen and clearance record | Assessment | M30, K27, C24 | M | AC-12 | Red flag stops planning in any mode; resume at the question; clearance re-opens planning | Opus |
| VC1 | Mic sheet on every input screen: on-device recognition, transcript and extracted fields, confirm before save, red-flag check first (on-phone parser now; AI extraction added by S24) | Voice | UI1e, C24 | S | AC-16 | Nothing saved before confirm; red-flag phrase opens the safety stop | Sonnet |
| M32 | Proposal review: before/after, validator verdict, reasons and source chips, addresses list, apply by tap or voice, undo, reject, "use knowledge rules instead" | Mobile | C21, UI1e | M | AC-2â€“AC-5 | Every proposal source lands here; nothing changes before Apply; undo restores | Opus |
| M34 | Plan screen v3: 4-week outline and week, "My routines" section, offers (assessment, re-test), connection badge | Mobile | M32 | S | AC-1, AC-7 | Screenshots approved; works offline | Sonnet |
| M35 | Manual editor: add, remove, move, swap, shorten, outline editor, catalogue picker; warnings inline | Mobile | M32 | M | AC-3 | Warnings shown before confirm; only red-flag and injury conflicts block | Sonnet |
| M36 | Today v3, next-morning check card and notification, flare flow (J9), weekly review (J7) on the composer | Mobile | M34, C23 | M | AC-10, AC-22 | Morning check never shown without injuries; weekly review produces a validated proposal | Sonnet |
| S21 | OpenRouter provider, spend ledger, caps read from settings (defaults in `settings/defaults.json`, D-25), consent state, `/ai/usage`; AI off by default (mock in tests, no paid calls) | Server | C20 | M | AC-8 | Stubbed tests: structured output, 402, refusal at the cap from settings, changing the cap setting changes the refusal point, ledger totals | Sonnet |
| S27 | Own keys for own models (D-25): provider adapters (OpenRouter, OpenAI, Anthropic, Google, OpenAI-compatible incl. local Ollama), encrypted key storage on the server, test call, models per job, cost estimate with editable prices | Server | S21 | M | AC-8 | Keys stored encrypted and never returned; each adapter passes stubbed structured-output tests; caps apply to every provider | Sonnet |
| G1 | Device gate: slice 1 | Release | slice 1 | S | AC-1, 3, 5â€“7, 10â€“12, 16, 22 | Azhar signs off | Opus |

### Slice 2: free path (library and routines)

| ID | Task | Lane | Needs | Size | ACs | Done when | Owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BM1 | Body map component (front and back SVG keyed by catalogue muscle ids; states off, primary, secondary, injured ring; fill motion) â€” art per D-25 q8 | Mobile | UI1d | M | AC-19 | Every muscle group in the catalogue maps to a region; no groin detail | Sonnet |
| M40 | Library: Exercises segment in Learn, body map and muscle list, muscle sheet, search by name, equipment and goal | Mobile | BM1, M30 | S | AC-19 | Picking any muscle lists its exercises | Sonnet |
| M41 | Exercise detail (was UI4a): demo, what it does, muscles on the body map, cues, common mistakes, easier and harder, sources, "what usually works", Add to routine; cautions and safer swaps when injured | Mobile | M40, C21 | M | AC-9, AC-19, AC-21 | Every library exercise opens; cautions only with injuries | Sonnet |
| K28 | Suggestion records: balance, not trained recently, pairs well with, routine starting points | Knowledge | K20 | S | AC-20 | Sourced or labelled grade C | Sonnet |
| M42 | Routines: My routines, builder (rows, sets, reps, rest), suggestions (at most three, dismissible), run in the session player, logging | Mobile | M41, K28, C20 | M | AC-20, AC-21 | A routine runs and logs like a plan session | Sonnet |
| S20 | Media cache: server fetches each wger video once, shrinks to a short loop with ffmpeg, serves `/media/<id>`; phone LRU cache on Wi-Fi; offline fallback | Server | UI1e | S | AC-9 | Video plays from cache offline; credit shows "resized" | Sonnet |
| G2 | Device gate: slice 2 | Release | slice 2 | S | AC-9, AC-18â€“AC-21 | Azhar signs off | Opus |

### Slice 3: assessment with camera

| ID | Task | Lane | Needs | Size | ACs | Done when | Owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| K29a | Assessment records: range-of-motion and movement-quality tests with camera specs, measurement methods, reference values, finding rules | Knowledge | K20 | M | AC-13, AC-14 | Every test has steps, safety notes, methods, contraindications, order constraints, sources | Sonnet (Opus review) |
| K29b | Assessment records: strength, endurance and capacity tests; re-test rules | Knowledge | K20 | M | AC-13â€“AC-15 | as K29a | Sonnet (Opus review) |
| A11 | Pose maths in core: angles from landmark triplets per test record, framing check, confidence gate, robust reading, symmetry | Assessment | K20 | M | AC-13 | Tests on recorded landmark fixtures | Sonnet |
| A12 | Camera module from the spike: production plugin, framing overlay, inclinometer fallback (expo-sensors) | Assessment | A10, A11 | M | AC-13 | Green frame only when the gate passes; inclinometer reading on screen | Opus |
| A14 | Assessment runner (J2): overview, kit check, test card, test run with fallbacks (camera, inclinometer, tape, count, timer, self-rating), pain sheet, skip unsafe tests, pause and resume | Assessment | A12, A13, K29a, K29b, UI2c | L â†’ split: runner / test run | AC-13 | 25-minute flow resumes at the test; unsafe tests skipped with reason | Opus |
| A15 | Accuracy check on Azhar: four tests, camera vs inclinometer vs tape; update error bands in measurement records | Assessment | A14 | S | AC-13, AC-14 | Measured spread recorded; records updated | Opus (with Azhar) |
| A16 | Findings and priorities, re-test and progress ("no clear change" inside the error band); composer and AI use findings | Assessment | A14, C22 | M | AC-14, AC-15 | Proposal lists addressed findings; progress compares like methods | Sonnet |
| M33 | You (was UI3): history, activity cards, progress, assessments in Profile | Mobile | M31 | M | AC-15 | Screenshots approved | Sonnet |
| G3 | Device gate: slice 3 | Release | slice 3 | S | AC-12â€“AC-15 | Azhar signs off | Opus |

### Slice 4: AI and voice

| ID | Task | Lane | Needs | Size | ACs | Done when | Owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S22 | AI plan loop: context builder, record selection by scope keys, structured output from the zod schema, server validation, one repair turn, citation checks, cost to ledger | Server | S21, C21, C22 | M | AC-2, AC-5, AC-6 | Recorded-response tests: invalid and unsafe outputs repaired or blocked | Opus |
| S23 | Chat mode: coach tools that return proposals or confirm-before-save actions (move, swap, dose, outline, injury stage, re-test, log) | Server | S22, M32 | M | AC-4 | Every tool ends in proposal review or confirm | Opus |
| S24 | AI extraction and suggestions endpoints (fast model) wired into the mic sheet and routine builder | Server | S21, VC1, M42 | S | AC-16, AC-20 | Falls back to the on-phone parser when off | Sonnet |
| S25 | AI eval suite: golden profiles through the planner; schema, verdicts, citations, AC-6, cost (recorded in CI; live only as an approved batch) | Server | S22 | S | AC-2, AC-6 | Report generated from recorded runs | Sonnet |
| S26 | Physio report import: scan pipeline with a clinician-findings schema; items confirmed one by one; stored with who and when | Server | S21, A16 | S | AC-14 | Imported findings show their source | Sonnet |
| M37 | AI settings: switch on, consent screen with the exact data list and a sample (per provider), add your own key and model, models per job, spend and minutes this month, caps and cache size editable with defaults shown, who drafts (AI or rules) | Mobile | S27, M31 | M | AC-8 | No call before consent; spend shown; a changed cap takes effect on the server | Sonnet |
| VC2 | Cascade voice in Coach: recognition â†’ fast model â†’ Android TTS; speech stops TTS | Voice | VC1, S23 | S | AC-16, AC-17 | Talk and interrupt in Coach | Sonnet |
| VC3 | Live agent evaluation: Gemini Live (server-issued short-lived token, WebSocket, PCM audio) vs event-driven cascade; three scenarios; metrics in TP-005 8.2 | Voice | S21, VC2, A12 | M | AC-17 | Results recorded; Azhar picks a route (decision record) | Opus |
| VC4 | Live agent on the chosen route in the assessment guide and session player: tools, reconnect, minute cap, mute, safety speech | Voice | VC3, A14, UI2c | M | AC-17 | Hands-free run of a test and a rest period; interrupt and mute work | Opus |
| G4 | Device gate: slice 4 and v0.3 sign-off | Release | all | S | AC-2, 4, 8, 16, 17 + full regression | Azhar signs off v0.3 | Opus |

Totals: 57 tasks, including 5 device gates. Owners: 34 Sonnet, 23 Opus (the Opus count includes the gates; K29a and K29b are Sonnet with an Opus review of the safety fields).

## Dependencies

```mermaid
flowchart LR
  subgraph S0["Slice 0"]
    UI1d --> UI1e --> UI2c
    UI1d --> UI2d
    UI1d --> QA1
    K20
    C20
    A10
  end
  subgraph S1["Slice 1"]
    K20 --> K21 & K22 & K23 & K24 & K25 & K26 & K27
    C20 --> C21
    K20 --> C21
    C21 --> C22
    K21 & K22 & K23 & K24 & K25 & K26 --> C22
    C21 --> C23
    K27 --> C23 & C24
    UI2d --> M30 --> M31
    M30 --> A13
    K27 --> A13
    C24 --> VC1
    C21 --> M32 --> M34 --> M36
    M32 --> M35
    C23 --> M36
    S21
  end
  subgraph S2["Slice 2"]
    UI1d --> BM1 --> M40 --> M41 --> M42
    K20 --> K28 --> M42
    UI1e --> S20
  end
  subgraph S3["Slice 3"]
    K20 --> K29a & K29b & A11
    A10 --> A12
    A11 --> A12 --> A14
    A13 --> A14
    K29a & K29b --> A14
    A14 --> A15
    A14 --> A16
    C22 --> A16
    M31 --> M33
  end
  subgraph S4["Slice 4"]
    S21 --> S22
    C22 --> S22 --> S23 & S25
    M32 --> S23
    S21 --> S24 & S26 & S27
    S27 --> M37
    VC1 --> S24
    S23 --> VC2 --> VC3 --> VC4
    A12 --> VC3
    A14 --> VC4
  end
```

## Parallel lanes and shared files

| Lane | Folder | Runs in parallel with | Shared-file rule |
| --- | --- | --- | --- |
| Mobile | `apps/mobile` | Every other lane | **One mobile task at a time**: tabs, layout and the components folder are shared |
| Knowledge | `packages/knowledge/data/<type>` | Every other lane; K21â€“K29 in parallel with each other (separate files per type and region) | K20 first (schema hub) |
| Core | `packages/core` | Knowledge, Server, Assessment | C20 and C21 are hubs; C22 and C23 touch `plan/` and run one after the other |
| Server | `apps/server` | Everything | S22 and S23 both touch `coach/`: one after the other |
| Assessment | native module + `packages/core/src/pose` + assessment screens | Knowledge, Server, Core | Assessment screens count as Mobile for the one-at-a-time rule |
| Voice | mic sheet and agent | Server, Knowledge | Voice screens count as Mobile |

Start with **two implementers plus review** (AGENTS.md). Suggested first wave after approval: **UI1d** (Mobile) and **K20** (Knowledge), with **A10** prepared for Azhar's phone. Then **C20** and **UI1e**, and so on: one Mobile task always in flight, the second implementer on the hubs and records.

## Release slices

| Slice | Contents | ACs | Why this order |
| --- | --- | --- | --- |
| 0 Finish v0.2 | UI1d, UI1e, UI2c, UI2d, QA1, G0; hubs K20, C20 and the camera spike A10 in parallel (no UI files) | AC-9 look | PRD-003 Q5 (decided): finish the UI first. Hubs and the spike remove the biggest risks early without touching UI files |
| 1 Plans from knowledge | K21â€“K27, C21â€“C24, M30â€“M32, M34â€“M36, A13, VC1, S21, G1 | AC-1, 3, 5, 6, 7, 10, 11, 12, 16 (on-phone), 22 | The core promise: a physio-like plan with reasons, no templates, offline. Screening comes here because AC-12 applies to any app-generated plan |
| 2 Free path | BM1, M40â€“M42, K28, S20, G2 | AC-9, 18â€“21 | Low risk, high daily value; can overlap slice 1 since most of it is screens after M30 |
| 3 Assessment | K29a, K29b, A11, A12, A14â€“A16, M33, G3 | AC-13â€“15 | Needs the spike's answer and Azhar's phone time; findings feed the composer from slice 1 |
| 4 AI and voice | S22â€“S26, M37, VC2â€“VC4, G4 (S27 runs earlier in the server lane) | AC-2, 4, 8, 16, 17 | AI proposes on top of a validator and composer that already work; the live agent needs the evaluation and Azhar's route choice |

## Superseded (PRD-002 v0.3 list, D-20)

| Old | Now |
| --- | --- |
| AI1 camera spike | A10 (assessment, not workout counting) |
| AI2 form rules and rep state machine | A11 (assessment angles); rep counting in workouts is excluded in PRD-003 |
| AI3 dataset capture, AI4 counting in sessions, AI10 learned counter, UI7 counting screen | Cancelled for v0.3 (PRD-003 exclusion) |
| AI5 embeddings and search pack | Deferred: v0.3 retrieves records by scope keys (TP-005 5.4) |
| AI6 provider layer, PKCE | S21 (key in the server `.env`, decided; PKCE not needed) |
| AI7 on-device coach | Cancelled for v0.3 (PRD-003 exclusion) |
| AI8 coach evaluation suite | S25 |
| K4 guidelines | K21â€“K23 |
| K6b harvest scripts | Deferred (records are drafted by agents and reviewed by Azhar, as in v0.2) |
| AP3c muscle levels and badges, UI5 progress body map | Not in PRD-003: deferred (D-25 q10) |
| AP6 provider settings, UI8 settings | M37 |
| R2 device gate | G0â€“G4 |
