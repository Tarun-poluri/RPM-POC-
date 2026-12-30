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
| staff_security, staff_sessions | The one authenticator each member may use; when each sign-in was last used. No user reads them |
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

Staff data access needs all of: an active staff row, a code from the member's recorded authenticator, and use
within 30 minutes. The database pins the first authenticator used, so one added later gives no access, and it
refuses a repeated code, which Supabase would accept. Resetting one means deleting the
member's `rpm_staff_security` row and their Supabase factors.

## Integrations
ROOK, WhatsApp, SMS and email have no credentials. Each sits behind one adapter with a test implementation:
messages are recorded in `outbox` and shown as "test mode". ROOK events arrive at a signed webhook; the
simulator sends the same shape. Nothing claims a message was sent.

## Assumptions and open questions
| Ref | Assumption |
|---|---|
| A-01 | Engine is SQL plus `pg_cron`, not an Edge Function: deploying a function needs a developer login. |
| A-02 | All admin screens already designed are built (OQ-15), because the developer asked for every role's flow. |
| A-03 | Staff MFA is an authenticator-app code (TOTP), required before any staff page (BR-77). |
| A-04 | OQ-08: thresholds, windows and red flags are unsigned placeholders in one versioned file. |
| A-05 | OQ-12: every active nurse, then doctor, of the care team is notified; all may acknowledge. |
| A-06 | OQ-13: Urgent goes to all channels at once; Review is in-app plus WhatsApp. |
| A-07 | OQ-14: the 11 am rule applies on the next 11 am after the alert opens. Holidays are kept by the clinic admin. |
| A-08 | OQ-34: staff join by invitation that expires after 7 days; on-call shifts run 09:00 to 09:00. |
| A-09 | OQ-18: no undo of check-ins, acknowledgements or resolutions in the POC. |
| A-10 | Staff invitations are recorded and shown as a link in test mode, as no email service is set up. |
