# Phase 1 — Foundation
Outcome: staff are real accounts in care teams, signed in with password and authenticator code; access is by team.
In scope: `staff` table; care team demo flag; TOTP enrol and verify on `/staff/code`; guard requires `aal2` for staff; 30-minute idle sign-out for staff (BR-78); deactivated staff refused; `audit_log` (append-only) and a helper to write it; RLS functions for the staff member's team; admin functions returning patient codes only; seed one staff account per role plus a nurse in a second team; staff name and role in the sidebar from the database; invitation-accept page left for phase 7.
Out of scope: patient screens, alerts.
Data: staff, audit_log, care_teams.is_demo.
Tasks: `src/db/schema.ts` → migration → `src/db/seed-staff.ts` → `src/server/staff/*` → `src/app/api/staff/**` → `src/utils/proxy-services.ts`, `route-guard.ts` → `src/components/auth/staff-code.tsx` → layouts under `src/app/(private)/*/layout.tsx` → `e2e/auth.ts` (compute TOTP with node crypto) and existing tests.
Edge cases: wrong or reused code; factor half-enrolled; user with no staff row.
Done check: FEAT-11 4,5,11; FEAT-12 3,4; BR-77, 78, 81, 83, 85, 86. Test: a second-team nurse reads no patient rows; an admin reads no clinical rows; staff page without the code goes to `/staff/code`.
