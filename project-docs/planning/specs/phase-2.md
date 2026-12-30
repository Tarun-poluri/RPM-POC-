# Phase 2 — Patients
Outcome: nurse and doctor see their team's real patients, add a patient, run onboarding and open a patient page.
In scope: patient list (last check-in, last watch data, link status, baseline status, search and filters); add patient with code assigned and validated form; onboarding checklist that updates from the patient's own steps; Finish setup only when all items are done; new patient page at `/nurse/patients/[id]` and `/doctor/patients/[id]` (check-ins, manual SpO2, watch values, details, health, family, medicines); every page opening audited; sign-up link queued to outbox in test mode.
Out of scope: alerts, baseline maths.
Data: patients.doctor_id, patients.is_simulated, onboarding_items, outbox.
Tasks: schema/RLS → `src/server/care/*` → `src/app/api/staff/patients/**` → actions, reducer → `src/components/staff/*`; delete the patient mock data used.
Edge cases: phone already used (409); another team's patient id (404).
Done check: FEAT-06 3,4,6,7,14; FEAT-10 1,2,4,6,13,14,15,16; FEAT-17 1,9,10; BR-69, 82, 85.
