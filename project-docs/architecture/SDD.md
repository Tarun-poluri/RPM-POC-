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
| care_teams | Team, clinic, clinic email, demo flag (`clinic_phone` unused) |
| staff | Staff member: login, role, care team, name, email, status (invited, active, deactivated); `mobile` unused |
| patients | Code, care team, doctor, email (unique, any case), details, simulated flag (`phone` unused) |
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
| engine_alarms | Missed heartbeats, one row per gap |
| clinic_settings, lookup_options | The clinic's working hours and timings (one row); the choices the forms offer. See "Data from the database" |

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
  email, role, care team, initial password. There is no forced password change yet.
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

## Email only, and patient sign-in (developer's decision)
- No screen asks for or shows a mobile number, for any role. The 112/108 notice and buttons stay: they are emergency
  numbers. Old phone columns stay, nullable and unused (migrations `0034`, `0035`; no data was deleted).
- Patients sign up and in with email and password, with no code. Sign-up works only for an email a nurse or doctor has
  put on a record that has no email login. The server makes the account with the service-role key, with
  `app_metadata.role = 'patient'`, which users cannot change. The route guard and `rpm_link_patient` require it, and
  link by the account's email. A record with a working email login is never taken over.
- **Risk, accepted for the POC: the email is not verified.** Nothing is sent, so anyone who knows a patient's email can
  claim the record before the patient does, and see and change it. Before real patients: verify the email (a sent link
  or code) or give each patient a one-time sign-up code.
- One email is never both a staff and a patient account: adding a patient, changing their email, creating a staff
  account and sign-up all check, and Supabase Auth holds one account per email.
- Logins made with a phone code no longer work. Their records count as having no login: staff add the email, and the
  patient signs up with it, which replaces the old link.
- Staff add or correct the email on the patient page while the patient has no email login (`rpm_set_patient_email`,
  audited). After that nobody changes it in the app. Patients can no longer update `email` directly.
- The clinic admin keeps one clinic email per care team on the Team screen (`rpm_set_clinic_email`, audited).
  Patients see it as a mail link.
- The watch screen no longer asks for a Garmin account email: it used to overwrite the patient's email, which is now
  their sign-in. The link records the choice only, as before.
- Every message is email, in test mode. The WhatsApp-then-SMS fallback (BR-39) is removed. This departs from the PRD's
  WhatsApp and SMS channels and phone-code sign-in.
- Supabase dashboard: turn off "Allow new users to sign up" (the app's own sign-up uses the admin API) and the Phone
  provider. A self-made account gets no role, so it reads nothing, but it could reserve a patient's email.
- After signing out, private pages are sent `Cache-Control: no-store`, are reloaded if the browser restores one from
  its cache, and sign-out is a full page load, so Back ends on the sign-in page.

## Escalation and notifications
- An urgent check-in raises an open Review alert to Urgent instead of opening a second alert; with none open it
  opens an Urgent one (developer's decision).
- Escalation is SQL: `private.escalate` runs when an alert opens or becomes Urgent and on every engine tick, under
  a row lock on the alert, for `open` alerts only. Each step taken is one `notified` row in `alert_events`.
- Messages go through `private.send_message`, which records them in `outbox` as test mode. In-app notices are in
  `notifications`; each staff member reads their own (see "Notifications").
- Demo teams use shorter doctor and on-call steps (1 and 3 minutes; real teams 10 and 30), from separate columns
  of `clinic_settings`. The engine picks the columns by the team's demo flag (BR-43).

## Notifications
- Every role has a bell with the unread count in the sidebar (and in the top bar during patient setup). It opens the
  list, newest first, with mark one and mark all. It is not on the "call now" screen. It replaces the alert banner
  nurses and doctors had. The screen reads `GET /api/notifications` every 10 seconds, which is not activity (BR-78);
  `POST /api/notifications/read` takes `{ ids }` or `{ all: true }`.
- Nothing is stored twice: `src/server/notifications/` works the list out from records the caller may already read.
  | Role | Notices | Opens |
  |---|---|---|
  | Nurse, doctor | Alert notices (`notifications`); the care team's open tasks | Alert; patient page |
  | Patient | Setup step still to do; or check-ins of the last 7 days, today's check-in once the reminder time passes, watch not connected, watch silent for 12 h | The matching patient screen |
  | Clinic admin | Days in the next 14 with time nobody is on call; care teams with no clinic email | On-call; Team |
  | Platform admin | Failed email messages (patient code); engine heartbeat alarms | Status |
- Alert notices keep their own `read_at`. The others are marked in `notice_reads` (migrations `0036`, `0037`):
  one row per user and event key, read and added by that user only. A key holds record ids and days, never patient
  data. A condition that returns on the same day (same key) stays read.
- Patient notices are plain events with no health wording. Admins get no clinical data.
- Not built: push, sound or browser notifications; a full history page (the list holds the newest 20 of each kind).

## Acknowledge, hand over and resolve
- `rpm_acknowledge_alert`, `rpm_hand_over_alert` and `rpm_resolve_alert` are database functions. Each checks the care
  team, locks the alert row, writes an `alert_events` row and an audit row (patient code, never the note). Staff
  cannot write the tables.
- The first acknowledgement wins and makes that person the owner; a later one answers 409 with the owner's name.
  Time to acknowledge is `acknowledged_at - opened_at`.
- Only the owner resolves, with one outcome (`called_no_action`, `self_management`, `clinic_visit`,
  `emergency_care`, `false_alarm`, `unreachable`) and an optional note of up to 500 characters. `false_alarm` lets
  the days back into the baseline. Resolving works the baselines out again at once.
- Handover: the owner, to an active nurse or doctor of the care team, who gets an in-app notice. If the owner's
  account is deactivated, anyone in the care team may hand it over, to themselves included (our answer to part of
  OQ-18: confirm).
- **A repeat red-flag check-in on an acknowledged alert** (decision): the alert stays acknowledged with the same
  owner and the same 60-minute clock, the new answers are added to it, and no second alert or escalation starts
  (BR-16, BR-45). The owner is told at once, in the app and by email (test mode), each time. The
  same applies when an acknowledged Review alert becomes Urgent. If the owner is deactivated, the care team's
  nurses and doctors are told instead. Reason: silence would hide a patient who is still getting worse, and
  reopening would take the alert from its owner.
- Reminder (BR-53): an Urgent alert still unresolved 60 minutes after the first acknowledgement sends one reminder
  to the current owner only, from the engine tick. Demo teams use 60 minutes too. An alert has one reminder, so a
  later handover does not repeat it.
- The alert page is `/nurse/alert/[id]` and `/doctor/alert/[id]`; email links point there. Opening it is
  audited. It does not refresh by itself.
- WhatsApp acknowledgement (BR-46, BR-47) is not built: messages are email only.

## Limits and starting baseline
- Only a doctor of the care team changes them, through `rpm_set_patient_limits` and `rpm_set_starting_baseline`
  (anyone else gets 403, or 404 for another team's patient). Staff cannot write the tables.
- The engine uses the patient's limit where there is one, else the clinic default; the alert says which.
- The reason is stored in `threshold_changes` or `starting_baselines`, never in the audit log.
- A starting baseline is used only while the patient's own days give none and never have.

## Patient codes
- FEAT-10 1 now allows a staff-entered code (developer's decision). The nurse or doctor adding a patient may type
  one, `P-` and 4 to 6 digits, stored upper case. Left blank, `rpm_add_patient` takes the next free number as before.
- The shape is checked by the form, the endpoint (400) and the function, because codes go into messages and free
  text must not. A code in use by any care team answers 409 "This patient code is already in use".

## Audit log view
- `GET /api/clinic-admin/audit?code=&page=` reads the log with the clinic admin's session, so the admin-only read
  policy applies. 50 entries a page, newest first; a patient code gives that patient's entries only.
- Ids in an entry are shown as the colleague's name, and stored keys as words. Reading the log is not audited.
- Break-glass (request, approval, log) is not built: before the pilot (FEAT-12 7-10, 17).

## Data from the database
- Readings, baselines, usual ranges, charts, tables and figures come from stored rows only. With none, screens say
  "No data found" (`NO_DATA`); nothing is made up or filled with zeroes. A count of real rows may be 0.
- A patient's usual range is their stored baseline (`rpm_baselines`, own rows readable since `0038`), the same
  one staff see. It is no longer worked out from recent readings on the patient screens. Before a baseline
  exists (10 of 14 days) the readings show with "Usual range: No data found".
- `rpm_clinic_settings` (one row) holds working days and hours, the Review hand-on time, escalation and reminder
  minutes, the watch sync nudge, the rota day's start and the response targets. The engine reads it through
  `private.clinic_settings()`; screens through `src/server/clinic/settings.ts`.
- `rpm_lookup_options` holds reminder times, genders, breathlessness, conditions, oxygen, smoking, breathing
  answers, alert outcomes and nurse checklist items. Endpoints check answers against the same rows. An inactive row
  is not offered or accepted but still names old records. The checklist functions read it too.
- Both tables: every signed-in user reads, nobody writes. A change is a migration (`0038`, `0039` seeded the values
  that were in code, so nothing changed in value). There is no screen to edit them.
- Alert thresholds stay in `threshold_versions`. Baseline window and minimum days, data-gap hours, missed check-in
  days and red-flag answers on screens are now read from the newest version.
- Adding a new gender, breathing answer or alert outcome also needs the database type or check constraint
  widened; new checklist items, reminder times and conditions need only a row.
- Still in code: labels, headings and instructions; rule, step and status names; watch measurements and the
  allowed ranges of the limit forms; field lengths, ages and SpO2 bounds; 112/108; the 30-minute idle limit.

## Integrations
ROOK and email have no credentials. Each sits behind one adapter with a test implementation:
messages are recorded in `outbox` and shown as "test mode". ROOK events arrive at a signed webhook; the
simulator sends the same shape. Nothing claims a message was sent.

## Watch data
- `POST /api/webhooks/rook` is the only endpoint that takes data without a session. The header `x-rook-signature`
  is the hex HMAC-SHA256 of the body, keyed with `ROOK_WEBHOOK_SECRET`; with no secret set everything is refused
  (401). **The header, the signature and the event shape are ours**: there is no ROOK account. Replace them in
  `src/server/watch/rook-service.ts` once there are real payloads.
- Events: `daily_summary` and `connection_revoked`, naming the patient by patient code in `user_id`. The write is
  one function, `rpm_ingest_watch_event`, which only the service role may call.
- Event ids count once. A reading goes on the India day of `recorded_at`; an earlier-recorded event for a day only
  fills what is empty. Nothing is taken unless the watch is linked: only the event id, type and time are kept.
- Only `garmin` gives heart rate, SpO2, breathing and sleep. Any other source gives steps alone (BR-05).
- `last_synced_at` is when data arrived. After 12 hours without it, one `sync_nudge` per gap goes to `outbox` as
  test mode; after 24 hours, a data-gap task. A watch that is not linked has neither, and shows on Today.
- Connect and disconnect only record the link status (test mode).

## Simulator and scenarios
- Simulated patients are in the demo team "Simulator (demo)" only, flagged `is_simulated`; a trigger (`0011`)
  refuses them in any other kind of team. They have no sign-in. Cast and stories: `src/simulator/cast.ts`.
- History is posted to the signed webhook. A patient's `onboarded_at` is set after their history is loaded, so the
  engine never judges half of it.
- The scenario library is `e2e/scenario-library.ts`: each states its expected result, and every alert rule is in at
  least one. `e2e/scenario-reporter.ts` stores each run; only a platform admin can read it.

## System health and failed messages
- The platform admin reads no clinical table. `rpm_platform_status()` returns counts and times, and
  `rpm_failed_messages()` patient code, channel, time and attempts only: a message's text, kind and recipient say
  how serious an alert was. Both, and `rpm_retry_message()`, check the role in the database.
- Retry passes the message through the adapter again, which only records it: it becomes `test_mode`, never sent,
  and the retry is audited. With no provider connected, nothing marks a message `failed` by itself.
- `private.check_heartbeat` (`pg_cron`, every minute) records one `engine_alarms` row for a 2 minute gap (BR-98),
  in test mode: nobody is told. It runs in the engine's own database, so it cannot report a stopped database or
  scheduler. Before the pilot an outside monitor must watch the heartbeat and tell the dev team.
- Not built: webhook region check (FEAT-16 4), break-glass request.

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
| A-08 | OQ-34: rota days are checked 09:00 to 09:00; a shift can start and end at any time. Staff accounts are not by invitation: see "Staff accounts". |
| A-09 | OQ-18: no undo of check-ins, acknowledgements or resolutions in the POC. |
| A-10 | No staff invitations or emails: the clinic admin sets an initial password and passes it on. |

## Fitness watches through ROOK (supersedes the "no ROOK account" notes above)

- Any fitness watch may be connected. Screens say "fitness watch"; stored keys such as `garmin_phone` are unchanged.
- With `ROOK_CLIENT_UUID` and `ROOK_SECRET_KEY` set, connect offers the ROOK App (watch app → Health Connect →
  ROOK App) and Garmin's own sign-in; disconnect calls ROOK's `revoke_auth`. ROOK's user id is the patient's record id (ROOK
  refuses the hyphen in a patient code).
- The webhook takes ROOK documents (`X-ROOK-HASH`, `ROOK_SIGNING_KEY`) and still takes the simulator's events.
- ROOK's hash covers client id, user id and time, **not the body**: the webhook address must be HTTPS.
- `sleep_summary` and `physical_summary` are read; other documents are acknowledged and dropped.
- The patient's Home shows "From your watch" (today, last night's sleep and yesterday's activity total), asked from ROOK every minute. It is display only: nothing
  is stored, and no alert rule or baseline reads it. This goes further than BR-05's "activity trends only".
- BR-05 is unchanged: only Garmin feeds heart rate, SpO2, breathing and sleep. Other brands feed steps. Their
  whole summary is stored, and `npm run watch:report -- <patient code>` lists what arrived, for the brand test.
- Differs from the PRD, which keeps the ROOK App out unless a brand passes the test. It is free in the sandbox
  only; in production it is a paid add-on.
- Not verified against a live ROOK account: field names come from ROOK's public sample datasets and docs.
