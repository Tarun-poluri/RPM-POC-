# Stage 04 — Phases and specs

`project-docs/planning/phases.md`, in this order unless the SDD shows a reason to change it:
1. Foundation: auth, roles, `src/proxy.ts` route guard, care-team access, audit log
2. Patients: add patient, patient code, sign-in, consent, setup (FEAT-10, 11, 13)
3. Check-in, manual SpO2, alert rules and baseline (FEAT-02, 03, 07, 08)
4. Escalation, acknowledge, handover, resolve, dashboard with realtime (FEAT-04, 05, 06)
5. ROOK receiver and watch data (FEAT-01)
6. Simulator and scenario tests (FEAT-15)

One `specs/phase-<n>.md` each: Outcome · In scope · Out of scope · Data · Tasks (ordered, with file paths) ·
Edge cases · Done check (PRD story and BR numbers, and the tests that prove them).
Finish with a consistency check: every week-8 feature, screen and table is covered.
