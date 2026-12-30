# Progress

| Stage | State | Note |
|---|---|---|
| 00 preflight | done | Node 22, env set, origin set |
| 01 UI | done | Screens exist for every role. Missing staff patient page: phase 2 |
| 02 SDD + TSD | done | `project-docs/architecture` |
| 03 DB | per phase | Each phase adds its tables, RLS and seed |
| 04 phases and specs | done | `phases.md`, `specs/` |
| 05 implement | in progress | Phases 1-7 |
| 06 QA | not started | |
| 07 test and build | not started | |

Already built before this run: patient module (sign-up, sign-in, setup, check-in, home, progress, profile).

## Phases
- [x] 1 Foundation
- [x] 2 Patients
- [ ] 3 Alert engine
- [ ] 4 Alert workflow
- [ ] 5 Watch data
- [ ] 6 Simulator and platform admin
- [ ] 7 Clinic admin

## Phase 2 notes
- The checklist leaves out kit, loan form and day-3 call: FEAT-10 puts them before the pilot.
- Sign-up links are written to `rpm_outbox` as `test_mode`. Nothing is sent.
- "Finish setup" needs first watch data (BR-69). Watch data arrives only from phase 5, so until then a new
  patient stays "Setting up".
- Alert history on the patient page waits for phases 3 and 4.

## Known issues
- Production build only: after staff sign-out the address can keep `?redirect=` (cached sign-in page). Test "staff sign in on the form and return to the page they asked for" fails there on that check.
