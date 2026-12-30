# SDD — RPM Dashboard POC

Source of truth: `project-docs/requirements/PRD.md`. This records how it is built and what was assumed.

## Overview
One Next.js app serves five roles: patient, nurse, doctor, clinic admin, platform admin. Supabase (Mumbai)
holds data, sign-in and the alert engine. The browser never calls Supabase.

## Architecture
Screen → action (`src/store/actions`) → endpoint (`src/app/api`) → service (`src/server`) → Supabase with the
user's session, so RLS applies. Server pages read through GET endpoints. `src/proxy.ts` guards by role.
The alert engine is SQL functions run by `pg_cron` inside the database.

## Data model
| Entity | Holds |
|---|---|
| care_teams | Team, clinic, phone, demo flag |
| staff | Staff member: login, role, care team, name, mobile, status (invited, active, deactivated) |
| patients | Code, care team, doctor, phone, details, simulated flag |
| consents, family_members, health_profiles, medicines, watch_links | As built |
| onboarding_items | Checklist items the nurse has ticked |
| checkins | Answers, manual SpO2, filled-in-by-family |
| watch_daily | Daily watch summary per patient and day |
| inbound_events | Raw ROOK payloads, unique sender event id |
| threshold_versions, patient_thresholds | Clinic defaults by version; doctor's per-patient overrides with reason |
| baseline_exclusions, starting_baselines | Days left out; doctor-entered baselines |
| alerts, alert_events | Level, status, rule, values, owner, outcome; every step taken |
| tasks | Nurse task list: data gap, missed check-ins |
| outbox | Messages to send, channel, status, attempts |
| on_call_shifts, public_holidays | Rota and holidays |
| staff_security, staff_sessions | Unused since MFA was removed (kept to restore it); when each sign-in was last used. No user reads them |
| audit_log | Append-only: who, what, patient code, when |
| heartbeats, scenario_runs | Engine ticks; scenario results with rule versions |

## Roles and permissions
| Role | Reads | Writes |
|---|---|---|
| patient | Own rows | Own details, consent, check-ins |
| nurse | Patients of own care team | Acknowledge, hand over, resolve, notes, onboarding, tasks, exclusions |
| doctor | As nurse | Also thresholds and starting baselines |
| clinic_admin | Patient codes, staff, rota, audit | Staff, care teams, rota, holidays |
| platform_admin | Patient codes, system health, outbox status | Retry messages, run scenarios |

The role is in `app_metadata` (route guard) and `staff` (RLS). Admins read patients only through functions that
return codes. Break-glass is "before the pilot" and is not built; no admin can read clinical data.

Staff data access needs all of: an active staff row matching the role in the token, a live password session and use
within 30 minutes. The idle clock starts at sign-in (`rpm_staff_session`).

## Removed protections (developer's request) — restore before real patients or any public access
- **Staff MFA (BR-77) is removed.** Email and password alone open staff screens and data (migration `0019`).
  Anyone who learns or guesses a staff password gets that person's access. To restore: a new migration putting
  back the `private.staff_verified()` check of `0007`, plus the code screen, its endpoints and the `aal2` route
  guard from git history. `rpm_staff_security` and its functions are still in the database.
- **Admin sign-up is unprotected.** The setup code and its attempt limit are removed. Anyone who can reach
  `/staff/sign-up` or its endpoint can create a clinic admin, who can then create a nurse or doctor and read
  patient records, or a platform admin. The page is no longer linked from sign-in, which protects nothing.

## Staff accounts (developer's decisions, replacing the invitations in the phase 7 spec)
- Nurses and doctors never sign themselves up. A signed-in clinic admin creates them on the Team screen: full name,
  email, mobile, role, care team, initial password. There is no forced password change yet.
- `/staff/sign-up` creates clinic admins and platform admins only, and is open (see "Removed protections").
- The service-role key is read at run time by `src/server/supabase-admin.ts` only, for the admin sign-up, or after the
  caller is checked (a signed-in, non-idle clinic admin). It creates the sign-in with the role in `app_metadata`,
  writes the staff record and deactivates. No schema change was needed.
- The team endpoint creates and deactivates nurses and doctors only. Admin accounts cannot be made or deactivated
  there, so nobody can deactivate themselves; removing an admin needs a database change for now.
- Deactivating sets `status = 'deactivated'` and keeps the record (BR-86). Row-level security, the route guard and
  sign-in all read the status on each request, so access ends at once.
- Passwords: 8 to 72 characters with a letter and a number. Never logged or returned. A used email answers 409.
- Staff creation and deactivation are audited with the staff id, never a name.

## Escalation and notifications
- An urgent check-in raises an open Review alert to Urgent instead of opening a second alert; with none open it
  opens an Urgent one (developer's decision).
- Escalation is SQL: `private.escalate` runs when an alert opens or becomes Urgent and on every engine tick, under
  a row lock on the alert, for `open` alerts only. Each step taken is one `notified` row in `alert_events`.
- Messages go through `private.send_message`, which records them in `outbox` as test mode. In-app notices are in
  `notifications`; each staff member reads their own through `/api/staff/notifications`, and screens poll it.
- Demo teams use 1 and 3 minutes for the doctor and on-call steps; no setting can give a real team these.

## Integrations
ROOK, WhatsApp, SMS and email have no credentials. Each sits behind one adapter with a test implementation:
messages are recorded in `outbox` and shown as "test mode". ROOK events arrive at a signed webhook; the
simulator sends the same shape. Nothing claims a message was sent.

## Assumptions and open questions
| Ref | Assumption |
|---|---|
| A-01 | Engine is SQL plus `pg_cron`, not an Edge Function: deploying a function needs a developer login. |
| A-02 | All admin screens already designed are built (OQ-15), because the developer asked for every role's flow. |
| A-03 | Staff MFA (BR-77) removed at the developer's request; restore before real patients. |
| A-04 | OQ-08: thresholds, windows and red flags are unsigned placeholders in one versioned file. |
| A-05 | OQ-12: every active nurse, then doctor, of the care team is notified; all may acknowledge. |
| A-06 | OQ-13: Urgent goes to all channels at once; Review is in-app plus WhatsApp. |
| A-07 | OQ-14: the 11 am rule applies on the next 11 am after the alert opens. Holidays are kept by the clinic admin. |
| A-08 | OQ-34: on-call shifts run 09:00 to 09:00. Staff accounts are not by invitation: see "Staff accounts". |
| A-09 | OQ-18: no undo of check-ins, acknowledgements or resolutions in the POC. |
| A-10 | No staff invitations or emails: the clinic admin sets an initial password and passes it on. |
