# OpenPhysio v0.3: user journeys

Status: Draft for Azhar's review, 2026-11-28
Designs for: PRD-003 v0.3 (approved, D-23)
Inputs: retro `docs/retro/2026-11-28-retro.md`; TP-003-ui sections 2 and 5; `docs/research/exercise-media.md` (branch `feat/exercise-media-v2`); `docs/research/v0.3-ai-voice-pose.md` (voice routes, pose accuracy); screenshots in `docs/evidence/UI2a`, `docs/evidence/UI2b`
Next step: screens. Section 7 lists every screen these journeys need; first wireframes are in `docs/design/wireframes/` and the visual direction in `docs/design/visual-direction.md`.
Revision 2 (2026-11-28, Azhar's review): adds the free path. The app no longer requires the assessment: J11 (exercise library by muscle) and J12 (build your own routine) stand on their own, and the two paths share Today, the session player and history.

This document sets out what Azhar does and what the app does, in order, before any screen is drawn or any code is written. It is written as a physio would run a course of care (examine, explain, prescribe, review, re-test) and as a product designer would make that run in a phone app for one person training alone.

There are two ways in, and neither is a gate. **Get a plan** is the physio path: screening, history, assessment, a plan that answers the findings (J1–J3). **Explore on my own** is the free path: browse exercises by muscle, learn what each does, build routines and train them (J11, J12). Someone on the free path can start the assessment at any time, and someone with a plan can still browse and keep their own routines.

## Contents

1. Design principles
2. How the journeys connect (diagram)
3. Navigation proposal
4. Shared patterns (voice capture, live voice agent and voice routes, proposal review, connection state, safety stop, draft label, honest measurements)
5. Journeys J1 to J12 (J11 and J12 are the free path)
6. Edge and failure cases across journeys
7. Screen inventory
8. Acceptance-criteria coverage
9. Product calls made in this design, and what is still open
10. Decisions from Azhar

---

## 1. Design principles

**From physio practice**

1. **Safety before everything.** Screening comes first; red flags stop self-guided work in any mode, at any time. Safety colours (TP-003: stop, watch, good) outrank every other visual.
2. **Examine before prescribing, re-test to prove it works.** The plan answers measured limits as well as goals. Every finding is either addressed by the plan or deliberately parked, and the plan says which.
3. **Irritability sets the pace.** How easily the injury flares (irritability) decides how much is tested in one sitting, how tests are ordered and how hard the first weeks are. The app asks about it early and re-checks it after flares.
4. **Test gently first.** Within the assessment: non-loaded before loaded, the uninjured side before the injured side, provoking tests last, and a stop rule on pain. These rules are knowledge records, not code.
5. **The next morning tells the truth.** For joints and tendons, how the area feels the next morning is the most useful dose signal. The journeys ask for it, briefly, the day after loaded sessions on an injured area.
6. **Explain in plain words.** Every finding and every plan choice says what it is, what it means for Azhar and where the evidence comes from (a source chip with grade). Draft records say "not yet reviewed".

**From product design**

7. **Tiles are doorways** (TP-003). Today shows a few tiles; each opens one deeper screen. Overview, then trend, then detail.
8. **Proposals, never surprises.** AI and rules propose; Azhar applies. Every change to the plan, whatever its source, goes through one proposal review screen with a before/after, the validator's verdict, reasons and sources.
9. **Speak or tap, always confirm.** Any input can be spoken. The app shows the transcript and the values it extracted; nothing is saved until Azhar confirms.
10. **The voice agent earns its words.** It speaks when it helps (setting up a test, counting a hold, answering, warning). Silence is the default. One tap mutes it.
11. **Works without the laptop.** Assessment, logging, the rule composer and Manual editing work offline. AI, the live agent, Learn refresh and backup need the laptop server; the app says plainly when it is not there and what still works.
12. **Pause anywhere.** Long flows (history, assessment) save after every answer and resume where they stopped.
13. **Chat can do anything the app can** (Azhar). Every action on a screen (edit the outline, move a session, change a goal ranking, set an injury stage, start a re-test, log a set) can also be asked for in chat or by voice. Chat ends in the same confirm-before-save or proposal review as the screen would.
14. **Bring your physio's findings.** If a physio or doctor has already assessed him, their report can be uploaded and its findings, stage and restrictions used, labelled with who and when (Azhar).
15. **No gate, no forced path** (Azhar). The assessment and the Auto plan are offers, never requirements. Every screen is reachable from the tabs; nothing is locked because a step was skipped. The only thing that stops training is a red flag the user has reported (principle 1).
16. **Safety travels with the person, not the path.** Injuries entered anywhere (the free path's "Anything hurting?", Profile, chat) shape every screen: cautions and safer swaps in the library and the routine builder, pain checks in the session. With no injuries entered, none of this shows. The user stays in charge: a caution explains and offers a swap; it does not block (product call P12).
17. **Teach the movement, not just the dose.** Every exercise in the library explains what it trains, why, how to do it and what goes wrong, in plain words with sources. Someone building their own routine should leave knowing more than when they arrived.

---

## 2. How the journeys connect

```mermaid
flowchart TD
    DOOR{"First launch<br/>two equal doors"} -->|Get a plan| J1
    DOOR -->|Explore on my own| HURT["Anything hurting?<br/>optional, one screen"]
    HURT --> J11["J11 Library<br/>by muscle, goal, kit"]
    J11 -->|Add to routine| J12["J12 Routine builder<br/>own routines + suggestions"]
    J12 -->|Start| J5
    J11 -.->|Get a plan, any time| J1
    J1["J1 First run<br/>screening + history"] -->|no red flag| J2["J2 First assessment<br/>~25 min, pausable"]
    J1 -->|red flag| STOP["Safety stop<br/>see a professional"]
    J2 --> F["Findings<br/>meaning + sources"]
    F --> J3["J3 First plan<br/>Auto / rule composer / Manual"]
    J3 --> J5["J5 Training day<br/>Today, session, log, pain check"]
    J5 -->|next morning| AM["Next-morning check"]
    AM --> J5
    J5 -->|end of week| J7["J7 Weekly review<br/>next week proposal"]
    J7 --> J5
    J7 -->|cadence reached| J8["J8 Re-test<br/>short assessment, progress"]
    J8 --> J7
    J4["J4 Profile<br/>goals, injuries, days, kit"] -->|shows what changes| PR["Proposal review<br/>before/after + validator"]
    J6["J6 Change the plan<br/>chat, voice, manual"] --> PR
    J3 --> PR
    J7 --> PR
    J8 --> PR
    PR -->|apply| J5
    J5 -->|pain spike or red flag| J9["J9 Flare or red flag"]
    AM -->|flare| J9
    J6 -->|red flag in chat| J9
    J9 -->|flare settles| J8
    J9 -->|red flag| STOP
    J10["J10 Learn<br/>channels, saved, why and how"] -.-> J5
    J5 -.->|Why and how| J10
```

The physio spine is J1 → J2 → J3 → J5 ⇄ J7, with J8 every few weeks. The free path is J11 → J12 → J5. Both paths meet at J5: the same Today, session player, pain checks and history, whether the session came from a plan or from a routine he built. J4 and J6 can start from anywhere and always end in the same proposal review. J9 can interrupt anything.

Journeys merged or split from the brief:
- **J1** keeps screening and history together: they are one sitting for a new user and history depends on screening passing.
- **Manual mode** has no journey of its own. Its first use is reached from J3; its everyday use (move, add, swap) sits in **J6** next to chat and voice, because all three edit the same plan through the same proposal review. One journey makes that sameness visible.
- **Server and AI setup** is not a separate journey. It is an optional step in J1 and lives in J4 (Profile, settings section).

---

## 3. Navigation proposal

TP-003 (v0.2) planned tabs Today, Plan, Feed, Learn, Coach with Profile behind a header avatar. PRD-003 asks for Profile in the main navigation, and Feed (friends) is v0.4.

Proposed tabs for v0.3: **Today · Plan · Coach · Learn · Profile**.

- **Log** leaves the tab bar. Logging happens from the session player and from a quick-log button on Today; past activity and progress move into Profile ("You"). Feed returns as a tab in v0.4.
- **Assessment** is not a tab. It is entered from first run, from Profile (Assessments: history, re-test) and from offers on Today.
- **Learn** opens on **Exercises** (the library, J11: body map and muscle list) with Videos (channels, saved, J10) as the second segment. The library is the free path's home, so it gets the first segment.
- **Plan** holds the plan (if he has one) and **My routines** (J12). With no plan, Plan opens on My routines with a quiet "Get a plan from an assessment" offer at the bottom.
- A **mic button** is available on every input screen (pattern 4.1). The **live agent** is started from the session player, the assessment and the Coach tab.

Decided by Azhar (section 10).

---

## 4. Shared patterns

These patterns appear in several journeys. They are described once here so that the journeys stay short and the screens stay consistent.

### 4.1 Voice capture (hold to speak, confirm before save)

| Step | User | App | Data |
| --- | --- | --- | --- |
| 1 | Holds the mic button on any input screen | Records; on-device speech recognition shows the live transcript | Audio stays on the phone and is discarded after recognition |
| 2 | Releases | Turns the transcript into fields for this screen (e.g. "14 left, 20 right" → left 14, right 20). Uses the AI through the laptop server when reachable; otherwise a simple on-phone parser for numbers, sides and units | Transcript, extracted fields, which parser was used |
| 3 | Reads the transcript and the fields side by side; edits any field by tap or says it again | Highlights fields it was unsure of (watch colour) | |
| 4 | Confirms | Saves; a short haptic | Saved values only (transcript kept with the record for the history interview, discarded elsewhere) |

Rules: nothing is saved on release; a red-flag phrase in any transcript triggers the safety stop (4.5) before anything else; off-device recognition only if Azhar turns it on in Profile.

### 4.2 Live voice agent

Used in J2 (assessment guide), J5 (workout) and J6/Coach (conversation). One agent, one mute button, one indicator showing whether it is listening, speaking or muted.

- **Speaks when it helps:** setting up the next test, correcting the phone position, counting a hold or reps, answering a question, a safety warning. Safety warnings always speak, even when the agent is otherwise quiet, unless the phone is muted.
- **Stays quiet** during sets, while Azhar reads, and when nothing has changed.
- **Interruptible:** Azhar talks over it and it stops.
- **Values it hears go through confirm-before-save** (4.1): "I did 14" becomes a pending value on screen with a confirm button. It can also be confirmed by voice ("yes, save").
- **Needs the laptop server and a voice provider.** Without them the guide works by screen, tap and beeps. The app never reads fixed scripts aloud: speech comes from the agent or not at all (Azhar).
- **Audio output:** the agent uses whatever output the phone is using (headphones when connected); one tap mutes it.
- **Spend:** the agent shows minutes used this month next to the AI spend. It stops at its cap like any other AI call.

**Two voice routes** (from `docs/research/v0.3-ai-voice-pose.md`; the technical plan decides, Azhar approves). OpenRouter has no real-time voice, so the likely split is:

| Route | Used for | How | Spend control |
| --- | --- | --- | --- |
| **Live agent** | Assessment guide (J2, J8), workouts (J5), safety speech in J9 when it happens during those | Real-time session (likely Gemini Live with Azhar's own Google key, through the laptop server); barge-in, speaks unprompted when it helps | Google keys only have billing-side budgets, so the app keeps its own minute count and cap |
| **Cascade** | Coach chat and plan edits (J6), weekly review conversation (J7), Learn questions (J10), history interview (J1, decided by Azhar) | On-phone speech recognition → OpenRouter text model → spoken reply | OpenRouter per-key limit is the cap |

Both routes behave the same for the user: talk naturally, interrupt, see the transcript, confirm values before save. The differences the journeys must respect:
- Only the live agent speaks *unprompted* (setting up the next test, counting, "rest is over"). The cascade only answers.
- A live session may be cut at a provider time limit (about 15 minutes for Gemini Live without session management). During a 25-minute assessment the app must reconnect between tests without Azhar noticing, or the guide continues by screen until it is back.
- **Fallback when a key fails, the cap is reached or the server is unreachable:** voice becomes on-phone speech in, text out. The plan falls back to the rule composer. The app says which happened, once, in the connection explainer (4.4).

Journeys whose behaviour depends on the route choice: **J1** (Talk mode uses the cascade, decided), **J2/J8** (the guide needs the live agent to speak unprompted), **J5** (rest-end prompts and counting need the live agent).

### 4.3 Proposal review (one screen for every plan change)

Every plan change from any source (Auto, rule composer, chat, voice, Manual, weekly review, re-plan, re-test, flare) arrives here.

| Part | Content |
| --- | --- |
| Header | Source (Auto with model name / Knowledge rules / Your edit / Coach chat), scope (today, this week, next week, the 4-week outline) |
| Validator verdict | Passed (good), Repaired with N changes (watch, each change listed with its reason and the record that required it), or Blocked (stop, with reason and the way forward) |
| Before / after | Days with session cards; changed items marked added, removed, moved, changed dose. Unchanged items collapsed |
| Reasons | Per session and per exercise: why it is there, which finding or goal it serves, source chips (grade, "not yet reviewed" label for drafts) |
| Addresses | Findings and goals this proposal works on, and any it parks and why |
| Actions | Apply · Edit (opens Manual on the proposal) · Ask the coach (opens Chat with the proposal in context) · Reject (and, for Auto, "use knowledge rules instead") |

Nothing changes in the plan until Apply. Blocked proposals have no Apply button.

### 4.4 Connection state

A small badge in the header of Plan and Coach, and on any screen whose action needs the server: **On phone** (offline, everything local), **Laptop** (server reachable, AI off), **Laptop + AI** (AI on, model name). Tapping it explains what works now and what does not. An offline banner (TP-003 OfflineBanner) appears only when the user tries something that needs the server.

### 4.5 Safety stop

Full screen in the stop colour. Says what was noticed, in plain words, and what to do (see a doctor or physio; for chest pain, fainting or sudden severe symptoms, call emergency services). It names the knowledge record that triggered it. Self-guided planning pauses; logging of what was already done is kept. Planning resumes only after Azhar records that a professional has cleared him (date and optional note), and the injury list is updated if needed. The live agent speaks the warning once.

### 4.6 Draft knowledge label

Any reason, finding or reference value that comes from a record not yet reviewed shows a "not yet reviewed" chip. Tapping it shows the record, source and grade, and (for Azhar as reviewer) a link to the review page.

### 4.7 Honest measurements (camera, inclinometer, tape)

Research (`docs/research/v0.3-ai-voice-pose.md`, section 5) shows phone pose tracking (MediaPipe BlazePose) differs from a goniometer by about ±15°, is weakest at the ankle, and loses some frames. It is good for movement quality, rep counting and change over time; it is not a clinical range-of-motion measure. Azhar decided (2026-11-28, section 10) that the camera measures every test, shown honestly as approximate; this pattern sets out how.

- **Framing check before every camera test:** the test record says side-on or front-on; the app checks that the needed joints are in view, lit and the body is turned correctly, and shows a green frame only then.
- **Confidence gate:** a reading is kept only when tracking confidence stays above the record's threshold for long enough. Below it: "I couldn't read that clearly" and the fallback ladder (reposition → inclinometer → tape or count → self-rating).
- **Approximate display:** camera angles show as "about 95°, roughly ±15°", never as a bare precise number. The error band comes from the measurement-method record, not code.
- **The method sits with the result.** Every result stores how it was measured, and findings and progress say it ("camera, approximate").
- **Camera for every test, fallbacks only when needed:** the camera is the default measure for every range-of-motion and movement test, the ankle included. The inclinometer, tape, count and self-rating are offered only when the camera can't see the joints or confidence stays too low; none is the default for any test.
- **Change over time:** progress views treat a change smaller than the method's error as "no clear change", so noise is not shown as progress or as getting worse.

---

## 5. Journeys

Each journey has: who and when, goal, steps, voice and live agent, decision points, edge and failure cases, ACs covered, open questions. Times are design targets, not requirements.

### J1. First run: install, screening, history

**Who and when:** Azhar (later a friend) opens the app for the first time and chooses "Get a plan". Also entered later from the free path (Plan or Profile: "Get a plan from an assessment"), when a professional clears him after a safety stop, and when a new user joins in v0.4. Answers already given on the free path (injuries, kit) are pre-filled, not asked again.

**Goal:** know that self-guided training is safe for him, and know enough about him (goals, injury story, life, time, kit) to assess and plan well. About 8 to 10 minutes.

**Steps**

| # | User does | App does and says | Screen | Data captured or shown |
| --- | --- | --- | --- | --- |
| 0 | Opens the app for the first time | Two equal doors. **Get a plan**: "A few safety questions, your story, a movement check, then a plan built around you. About 40 minutes; stop and come back any time." **Explore on my own**: "Browse exercises by muscle, learn what each one does and build your own routines." Neither is pre-selected or styled as the default. Choosing Explore goes to J11 step 0 | First launch | Door chosen |
| 1 | Chooses "Get a plan" | Shows the steps as a progress strip: safety, story, movement check, plan | Welcome | — |
| 2 | Reads the privacy note | "Your health data stays on this phone and your laptop. Camera video never leaves the phone. AI is off until you switch it on." | Privacy | — |
| 3 | Answers readiness questions (yes/no) | PAR-Q+ style questions from knowledge records; one per screen, large yes/no | Screening | Answers, record versions |
| 4 | Answers red-flag questions | Questions about symptoms that need a professional first (from knowledge: e.g. unexplained weight loss, night pain that does not ease with position, numbness in the saddle area, bladder or bowel changes, chest pain on effort, a hot swollen calf) | Screening | Answers |
| 5a | (No flags) | "Thanks. Nothing here stops you training on your own." Moves on | Screening result | Screening passed, date |
| 5b | (A readiness "yes") | Explains which answer needs a check and why; offers "I have been cleared by a doctor or physio" (date) or "I'll check first" (saves progress, plan stays locked) | Screening result | Clearance record |
| 5c | (Red flag) | Safety stop (4.5) | Safety stop | Flag, record |
| 6 | Chooses "Talk" or "Type" for history | Talk: the interview runs as a conversation (cascade: phone speech recognition, an OpenRouter model asks follow-ups and fills the form; hold-to-speak per question with the on-phone parser when the cascade is unavailable). Type: a form, one topic per screen | History intro | Mode chosen |
| 7 | Picks goals and orders them | Nine goals as cards; drag to rank; "What does success look like?" per top goal (voice or text) | Goals | Ranked goals, success notes |
| 8 | Tells the injury story ("I hurt my left knee skiing in March, it aches after running") | Extracts area, side, when, how it happened, what makes it worse or better, morning stiffness, night pain; shows them as fields to confirm (4.1). Body map to point at the area | Injuries | Injury records |
| 9 | Rates current pain and irritability | Pain now (0–10) and three short irritability questions (how much activity brings it on, how bad, how long until it settles) | Injuries | Pain, irritability (low/moderate/high, rule from knowledge) |
| 10 | Picks the stage | Offers stages from the return-to-activity record for this area and type, with plain descriptions and each stage's criteria; suggests one from his answers (or takes it from his physio's report, step 10b). He sets it (Azhar: the user decides) | Injuries | Stage, who chose it, why |
| 10b | Uploads a physio or doctor report if he has one (photo or PDF) | "Has a physio or doctor assessed this? Add their report and I'll use it." Reads it on the laptop server (scan extraction) and lists what it found: diagnosis, stage or restrictions, measurements, advice. He confirms each item (4.1). Skipped if he has none | Physio report import | Report file (phone only), confirmed findings with source "your physio, date" |
| 11 | Training history | Experience level, what he trains now, sports, recent breaks | Training history | — |
| 12 | Daily life | Sitting hours, work type, sleep, stress (short scales) | Daily life | — |
| 13 | Time and kit | Training days, usual session length, equipment, pool days | Time and kit | — |
| 14 | Optional: connect the laptop and switch on AI | Shows server address field (or scan a QR from the laptop's status page), tests the connection. AI: model choice, consent screen with an example of exactly what is sent, monthly cap. "Skip, I'll do it later" is equal weight | Connect (optional) | Server URL, AI on/off, model, cap, consent date |
| 15 | Reviews a summary | One screen: goals, injuries with stage and irritability, days, kit. Edit any line | History summary | — |
| 16 | Taps "Start assessment" or "Later" | Later: Today shows an "Assessment: about 25 min" tile; no plan yet | → J2 | — |

**Voice and live agent:** the history interview is the best place for talk: people tell injury stories better than they fill forms. In Talk mode the agent asks follow-ups a physio would ask ("Does it wake you at night?", "What happens the morning after a run?") and is silent while Azhar thinks. Every extracted field is confirmed on screen. Screening questions can be tapped or spoken (Azhar); a spoken answer appears as a pending yes or no that he confirms, and an unclear answer is asked again. A red-flag phrase stops the flow (4.5) as soon as it is confirmed.

**Decision points:** red flag → stop; readiness flag → clearance or wait; Talk or Type; which stage; connect AI now or later; assess now or later.

**Edge and failure cases**
- *Offline / laptop unreachable:* screening, the typed history and hold-to-speak with the on-phone parser all work. Talk mode with the live agent is unavailable; the app offers hold-to-speak per question.
- *AI key missing or cap reached:* step 14 says so; history extraction uses the on-phone parser; everything else is unchanged.
- *Red flag:* step 5c; also any red-flag phrase in the spoken story (step 8) triggers the stop before saving.
- *Knowledge missing for an injury:* "We don't have stages for this injury yet. We'll plan conservatively from general guidelines and flag it for review." Stage picker shows general stages (labelled).
- *Interrupted:* saved after every answer; reopening resumes at the same question.
- *Report import without the laptop or AI:* the file is kept on the phone and read when the server is back; meanwhile he can type the key values by hand.
- *Several injuries:* each gets steps 8–10b; the app asks which bothers him most (that one leads the plan).

**ACs:** AC-12, AC-16, AC-8 (consent, model, cap), AC-17 (Talk mode).

**Decided (section 10):** screening by tap or voice; the user sets the stage; the history transcript is kept with the injury record; physio reports can be imported.

---

### J2. The full first assessment

**Who and when:** Azhar, after J1, at home with some floor space, a wall, a step and about 25 minutes. Can be split over several sittings.

**Goal:** measure his range, movement quality, strength and endurance (and capacity when goals and stage allow), safely, and turn the results into findings he understands.

**Structure.** The app builds the test list from knowledge: tests relevant to his goals and injured areas, minus tests his injury stage or irritability excludes. Blocks, each a natural pause point:

| Block | Example tests (from PRD-003; final list from knowledge) | Typical measure |
| --- | --- | --- |
| 0 Set-up | Space, clothing, phone stand, camera check | — |
| 1 Range of motion | Knee-to-wall, hip flexion and rotation, straight-leg raise, Thomas test, thoracic rotation, shoulder flexion and rotation | Camera angle (approximate, 4.7); fallbacks: inclinometer, tape (cm), self-rating |
| 2 Movement quality | Squat, single-leg squat or step-down, split squat, hip hinge, push-up, single-leg balance | Camera fault flags (the camera's strength); self-rating against pictures; hold time |
| 3 Strength and endurance | Single-leg calf raises to fatigue, single-leg bridge, side plank, trunk holds, push-ups, wall sit | Rep count, hold time, left/right |
| 4 Capacity (only if goals and stage allow) | Hop tests, walk or run test | Distance, time |
| 5 Findings | — | — |

Order inside blocks follows the testing rules (non-loaded first, uninjured side first, provoking tests last), read from knowledge.

**Steps**

| # | User does | App does and says | Screen | Data captured or shown |
| --- | --- | --- | --- | --- |
| 1 | Starts the assessment | Shows the plan: blocks, test count, time per block, tests skipped and why ("Hop tests skipped: your knee is at stage 2; they come in at stage 4") | Assessment overview | Test list, skips with reasons |
| 1b | Checks his kit | The app assumes nothing beyond the phone, some floor space and a wall. It lists what the chosen tests could use, from the test records (typically: a wall, a step or stair, a chair, something to prop the phone such as books or a bottle, a tape measure, a band or weights for some strength tests). He ticks what he has; tests whose kit is missing switch to a version that needs none or are skipped with the reason | Kit check | Kit available for testing |
| 1c | (If a physio report was imported) | Shows the physio's measurements next to the matching tests: "Your physio measured this on 3 Oct." The app still runs its own version, because re-tests must compare like with like; where both exist, findings show both and the physio's value is the clinical reference | Assessment overview | Link between imported and app results |
| 2 | Sets up | Picture of phone placement (on the floor against a bottle, 2–3 m away, side-on or front-on per test); camera preview with a skeleton overlay; framing check (joints in view, light, body turned the right way) turns the frame green; "Step back until I can see your feet" | Camera set-up | — |
| 3 | Opens the first test | Test card: looping demo (or "illustration coming" for gaps), 2–3 line instruction, how it is measured, safety note ("Stop if pain goes above your stop level"). Which side first | Test card | — |
| 4 | Does the test | Camera: tracks the joints, shows the angle live, keeps a reading only when confidence passes the gate (4.7); for movement tests it flags faults (knee inward, depth, trunk lean, left/right difference). Fallbacks when the camera can't read it: "Hold the phone flat on your shin" (inclinometer, beeps when stable) or "Measure toe to wall" (tape, number pad or mic). Count tests: number pad and mic. Self-rating: pass / limited / painful with pictures | Test run | Raw value, method, confidence |
| 5 | Sees the result | "Right hip flexion: about 95°, roughly ±15° (camera)." or, after a fallback, "Left knee-to-wall: 7 cm (tape)." Keep / redo / measure another way | Test result | Value and method confirmed |
| 6 | Reports pain during the test | 0–10 slider (only if the test is on or near an injured area, or he taps "it hurt") | Pain check (sheet) | Pain, where |
| 7 | Next side, next test | Progress bar per block; "Pause" always visible | Test run | — |
| 8 | Pauses (any time) | Saves; "3 of 4 blocks left, about 15 min. We'll remind you on Today." | Pause | Partial results |
| 9 | Resumes later | Picks up at the next test; re-checks pain now and irritability if more than a day has passed | Resume | — |
| 10 | Finishes | Builds findings (J2b) | → Findings | — |

**J2b. Findings**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Opens findings | Body map with findings marked (watch / stop colours for limited and painful; injured areas outlined). A short summary first: "3 things to work on, 2 to keep an eye on, the rest normal" | Findings overview | — |
| 2 | Opens a finding | "Left ankle dorsiflexion 7 cm vs right 11 cm. Reference: about X cm (source). Limited." What it means for him ("A stiff ankle can push the knee inward on squats and stairs") and source chips | Finding detail | Value, reference, side difference, meaning, sources |
| 3 | Sees what the plan will do with it | "This becomes a plan priority next to your goals." List of priorities: findings and goals together, ordered by the app with reasons | Priorities | Priority list |
| 4 | Re-ranks if he wants | Drags findings and goals in one list. Rehab work the injury stage requires stays in the plan whatever its rank (validator, AC-6); when he drags it down the app says so in one line rather than blocking him | Priorities | User ranking |
| 5 | Taps "Build my plan" | → J3 | | |

**Voice and live agent:** the assessment is where the live agent helps most: Azhar is on the floor, away from the screen. It sets up each test ("Turn side-on, phone on your left"), corrects framing ("I can't see your right ankle, step half a metre back"), counts holds and reps aloud, and reads out the result for confirmation ("Seven centimetres on the left. Keep it?" "Yes"). It warns if he reports pain above the stop level. Without the agent, the screen shows the same guidance and beeps mark start and stop.

**Decision points:** run all blocks now or pause; for each test, keep or redo; camera, inclinometer, tape or self-rating; whether to continue a block after pain; re-rank priorities.

**Edge and failure cases**
- *Camera can't see the joints:* framing check fails or confidence stays below the gate → guidance to reposition (twice) → offer the inclinometer → offer tape, count or self-rating. The method is stored so re-tests can repeat it. Poor light: "Turn on a light or face the window." Ankle tests also start with the camera; its ankle readings are the least reliable, so they reach the fallbacks more often.
- *Live session cut by the provider's time limit mid-assessment:* the app reconnects between tests; meanwhile the guide continues on screen.
- *Injury makes a test unsafe:* skipped automatically before the block starts, with a reason and the stage at which it unlocks. If he reports pain above the stop level during a test: stop that test, mark "painful", skip remaining loaded tests on that area this sitting, keep going elsewhere.
- *Red flag reported or spoken:* safety stop (4.5).
- *Offline / laptop unreachable:* everything works (pose tracking, tests and findings run on the phone). Only the live agent is unavailable.
- *AI missing or capped:* no effect on the assessment; findings come from knowledge records, not AI.
- *No reference value in knowledge:* the finding shows left vs right only and "no reference yet" (draft gap flagged for review).
- *No demo media for a test* (Thomas test, step-down, single-leg balance, hop tests per the media research): show the written steps and a simple illustration placeholder; the live agent describes the position.
- *Interrupted by a call or app switch:* the current test is discarded, not saved half-done; resume at that test.
- *Video:* never stored. A "save clips to my phone" setting exists for his own comparison later and is off by default (Azhar; AC-13).

**ACs:** AC-13, AC-14 (findings part), AC-17, AC-16 (spoken results), AC-11 (offline).

**Decided (section 10):** full re-ranking with the stage's rehab work protected; kit check assuming nothing; clip saving off by default; physio findings shown beside the app's own results.

---

### J3. First plan (Auto, rule composer, Manual, Chat)

**Who and when:** Azhar, straight after findings (or later from a "Build my plan" tile on Today).

**Goal:** a 4-week outline and a detailed week 1 that he trusts: every session says why it is there, what it addresses and where the evidence is.

**Steps**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Taps "Build my plan" | Shows how the plan will be made: "Auto (AI with your key, checked by safety rules)" or "Knowledge rules (on this phone, no AI)" or "Build it myself". Recommends Auto if AI is on, else rules | Plan mode | Mode chosen |
| 2a | Auto: confirms | First time only: consent screen showing the exact data to be sent (profile without name, injuries, findings, priorities, recent logs summary; never video, never Strava data) and the estimated cost of this call. Then "Asking <model>…" with a skeleton | Consent / working | Consent record, call cost |
| 2b | Rules: confirms | Builds on the phone in seconds | Working | — |
| 2c | Manual: confirms | Empty week with his training days; "Add session" opens the catalogue filtered by kit and injuries; the validator warns inline. (Same tools as J6 Manual) | Manual editor | — |
| 3 | Reads the outline | 4-week outline: one line per week with phase and focus ("Weeks 1–2: knee stage 2 strength, ankle mobility, keep swimming"; "Week 4: lighter week, re-test"); reasons and sources per phase | Proposal review: outline | Outline |
| 4 | Reads week 1 | Proposal review (4.3): validator verdict, days with sessions, per-session reason ("Knee strength: stage 2 calls for loaded knee work 2–3 days a week [source]"), "Addresses: left ankle stiffness, knee stage 2, goal 1 run longer" | Proposal review: week | Week 1 sessions |
| 5 | Opens a session or exercise | Reason, the finding or goal it serves, dose and where the dose comes from, source chips | Reason sheet | — |
| 6 | Decides | Apply → plan saved, Today shows the first session. Edit → Manual on the proposal. Ask the coach → Chat with the proposal. Reject → try again or use rules | Proposal review | Applied plan, version, mode |
| 6b | Edits the outline | The 4-week outline is editable on the Plan tab (rename a phase, change its focus, swap week order, make week 4 lighter) and through chat; edits go through the validator and proposal review like any other change (Azhar) | Plan: outline | Outline edits |
| 7 | Sees where modes live | After apply, a one-time tip: "Change your plan any time: ask the coach, say it, or edit it on the Plan tab." | Plan | — |

**How Manual and Chat are reached:** Manual: Plan tab → day → Edit, or "Edit" on any proposal. Chat: Coach tab, the mic on Plan, or "Ask the coach" on any proposal. All three are described in J6. There is no Auto / Manual / Chat switch to set: the three modes are simply three ways to change the same plan, and he uses whichever suits the moment (tap to edit, ask the coach, or let the AI propose). The only setting is who drafts new proposals (first plan, weekly review, changes after Profile edits): the AI, or the knowledge rules on the phone.

**Voice and live agent:** he can ask about the proposal in Chat ("Why two knee sessions?"); answers cite the same records. The live agent does not narrate proposals unprompted.

**Decision points:** which mode; apply, edit, ask, reject; whether to accept repairs.

**Edge and failure cases**
- *AI key missing, invalid or cap reached:* Auto is shown disabled with the reason and a "Use knowledge rules" button (one tap). If the call fails midway: same fallback with a notice.
- *AI returns an invalid or unsafe plan:* validator repairs (listed) or blocks (no Apply; offer rules or retry).
- *Laptop unreachable / offline:* Auto unavailable, rules and Manual work.
- *Knowledge missing for a goal or injury:* the proposal says which part is "conservative general guidance" and flags the gap.
- *Not everything fits* (too few days for the priorities): the proposal says what was left out and why, in one short "Parked" list (replacing the long "Not everything fit" list in the UI2b screenshot), with a suggestion ("Add a day or shorten sessions to fit run training").
- *Red flag present:* no plan can be built (planning locked), J1 step 5c.

**ACs:** AC-2, AC-3, AC-4 (entry), AC-5, AC-6, AC-7, AC-8, AC-14 (proposal lists findings), AC-11.

**Decided (section 10):** no mode switch; the outline is editable in the app and in chat.

---

### J4. Profile: goals, injuries, days, session length, equipment

**Who and when:** Azhar, any time: a new goal, the knee feels better, a new gym, a busy month.

**Goal:** change what the plan is built from, and see the plan follow.

**Steps**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Opens Profile | Sections: Goals (ranked), Injuries (area, side, stage, irritability), Schedule (days, session length, pool days), Equipment, Experience; then You (progress, history, assessments), Settings (AI, model, spend and cap, server, voice, theme) | Profile | — |
| 2 | Drags goals to re-rank, or adds one | Nine goals as cards; adding shows what the goal needs (from its knowledge record) and how progress is measured | Goals | Ranking |
| 3 | Edits an injury: stage up, new injury, resolved | Stage picker shows each stage's criteria from knowledge and whether his latest re-test meets them ("Single-leg squat without pain: met on 2 Jan"). New injury: J1 steps 8–10 | Injury | Stage, date, who changed it |
| 4 | Changes days, session length, kit | Simple pickers | Schedule / Equipment | — |
| 5 | Leaves the section | Shows straight away what the change does to his plan: a proposal review (4.3) with the before/after for the affected days, starting from today ("Your knee is now stage 3: running drills start Thursday"). If the change does not affect the plan (e.g. a new goal ranked last that nothing fits yet), it says so in one line | Proposal review | — |
| 6 | Applies or dismisses | Apply → plan updated. Dismiss → profile change kept, plan unchanged; the next weekly review uses the new profile | Proposal review | Applied changes |

**Voice:** any field by mic ("I've got a kettlebell now", "make sessions 45 minutes"). Confirm before save.

**Decision points:** apply the resulting change now or leave it to the weekly review; whether a stage change needs a re-test first.

**Edge and failure cases**
- *Offline / AI off or capped:* the proposal comes from the knowledge rules, said in its header.
- *Moving a stage up without meeting criteria:* allowed (his choice) but the sheet says which criteria are not met and offers a short re-test (J8) first. Moving down is always allowed and never questioned.
- *New injury with red-flag answers:* safety stop.
- *Removing all training days:* the plan pauses; Today says so.
- *Several edits in a row:* one proposal when he leaves Profile, not one per field.

**ACs:** AC-1, AC-8 (settings), AC-16.

**Decided (section 10):** the user sets the stage; profile changes show their effect as a proposal right away.

---

### J5. A training day

**Who and when:** Azhar on a training day: morning at home, or at the gym or pool.

**Goal:** know what to do, do it well, log it with minimal effort, keep pain in check, feel progress.

**Steps**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Opens Today | Tiles: today's session (type, title, duration, Start), next-morning check if due (see step 13), week strip, streak and points. Any pending offers (re-test due, weekly review) appear as one small tile. On the free path (no plan), the session tile is the routine he scheduled for today or, if none, his last-used routine with "Start" and "Pick another"; the week strip shows what he did, not what was planned | Today | — |
| 2 | Taps Start | Short pre-session check: pain now in the injured area (0–10), "anything new since last time?" (optional). If pain is above the stage's start level from knowledge → offers an easier session or rest (J9) | Pre-session check | Pain before |
| 3 | Goes through the warm-up | Exercise cards, one per screen (session player from UI2c): looping demo, target ("2 × 12"), one cue, Why and how. Demos come from `packages/catalog/src/media.json` (75 of 105 movements: GIFs, image pairs shown as a two-frame loop, video URLs). A "close" match shows its one-line difference under the demo ("demo sits back to a chair"); run, swim, bike, elliptical, rower and pool sessions show a modality icon instead | Session player | — |
| 4 | Does a set and logs it | Tap: big reps and load number, adjust with +/−, tick. Voice: "12 at 20 kilos, easy" → set fields + effort, confirm | Session player | Reps, load, effort |
| 5 | Rests | Rest timer ring; next set preview | Session player | Rest |
| 6 | Asks about the exercise | Why and how sheet: muscles on the body map, the cue, common faults, the reason in his plan, sources, a linked video segment if one exists (J10) | Why and how | — |
| 7 | Can't do an exercise (kit busy, feels wrong) | "Swap" offers alternatives with the same purpose from knowledge, filtered by kit and injury; the validator checks; swap applies to today only | Swap sheet | Swap, reason |
| 8 | Finishes an exercise on the injured area | Pain check sheet (0–10, "same / better / worse than before"). Within the stage's limit → continue. Above → J9 | Pain check | Pain during |
| 9 | Short on time | "Shorten" → the app proposes what to drop (keeps rehab and priority work first) → proposal review in a sheet | Proposal sheet | — |
| 10 | Finishes | Summary: what was done vs planned, pain trend, effort. One celebration at most (TP-003). Points earned, with "why these points" | Session summary | Session log |
| 11 | Runs or swims | Run tracking (GPS) or swim log from v0.1; same pain checks at start and end | Run / swim | — |
| 12 | (Optional) Shares to Strava | Out to Strava only; nothing from Strava feeds AI | Summary | — |
| 13 | Next morning | Today shows a one-line check: "How's your knee this morning compared with yesterday?" Better / same / worse, and stiffness minutes. "Worse" beyond the knowledge threshold → J9 flare path. Why: physios judge whether the load on a joint or tendon was right by how it responds over the next 24 hours (pain-monitoring model); without this the weekly review only sees pain during exercise. When it appears comes from that knowledge record. Added in this design, not in PRD-003 | Next-morning check | Next-day response |

**Voice and live agent:** in the session the agent is quiet by default. It speaks when he asks ("what's the cue?", "how long rest?"), when the rest ends ("Last set of split squats, left side first"), when a hold needs counting, and for safety ("You said 6 out of 10: let's stop this one"). Logging by voice works with or without the agent (4.1).

**Decision points:** start, easier session or rest; swap; shorten; stop on pain; share.

**Edge and failure cases**
- *Offline / laptop unreachable:* the whole session works on the phone (plan, demos that are bundled, logging, pain checks, points); logs sync later. Demos that are server-cached videos fall back to the image pair or text.
- *No demo for an exercise* (30 of 105 movements in `media.json`, mostly rehab drills and jumps): the card shows the target, cue and Why and how without the demo area (no empty box); a "demo missing" note only in the review build. YouTube candidates in `media.json` `watch` stay hidden until Azhar vets them.
- *Attribution:* licensed demos (CC BY-SA, public domain) carry a small credit on the card and a full credits list in Profile → Settings → About, from `media.json` `credits`.
- *AI off or capped:* no live agent; voice logging uses the on-phone parser; "Shorten" uses knowledge rules.
- *Pain spike or red flag:* J9.
- *Logged more than planned:* saved; no points for the extra (existing guard).
- *Missed session:* Today the next day: "Yesterday's knee session was missed. Move it to today, skip it, or let the weekly review decide." Choice goes through the validator (rest-day rules).
- *Two sessions on one day:* only if the plan has them and the validator allows; otherwise Today shows one.

**ACs:** AC-9, AC-16, AC-17, AC-11, AC-5 (swap and shorten), AC-10 (data for review).

**Open questions:** none.

---

### J6. Changing the plan (and anything else) by chat, voice or hand

**Who and when:** any time something changes: "I only have 30 minutes", "more knee work", "move Tuesday to Thursday", "I'm travelling next week with just a band".

**Goal:** the plan changes the way he wants, safely, and he sees exactly what changed before it does.

**Steps (chat or voice)**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Asks in Coach, or holds the mic on Plan or Today | Transcript shown; the coach repeats the request as it understood it ("Today's session in 30 minutes instead of 50") | Coach / mic sheet | Request |
| 2 | (If unclear) answers a follow-up | One question at most ("Keep the knee work and drop the upper body?") | Coach | — |
| 3 | Sees the proposal | Proposal review (4.3) inside the chat: before/after for the affected days, validator verdict, reasons | Proposal review | Proposal |
| 4 | Applies, edits or asks again | Apply → saved; the coach confirms in one line. Edit → Manual. "No, keep the ankle work" → new proposal | Proposal review | Applied change |

**Steps (Manual)**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Plan → day → Edit | Sessions become editable: drag to move days, swipe to remove, "Add exercise" opens the catalogue (search, filters: body area, kit, purpose; injury-excluded items shown greyed with the reason) | Manual editor | — |
| 2 | Makes changes | The validator runs as he edits: warnings inline (watch), blocks only for red-flag or injury-stage conflicts (stop) | Manual editor | — |
| 3 | Taps Done | Proposal review with "Your edit" as source; warnings listed; Apply | Proposal review | Applied change |

**Voice and live agent:** chat can be a live conversation (agent) or typed or held-to-speak. Spoken edits always end in the same visible proposal. Once the before/after is on screen he can apply it by voice ("apply it") or by tap; any applied change can be undone until the first changed session starts. Blocked proposals can't be applied either way.

**Beyond the plan:** chat can do anything a screen can (principle 13): "my knee is at stage 3 now" (Profile, confirm), "rank swimming above running" (Profile, proposal), "start a re-test" (J8), "log 3 sets of 12 calf raises" (log, confirm), "make week 4 lighter" (outline, proposal).

**Decision points:** scope (today only, this week, from now on: the coach asks when it is not obvious); apply, edit, reject.

**Edge and failure cases**
- *AI off, offline or capped:* chat is unavailable; the mic on Plan still works for simple, recognisable edits ("move Tuesday to Thursday", "drop today's run") using an on-phone parser, else it says "I can't do that without the coach; edit it by hand" and opens Manual.
- *Request would break a safety limit* ("double my running this week"): proposal is repaired (with the limit and its source) or blocked with an explanation and a safe alternative.
- *Red flag in chat* ("my calf is hot and swollen"): safety stop.
- *Request outside scope* (diet plans, medication): the coach says what it can and can't help with.
- *Conflicting edits* (a pending weekly-review proposal exists): the app says so and merges or asks which to keep.

**ACs:** AC-3, AC-4, AC-5, AC-6, AC-7, AC-16, AC-17.

**Decided (section 10):** voice or tap to apply once the proposal is shown; undo until the first changed session starts; chat parity with the app.

---

### J7. Weekly review

**Who and when:** after his last training day of the week (or a day he chooses), prompted on Today and by a local notification.

**Goal:** look back honestly (done, pain, next-morning responses, effort), then approve next week, which uses what happened.

**Steps**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Opens the review | Week at a glance: sessions done vs planned, pain trend on the injured area (during and next morning), effort trend, points and streak | Weekly review: look back | — |
| 2 | Answers two questions | "How did the week feel overall?" (scale) and "Anything to tell the coach?" (voice or text, optional) | Weekly review | Check-in |
| 3 | Sees what the app concludes | Plain lines with sources: "Knee pain stayed at 2/10 and settled by morning: ready to progress knee load." "Calf raises: 3 sessions missed: keep the dose." | Weekly review: conclusions | — |
| 4 | Sees next week | Proposal review for next week (Auto or rules, per Profile setting), with "What changed and why" first, then the week | Proposal review | Proposal |
| 5 | Applies, edits or asks | As 4.3 | | Applied week |
| 6 | (Week 4 or cadence) | "Your re-test is due. 10 minutes. Do it before next week's plan?" → J8 | Re-test offer | — |

**Voice and live agent:** the review can be done as a short spoken conversation ("How was the week?"). The agent summarises in two or three sentences and is silent while he reads the proposal.

**Decision points:** approve, edit, ask; do the re-test first or later; start the next 4-week block (at week 4).

**Edge and failure cases**
- *Review skipped:* he is never left without a plan. Next week is still drafted (AI or rules, per the setting) from the logs and pain reports, and Today shows it with a "Review next week" tile. He can train on it; the sessions say "not yet reviewed" until he looks at the review.
- *Very few logs:* the app says the proposal leans on the plan, not on data, and keeps the dose.
- *Flare during the week:* the review shows it first; next week starts from the flare plan (J9).
- *AI off, offline or capped:* rules compose next week, said in the header.

**ACs:** AC-10, AC-2, AC-5, AC-7, AC-15 (offer).

**Open questions:** none.

---

### J8. Re-test after 4–6 weeks or after a flare

**Who and when:** when the cadence from knowledge is reached (offered at weekly review and on Today), after a flare has settled, or when he wants to move up an injury stage.

**Goal:** see whether the plan is working, with numbers he can compare, and let the plan adapt.

**Steps**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Accepts the offer | Short list: tests that produced findings, tests that decide the next injury stage, and any newly allowed tests (e.g. hop tests now that stage permits). About 10 minutes | Re-test overview | Test list |
| 2 | Does the tests | Same flow as J2, with the same method and camera set-up as last time ("Last time: phone on the left, 2 m, side-on") so results compare | Test run | Results |
| 3 | Sees progress | Per test: first, previous, now, with the reference band and the method. Changes smaller than the method's error show as "no clear change" (4.7). Body map shows improved (good), same, worse (watch) | Progress | — |
| 4 | Sees what changes | "Ankle now 10 cm: no longer a priority." "Single-leg squat without pain: knee stage 3 criteria met. Move to stage 3?" | Re-test conclusions | — |
| 5 | Decides on stage change | Yes / not yet. Yes updates the injury (J4 step 3) | Stage sheet | Stage change |
| 6 | Sees the proposal | Proposal review for the rest of the block or the next block | Proposal review | Applied plan |

**Flare re-test variant:** fewer tests, only on the affected area, after pain has settled to the level the stage record sets; it re-checks irritability first; if irritability is still high, it advises waiting and re-offers later.

**Voice and live agent:** as J2.

**Decision points:** do it now or later; accept stage change; apply the proposal.

**Edge and failure cases:** as J2 (camera, unsafe tests, offline). Plus: *a different method than last time* (camera then, inclinometer now): the result is shown with a "different method" note rather than as a clean trend. *Worse results:* shown neutrally with possible reasons and a suggestion; pain on tests that used to be pain-free, or range of motion getting worse by more than the method's error, prompts "worth seeing a physio" (Azhar; how much worse comes from knowledge). This is advice, not a red-flag stop.

**ACs:** AC-15, AC-13, AC-14, AC-6, AC-1.

**Decided (section 10):** new pain or worsening range triggers the advice.

---

### J9. Injury flare or red flag

**Who and when:** any moment: pain jumps during a set, the next-morning check is much worse, he mentions a worrying symptom in chat or by voice, or he reports a new injury.

**Goal:** stop harm, keep him calm and informed, adapt the plan the way a physio would, and get him to a professional when needed. Same behaviour in every mode.

**Three severities (thresholds from knowledge records, not code)**

| Severity | Examples | What the app does |
| --- | --- | --- |
| Watch | Pain during an exercise a little above the stage's allowed level; next morning a little worse | Stop that exercise, offer a regression or swap, continue the rest. Next day: a gentler version of the planned session |
| Flare | Pain well above the allowed level; next morning clearly worse and lasting; new swelling | End loaded work on that area today (other areas can continue if he wants). "Flare plan" proposal for the next days from the stage record (reduce load, keep movement, what to watch). Re-test offered when settled (J8 variant) |
| Red flag | Symptoms in the red-flag records (chest pain, fainting, numbness spreading, a hot swollen calf, loss of bladder or bowel control, severe pain after a fall) | Safety stop (4.5) immediately. Session ends. Planning locked until he records clearance |

**Steps (flare during a session)**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Reports pain (pain check, tap, or says "ouch, that's sharp") | Pain sheet opens at once, in the stop colour if above the stop level | Pain check | Pain, where, kind |
| 2 | Rates it | Severity decided from the stage record. The agent (if on) speaks: "Let's stop the split squats." | Pain result | Severity |
| 3 | Chooses | Watch: "Try the easier version" / "Skip this exercise". Flare: "End knee work today" / "End the session" | Pain result | Choice |
| 4 | Finishes | Summary keeps the points earned so far; no points for anything done after a stop | Summary | — |
| 5 | Sees the flare plan | Proposal review: the next few days adjusted, with the stage record as the source. Apply | Proposal review | Flare plan |
| 6 | Next mornings | Next-morning check daily until settled; then re-test offer | Today | Trend |

**Voice and live agent:** the agent always speaks safety warnings (unless muted) and asks one clarifying question ("Is it sharp or achy?"). It never tells him to push through pain.

**Decision points:** regression, skip, end the area, end the session; accept the flare plan.

**Edge and failure cases**
- *Offline / laptop unreachable / AI off:* everything here runs on the phone from knowledge records. The flare plan comes from the rule composer.
- *He ignores the warning and logs more sets:* logged, no points, the weekly review mentions it.
- *Repeated flares* (count from knowledge within a period): suggests seeing a physio and lowers the stage, with his confirmation.
- *Red flag mid-assessment or mid-chat:* same safety stop.
- *Red flag false alarm* ("no, I meant my old injury"): the stop can be dismissed only by answering the specific red-flag question again, deliberately, by tap.

**ACs:** AC-12 (red flag stop), AC-5, AC-6, AC-15 (flare re-test), AC-17 (safety speech), AC-11.

**Lifting a stop:** his own clearance record lifts it: the date, who cleared him and, if he has one, an uploaded letter or report (same import as J1 step 10b). The red-flag question that triggered the stop is asked again first; a yes keeps the stop. This is a product call for v0.3 (one user); revisit before friends join in v0.4.

---

### J10. Learn: channels, saved videos, "why and how"

**Who and when:** browsing on the sofa, or mid-session wondering why an exercise is there.

**Goal:** understand his body and his plan; trust the reasons; find good videos from trusted channels.

**Steps**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Opens Learn | Segments: For you (videos related to his injuries and priorities, from his channels), Channels, Saved, Body (body map → muscle → exercises) | Learn | — |
| 2 | Adds or removes a channel | Search by name or paste a link; preview latest videos | Channels | Channel list |
| 3 | Watches a video | Embedded player (never downloaded); Save; "Ask the coach about this" | Video | Saved, watched |
| 4 | Opens Why and how from a session card | Muscles worked (body map), the one cue, common faults, why it is in his plan (finding, goal, stage), sources, linked video segment (start and end time) if Azhar has vetted one | Why and how | — |
| 5 | Asks a follow-up | Coach chat with the exercise in context | Coach | — |

**Voice and live agent:** "Show me a video about knee-to-wall" by mic; the agent can answer "why is this in my plan" during a session without opening the sheet.

**Decision points:** add channel, save, ask.

**Edge and failure cases**
- *Offline / laptop unreachable:* cached feed with a "last updated" time; saved items listed; videos need the internet (shown as such). Why and how is fully offline (knowledge is on the phone), except the video segment.
- *Embedding blocked or video removed:* "This video is no longer available"; link to open in YouTube.
- *AI off:* Learn works; only "Ask the coach" is unavailable.

**ACs:** AC-9 (Why and how), AC-11 (cached feed).

**Decided (section 10):** Azhar vets every video segment before it shows.

---

### J11. Library: learn exercises by muscle (free path)

**Who and when:** someone who chose "Explore on my own", or anyone curious: "what trains my glutes?", "what does a face pull actually do?", "I have dumbbells and 20 minutes". Azhar's words: workouts for each muscle, so users can learn what each workout does.

**Goal:** find exercises for a muscle, goal or piece of kit; understand what each one does and how to do it well; add it to a routine in one tap.

**Steps**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 0 | (First time on the free path) Sees one optional screen | "Anything hurting or injured right now?" Body map to tap an area, or "Nothing, skip". If he taps an area: side, how long, pain now (0–10). Below it, always shown, a short card: "Stop and see a professional if you have…" with the red-flag list from knowledge (no answers needed). One question, then straight in | Anything hurting? | Injury records (optional) |
| 1 | Opens Learn → Exercises | Front and back body map; each muscle region tappable. Under it, the same muscles as a list with the number of exercises for each ("Glutes, 7"). Filters as chips: kit (bodyweight, band, dumbbell, gym, pool), goal (strength, mobility, endurance, rehab), level. His kit from Profile is pre-selected if he has set it | Library: by muscle | — |
| 2 | Taps a muscle (glutes) | The muscle highlights; a sheet slides up: one line on what the muscle does in everyday terms ("Drives you up stairs and out of a chair; steadies the pelvis when you run"), then exercises grouped by level (start here, build, advanced). Each row: name, a small demo frame, kit icons. An exercise that loads an injured area shows a caution mark | Muscle sheet | — |
| 3 | Searches instead | Search by name or by plain words ("knee friendly", "no equipment", "lower back") with results from tags in knowledge, not free text matching only | Library search | — |
| 4 | Opens an exercise | Exercise detail: demo (looping, from `media.json`, credit shown), name and level; **What it trains** (primary and secondary muscles on a small body map); **What it's for** (purpose in one or two lines, e.g. "Hip extension strength: sprinting, climbing, a sturdier knee"); **How to do it** (3 cues); **Common mistakes** (2–3, each with the fix); **Easier / Harder** (the regression and progression from the catalogue, tappable); **Dose that usually works** (sets, reps, rest for his goal, from dose knowledge, labelled grade C if it is a coaching convention); source chips. Primary button: "Add to routine" | Exercise detail | Viewed |
| 5 | Has an injury that this loads | A caution band above the cues: "Loads the knee. With your knee at early stage, try Bridge first" with the swap one tap away. Never hidden, never a block: "Add anyway" is there, with the caution carried onto the routine card | Exercise detail | Caution acknowledged |
| 6 | Taps "Add to routine" | Sheet: pick an existing routine or "New routine". Sets, reps and rest pre-filled from the dose shown on the page, editable. Confirms: "Added to Lower body A" with Undo | Add sheet | Routine updated |
| 7 | Saves for later | Bookmark: shows under Learn → Exercises → Saved | Exercise detail | Saved |
| 8 | Wants to see it done by a person | "Watch" opens vetted video segments (J10) if any exist for this exercise | Video | — |

**Voice and live agent:** mic in search ("exercises for my upper back with a band"). In chat: "what's a good hamstring exercise without equipment?" answers with library cards he can open or add (principle 13). The live agent is not used here; this is a reading moment.

**Decision points:** answer "Anything hurting?" or skip; which muscle or filter; easier or harder version; add anyway when cautioned; which routine.

**Edge and failure cases**
- *Offline / laptop unreachable:* the whole library works (catalogue, knowledge and bundled demos are on the phone). Server-cached videos and AI chat are not available.
- *No demo for the exercise:* the detail page leads with the cues and a simple position illustration (P9); no empty box.
- *Muscle with few exercises* (today the catalogue has 1–3 for biceps, forearms, adductors, lats): the sheet shows what exists; growing the catalogue is a content task (section 9, still open).
- *Knowledge missing for a claim:* the purpose or dose line shows "not yet reviewed" (pattern 4.6) rather than nothing.
- *Red flag reported later (chat, pain check):* the safety stop applies on this path too (J9).

**ACs:** beyond PRD-003 (see section 8). Reuses AC-9 (demo, cue, Why and how) and AC-11 (works without the server).

---

### J12. Build and train your own routine (free path)

**Who and when:** someone who wants to decide their own training: "Push day, Monday and Thursday", "a 15-minute mobility routine for mornings". Also someone with a plan who wants an extra routine (for example a desk-break routine).

**Goal:** make a routine that is his, with good suggestions on the side, and train it with the same session player, logging and pain checks as a plan session.

**Steps**

| # | User does | App does and says | Screen | Data |
| --- | --- | --- | --- | --- |
| 1 | Opens Plan → My routines → New routine | Name, optional days of the week, and a starting point: **Blank**, **From a muscle or goal** ("Upper body pull", "Knee-friendly legs"), or **Copy one of mine**. Starting points are templates in knowledge, not code | Routine: new | Routine |
| 2 | Adds exercises | "Add exercise" opens the library (J11) in picking mode: tick several, then "Add 4". Each lands with sets, reps and rest pre-filled from dose knowledge for his goal | Library (picking) | Exercises |
| 3 | Sets the dose | Each row: sets × reps (or time), load if he wants, rest. Steppers; long-press for a number pad. Reorder by drag. Superset two rows by dragging one onto the other | Routine builder | Dose, order |
| 4 | Reads the suggestions | Under the list, at most three suggestions at a time, each with a one-line reason and an Add button: **balance** ("Nothing for the back of the body yet: add a hinge?"; "Pushing 3 sets for every 1 of pulling this week"), **pairs well with** ("Goblet squat pairs with Bridge"), **muscle not trained this week** (from his logs). With the laptop and AI on: **Ask for ideas** gives AI suggestions, checked by the validator, shown the same way. Dismissing a suggestion hides it for this routine | Routine builder | Dismissed suggestions |
| 5 | Has an injury | Rows that load the injured area carry the caution mark from J11 with the swap; total weekly load on the area is checked against the stage's limit from knowledge and shown as a warning, never a block (P12) | Routine builder | — |
| 6 | Saves | "Saved. On Mondays and Thursdays it shows on Today." Routine card in My routines: name, days, time estimate, muscles covered as a small map | My routines | — |
| 7 | Trains it | Today shows it on its days (J5 step 1), or Start from the routine card any day. The session player, logging, rest timer, pain checks and summary are J5 unchanged | Session player | Session log |
| 8 | Changes it later | Edit in place, or by chat ("add a calf raise to Push day", "make Tuesday's routine 20 minutes"); chat ends in the same before/after and confirm (principle 13). Progress per exercise lives in Profile → You | Routine builder, Coach | — |
| 9 | Wants a plan after all | "Get a plan from an assessment" on Plan. His routines are kept; the plan can include them or sit alongside | → J1 | — |

**Voice and live agent:** "Add three sets of ten goblet squats to Leg day" by mic or chat; confirm before save. In the session the agent behaves as in J5.

**Decision points:** starting point; which suggestions to take; add anyway when cautioned; days.

**Edge and failure cases**
- *Offline / laptop unreachable:* everything works except "Ask for ideas".
- *AI off or capped:* "Ask for ideas" is replaced by the knowledge-rule suggestions only, with the reason.
- *Very long routine:* the time estimate turns amber over his usual session length (from Profile) with "Split into two?"; no block.
- *Same muscle every day:* the balance suggestion notes recovery ("Quads trained 4 days running: most people do better with a day between"), grade C.
- *Routine and plan both scheduled on one day:* Today shows the plan session first and the routine as a second tile; he picks.

**ACs:** beyond PRD-003 (see section 8). Reuses AC-9, AC-16 (voice), AC-5 (validator checks AI suggestions).

---

## 6. Edge and failure cases across journeys

| Situation | J1 | J2/J8 | J3/J6/J7 | J5 | J9 | J10 |
| --- | --- | --- | --- | --- | --- | --- |
| **Offline** | Works (typed or held-to-speak) | Works fully | Rules + Manual; chat off | Works fully; syncs later | Works fully | Cached feed |
| **Laptop server unreachable** | As offline | As offline; no live agent | As offline | As offline | As offline | As offline |
| **AI key missing / cap reached** (OpenRouter, or the Google key for the live agent) | On-phone parser; speech in, text out | No live agent; guide by screen; findings unaffected | Auto disabled, one-tap rules; chat off with reason | No agent; speech in, text out; parser for voice logs | No effect | "Ask coach" off |
| **Red flag** | Stop at screening or in story | Stop | Planning locked | Stop | Stop | — |
| **Injury makes a test unsafe** | — | Skipped with reason and unlock stage | — | Excluded exercises never proposed | — | — |
| **Camera can't see joints / low confidence** | — | Framing check → reposition → inclinometer → tape / count / self-rating | — | — | — | — |
| **AI returns unsafe or invalid plan** | — | — | Repaired or blocked; rules offered | Swap and shorten checked | — | — |
| **Knowledge missing** | Conservative general stages, flagged | Left/right only, flagged | Conservative, flagged | — | General guidance, flagged | — |
| **Voice misheard** | Edit fields before saving | Same | Same | Same | Red-flag words re-asked by tap | — |
| **Interrupted** | Resume at question | Resume at test | Proposal kept until applied or replaced | Session resumable the same day | — | — |

The free path (J11, J12) behaves like J5 and J10 in every row: fully offline except videos and AI suggestions; injuries shape cautions; a red flag stops training.

---

## 7. Screen inventory (input to the screen design step)

| Area | Screens |
| --- | --- |
| Onboarding | First launch (two doors), Anything hurting? (free path), Welcome, Privacy, Screening (question), Screening result, Safety stop, History intro, Goals (rank), Injuries (story, body map, irritability, stage), Physio report import (photo or PDF, extracted items, confirm), Training history, Daily life, Time and kit, Connect (server, AI consent, model, cap), History summary |
| Assessment | Assessment overview, Kit check, Camera set-up, Test card, Test run (camera / inclinometer / count / self-rating), Test result, Pain check (sheet), Pause and resume, Findings overview (body map), Finding detail, Priorities |
| Plan | Plan mode choice, Working state, Proposal review (outline and week), Reason sheet, Plan (week strip, day), Manual editor, Catalogue picker, Swap sheet, Shorten sheet, Outline editor |
| Training | Today, Pre-session check, Session player, Rest timer, Why and how, Session summary, Next-morning check, Run, Swim |
| Review | Weekly review (look back, conclusions), Re-test overview, Progress |
| Coach | Chat with inline proposals, Live agent overlay (listening, speaking, muted) |
| Learn | Exercises: body map and muscle list, Muscle sheet, Search, Exercise detail, Saved exercises; Videos: For you, Channels, Saved, Video |
| Routines | My routines, New routine (starting point), Routine builder (rows, suggestions), Add-to-routine sheet, Library in picking mode |
| Profile | Profile home, Goals, Injury detail and stage, Schedule, Equipment, You (history, progress, assessments), Settings (AI and spend, server, voice, theme), Knowledge record and review link |
| Shared | Mic sheet (transcript + extracted fields), Connection badge and explainer, Offline banner, Draft label, Source chip |

---

## 8. Acceptance-criteria coverage

| AC | Journeys |
| --- | --- |
| AC-1 Profile changes → re-plan | J4, J8 |
| AC-2 Auto proposal with reasons and sources | J3, J7 |
| AC-3 Manual edits with validator warnings | J3, J6 |
| AC-4 Chat before/after, apply | J6 (entry from J3) |
| AC-5 Validator enforces knowledge limits | J3, J5, J6, J7, J9 |
| AC-6 Injury stage work included, exclusions respected | J3, J6, J8, J9 |
| AC-7 No AI / no internet still plans | J3, J6, J7 |
| AC-8 Model, consent, spend, cap | J1, J3, J4 |
| AC-9 Session cards with demo, target, cue, Why and how | J5, J10 |
| AC-10 Weekly review uses logs and pain | J7, J5 |
| AC-11 Server unreachable: core still works | All (section 6) |
| AC-12 Screening and history; red flag stops | J1, J9 |
| AC-13 Guided tests: demo, instructions, measure, safety, skips, camera first | J2, J8 |
| AC-14 Findings and the plan lists findings it addresses | J2, J3, J8 |
| AC-15 Re-test offer and progress | J7, J8, J9 |
| AC-16 Voice input everywhere, confirm before save | Pattern 4.1; J1, J2, J4, J5, J6 |
| AC-17 Live voice agent | Pattern 4.2; J1, J2, J5, J6, J9 |
| *(new, not in PRD-003)* Use the app without the assessment | First launch, J11, J12 |
| *(new)* Exercise library by muscle with purpose, cues, mistakes, easier/harder | J11 |
| *(new)* User-built routines with knowledge and AI suggestions | J12 |

The last three rows are new scope from Azhar's review of this document. PRD-003 does not cover them, so they need a PRD-003 amendment (with ACs) before tasks can be Ready (AGENTS.md: delivery process).

---

## 9. Product calls made in this design

Azhar asked for these to be decided by the design rather than asked (2026-11-28). Each is a call a physio product owner would make; Azhar can overrule any of them.

| # | Call | Why |
| --- | --- | --- |
| P1 | **Kit for the assessment:** assume only a phone, floor space and a wall; a kit check lists what else the chosen tests could use (step, chair, something to prop the phone, tape measure, band or weights), and tests adapt or skip | A first-time user at home may have nothing; asking up front avoids a test failing halfway. Which kit a test needs is a field on the test record, not code |
| P2 | **No plan-mode switch.** Auto, Manual and Chat are three ways to change one plan; the only setting is who drafts proposals (AI or knowledge rules) | A switch adds a choice nobody needs to make; physios don't make clients pick a "mode" before discussing a change |
| P3 | **Profile changes show their effect right away** as a proposal (before/after), which he applies or dismisses | Seeing what a change does is clearer than choosing when to re-plan; dismissing leaves it to the weekly review |
| P4 | **Agent audio follows the phone's output**, one tap mutes | Android already routes audio to headphones; no extra setting |
| P5 | **Next-morning check** after loaded sessions on an injured area, and daily during a flare; timing from the pain-monitoring knowledge record | The 24-hour response is how physios judge tendon and joint load. Not in PRD-003: added here, Azhar to confirm it belongs |
| P6 | **Apply by voice or tap** once the before/after is shown, with undo until the first changed session | Hands-free use (mid-workout) matters; the validator has already checked the proposal and undo makes a misheard "apply" harmless |
| P7 | **A skipped weekly review never leaves him without a plan:** next week is drafted from his data and marked "not yet reviewed" | Missing a review should not stop training; the label keeps it honest |
| P8 | **Lifting a safety stop:** his own clearance record (date, who, optional letter), after re-answering the triggering question | Fine for one user who is the product owner; revisit for friends (v0.4) |
| P9 | **Tests with no demo media** (Thomas test, step-down, single-leg balance, hop tests, phone set-up): written steps plus our own simple position and set-up illustrations, drawn in the screen design step; no generated clips this milestone | The media library has nothing licensed for these; illustrations are cheap and match our cues |
| P11 | **Two equal doors on first launch;** the free path asks one optional "Anything hurting?" screen and always shows the red-flag list as information | Azhar wants no forced path. One optional question keeps injuries in play (hard rule) at the cost of ten seconds; showing the red-flag list without asking questions keeps the most important safety message on a path with no screening |
| P12 | **Cautions warn and offer a swap; they never block** a user-built routine. Red flags still stop everything | The user owns a routine he builds himself; a physio advises, explains and offers an alternative, then respects the choice. Blocking would push people to ignore the injury list entirely, which is worse |
| P13 | **Library lives in Learn (first segment); routines live in Plan** | Learning about exercises is learning; routines are a kind of plan. No new tab, so the five tabs Azhar approved stay |
| P14 | **Suggestions: at most three at a time, each with a reason, dismissible** | More than three turns help into noise; a reason makes a suggestion teach something (principle 17) |
| P10 | **Physio findings next to the app's own:** the physio's values are the clinical reference; the app still runs its own test as the baseline for re-tests | Re-tests must compare the same method over time; a physio's goniometer reading and a phone camera reading aren't directly comparable |

### Still open (for the technical plan, not for Azhar)
- Reconnecting the live agent when a provider session ends mid-assessment (about 15 minutes for Gemini Live).
- Physio report import: which extraction model, and how imported findings are stored next to app results (PRD-003 already lists scan extraction on the laptop server).
- Catalogue for the library (J11): every exercise needs secondary muscles, a purpose line, common mistakes with fixes and a regression/progression; muscles with few exercises (biceps 2, forearms 1, adductors 1, lats 3 of 131) need more. Some primary-muscle tags look wrong and need a review pass (e.g. `split_squat` is tagged hamstrings; it is mainly quads and glutes).
- Knowledge records for routine suggestions: balance rules (push/pull, front/back of body, muscles not trained this week), "pairs well with", routine starting-point templates.
- Knowledge records these journeys rely on that don't exist yet: test kit fields, measurement-method error bands, the pain-monitoring model (next-morning check), "worth seeing a physio" patterns.

---

## 10. Decisions from Azhar

| Date | Decision |
| --- | --- |
| 2026-11-28 | Check with Azhar before committing this document. |
| 2026-11-28 | Camera reliance: the camera measures everything. The camera measures every test, the ankle included, with angles shown as approximate ("about 95°, roughly ±15°") behind the framing check and confidence gate, and each result stores how it was measured. Inclinometer, tape and self-rating are fallbacks only, when the camera can't see the joints or confidence is too low. Progress screens show changes smaller than the method's error as "no clear change" (pattern 4.7). |
| 2026-11-28 | History interview route: the speech-to-text route (phone speech recognition, an OpenRouter model asks follow-ups and fills the form). The live agent is for hands-busy moments (assessment, workouts). |
| 2026-11-28 | Tabs: Today · Plan · Coach · Learn · Profile; Log folds into Today (quick log) and Profile (history). |
| 2026-11-28 | Screening questions can be answered by tap or voice. |
| 2026-11-28 | The user sets the injury stage (the app suggests and shows the criteria). |
| 2026-11-28 | Findings from a physio or doctor report can be uploaded and used. |
| 2026-11-28 | No fixed scripts read aloud: no text-to-speech of test instructions as a stand-in for the agent. |
| 2026-11-28 | Saving assessment clips is off by default. |
| 2026-11-28 | Keep the history interview transcript with the injury record. |
| 2026-11-28 | The 4-week outline is editable in the app, and everything the app can do can also be done through chat. |
| 2026-11-28 | Undo for applied plan changes. |
| 2026-11-28 | "Worth seeing a physio" is triggered by new pain on tests or worsening range of motion. |
| 2026-11-28 | Azhar vets video segments. |
| 2026-11-28 | Design should be led as a product owner who is a physio expert: make the design calls and explain them, ask only what is genuinely his to decide. |
| 2026-11-28 | No forced path: the app must be usable without the physio checks, to learn exercises for each muscle (what each does) and to build routines on his own, with the app's suggestions (J11, J12). |
| 2026-11-28 | Make wireframes with a distinctive visual direction; the current UI looks generic. |

Earlier product decisions are recorded in PRD-003 (D-23) and are not repeated here.
