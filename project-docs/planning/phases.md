# Phases

One branch per module (never per role), cut from `dev` and merged back when `tsc`, lint, build and tests
pass, before the next one starts.

| Phase | Module | Branch |
|---|---|---|
| 1 | Sign-in, access and audit (merged) | feature/staff-foundation |
| 2 | Patients and onboarding | feature/patients |
| 3 | Alert rules and check-in alerts | feature/alert-rules |
| 3 | Personal baseline | feature/baseline |
| 4 | Escalation and notifications | feature/escalation |
| 4 | Acknowledge, handover and resolve | feature/alerts |
| 4 | Dashboard and task list | feature/dashboard |
| 4 | Thresholds | feature/thresholds |
| 5 | Watch data | feature/watch-data |
| 6 | Simulator and scenario tests | feature/simulator |
| 6 | System health and failed messages | feature/system-health |
| 7 | Team and invitations | feature/team |
| 7 | On-call rota and holidays | feature/on-call |
| 7 | Audit log view | feature/audit-log |

Specs are per phase: `specs/phase-<n>.md`.
