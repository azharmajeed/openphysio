# Decisions

One file per decision (`D-<n>.md`, template: `docs/templates/WORK-TEMPLATES.md` section 5). All decided 2026-11-09:

| ID | Question | Recommendation | Alternatives | State |
| --- | --- | --- | --- | --- |
| D-1 | Approve PRD-001 v0.1? | Approve after review | Revise | Decided ([D-1](D-1.md)) |
| D-2 | Approve TP-001 v1? | Approve after review | Revise | Decided ([D-2](D-2.md)) |
| D-3 | Name | OpenPhysio ("Open Physio" is also a Physiopedia article project; check trademarks before public launch) | OpenAthlete, Kinetiq, Movewell | Decided ([D-3](D-3.md)) |
| D-4 | Licence | AGPL-3.0 + contributor licence agreement | Apache-2.0 | Decided ([D-4](D-4.md)) |
| D-5 | Strava | File export now; API upload if you take a Strava subscription | API only | Decided ([D-5](D-5.md)) |
| D-6 | AI provider | One hosted key (e.g. Claude) behind the server adapter | Local model | Decided ([D-6](D-6.md)) |
| D-7 | Server host | Laptop in Docker for v0.1 | Home mini PC, small VPS | Decided ([D-7](D-7.md)) |
| D-8 | Demo generation | HY-Motion + mannequin render; film yourself for gaps | Wan2.2-Animate for realistic hero clips | Decided ([D-8](D-8.md)): later, no GPU spend this milestone |
| D-9 | Merge flow | Integration branch v0.1 | Stop per merge, stacked PRs | Decided ([D-9](D-9.md)) |
| D-10 | Android build | Local SDK + Gradle | EAS cloud | Decided ([D-10](D-10.md)) |

## v0.2 (gate G2, 2026-11-18)

| ID | Question | Recommendation | Alternatives | State |
| --- | --- | --- | --- | --- |
| D-11 | Hosting for friends | Small VPS | Laptop + tunnel, Fly.io | Deferred to the v0.4 gate |
| D-12 | Friend sign-in | Passkey + Google (orchestrator now suggests invite code + device token first) | Email code | Deferred to the v0.4 gate |
| D-13 | Camera at the gym | Opt-in only | — | Closed by [D-25](D-25.md): camera in the assessment only in v0.3 |
| D-14 | Monthly GPU and paid API cap | — | — | Closed by [D-25](D-25.md): $30 AI default (setting), $0 GPU |
| D-15 | Phone model download budget | ~3 GB | — | Closed by [D-25](D-25.md): about 300 MB default (setting) |
| D-16 | UI kit | Reusables on Uniwind | HeroUI Native | Decided by the UI0 spike |
| D-17 | Video pipeline inputs | Own, CC and permitted videos | — | Deferred to the v0.4 gate |
| D-18 | Approve PRD-002 for v0.2? | Approve the v0.2 slice | Everything; edits | Decided ([D-18](D-18.md)) |
| D-19 | Approve TP-002/3/4 for v0.2? | Approve the v0.2 slice | Everything; edits | Decided ([D-19](D-19.md)) |
| D-20 | Release split | 3 releases | 2; one | Decided ([D-20](D-20.md)) |
| D-21 | Knowledge reviewer | Azhar, two levels | Plus a physio; one level | Decided ([D-21](D-21.md)) |
| D-22 | Build path for native UI libraries | Windows, then WSL, then GitHub Actions | — | Decided ([D-22](D-22.md)) |
| D-23 | Approve PRD-003 (v0.3)? | Approve | Revise | Decided ([D-23](D-23.md)) |
| D-24 | Approve PRD-003 amendment 0.3.1 (free path, library, routines, next-morning check)? | Amend v0.3 | Defer | Decided ([D-24](D-24.md)) |
| D-25 | Approve TP-005 and the v0.3 task graph; models, spend cap (closes D-14), voice evaluation, D-13, D-15, release order, body map, PR #62 content, safety-record review | See [D-25](D-25.md), 12 questions | — | Decided ([D-25](D-25.md)): all recommendations, plus own keys and limits as settings |
| D-26 | Who merges task PRs into v0.1 during the v0.3 build? | Orchestrator, after review and green CI | Azhar per PR; stacked PRs | Decided ([D-26](D-26.md)) |
| D-27 | Can a plan be made without screening (AC-12)? | Yes: short skippable red-flag check, unscreened plans labelled, stop lock kept | Labelled only; fully optional | Decided ([D-27](D-27.md)) |
| D-28 | Apply the evidence review of grade C plan numbers? | Apply all | Some; none | Decided ([D-28](D-28.md)) |
| D-29 | Live camera rep counting in workouts in v0.3? | Yes (AC-23) | Assessment only, workouts in v0.4 | Decided ([D-29](D-29.md)) |

Decided so far (2026-11-09): Android first on Pixel 8a; single user (Azhar); open source and self-hostable with a possible paid hosted layer later; no paid video subscriptions; injuries always considered; scans of both medical reports and old workout logs; expand to running and swimming; private GitHub repo.
