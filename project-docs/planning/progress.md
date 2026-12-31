# Progress

| Stage | State | Note |
|---|---|---|
| 00 preflight | done | Node 22, env set, origin set |
| 01 UI | done | Screens exist for every role. Missing staff patient page: phase 2 |
| 02 SDD + TSD | done | `project-docs/architecture` |
| 03 DB | per phase | Each phase adds its tables, RLS and seed |
| 04 phases and specs | done | `phases.md`, `specs/` |
| 05 implement | done | Phases 1-7 |
| 06 QA | done | `project-docs/qa/stage-06-qa-report.md`; 7 items flagged. Not committed |
| 07 test and build | done | Lint, types, build pass; 174 e2e tests and 23 scenarios passed |

Already built before this run: patient module (sign-up, sign-in, setup, check-in, home, progress, profile).

## Phases
- [x] 1 Foundation
- [x] 2 Patients
- [x] 3 Alert engine
  - [x] Alert rules and check-in alerts (feature/alert-rules)
  - [x] Personal baseline (feature/baseline)
- [x] 4 Alert workflow
  - [x] Escalation and notifications (feature/escalation)
  - [x] Acknowledge, handover and resolve (feature/alerts)
  - [x] Dashboard and task list (feature/dashboard)
  - [x] Thresholds
- [x] 5 Watch data
- [x] 6 Simulator and platform admin
  - [x] Simulator and scenario tests (feature/simulator)
  - [x] System health and failed messages (feature/system-health)
- [x] 7 Clinic admin
  - [x] Team: staff accounts, admin sign-up, deactivation (feature/team)
  - [x] On-call rota and public holidays (feature/on-call)
  - [x] Audit log view (feature/audit-log)

## Phase 2 notes
- The checklist leaves out kit, loan form and day-3 call: FEAT-10 puts them before the pilot.
- Sign-up links are written to `rpm_outbox` as `test_mode`. Nothing is sent.
- "Finish setup" needs first watch data (BR-69). Watch data arrives only from phase 5, so until then a new
  patient stays "Setting up".
- Alerts are listed on the patient page; the step-by-step history waits for phase 4.

## Phase 3 notes (alert rules)
- Thresholds in `src/utils/thresholds.ts` are unsigned placeholders (BR-20). A change needs a new version and `npm run db:seed`; a database without a version refuses check-ins.
- Red flag: breathing "much worse". Critical entered SpO2: below 88. Watch: SpO2 below 90, resting heart rate above 100, breathing rate above 22, 2 days in a row, looking back 7 days.
- Rules run as database functions: check-in rules in the same transaction as the check-in, watch rules and tasks every 30 seconds (`pg_cron`).
- An urgent check-in opens its own Urgent alert and also raises any open Review alert to Urgent (BR-07, BR-19).
- Watch values are daily only, so the BR-09 window is 2 days, with a symptom reported in those days or the day after.
- Watch rules and tasks cover patients whose setup is finished. Tasks cannot be closed yet (phase 4).
- Not built here: baseline rules (FEAT-02 6, BR-22-28), nudges (BR-13, BR-18), notifications, dashboards and alert page. Nurse and doctor Today and Alert screens still show sample data.
- `patient_thresholds` is read by the engine; the doctor's screen that writes it comes later.

## Phase 3 notes (personal baseline)
- Thresholds version 2 (unsigned placeholders). "Far" is more than 3 times the patient's usual spread (median distance from the median, floors: SpO2 1, heart rate 3, breathing 1, sleep 30 min), 2 days in a row, one direction each. Always Review.
- A measurement's baseline needs 14 days of watch history and 10 of the last 14 days with a value; it is the median of the last 14 usable days, and switches off again if either fails (OQ-32).
- Alerts carry `first_window_start` and `outcome`. The resolve module must set `outcome = 'false_alarm'` for "false alarm or device problem".
- Excluded days cannot be removed yet (OQ-18). One exclusion covers 31 days at most.
- Not built here: doctor-entered starting baseline (BR-29, thresholds module). Patient screens still use their own display placeholder for "usual range".

## Phase 4 notes (escalation and notifications)
- Runs in the database: the first step goes when an alert opens or becomes Urgent, the rest on the 30-second tick. Only `open` alerts escalate, so acknowledge and resolve only need to change the status.
- Urgent: nurses at once, doctors at 10 minutes, on-call at 30; demo teams 1 and 3 minutes (our reading of "1/2/3-minute steps": confirm). Review: nurses in working hours, doctors from the next 11 am on a working day (OQ-14).
- Everyone active in that role in the care team is told (OQ-12). On-call is one test shift for `doctor@clinic.example` (`npm run db:seed`).
- WhatsApp, SMS and email are `test_mode` rows from one adapter (`private.send_message`); nothing is sent. Links are relative paths to the patient page: a provider needs the app's address added, and the link should move to the alert page when that is built.
- In-app notices show on nurse and doctor screens and refresh every 10 seconds. Reading one is not an acknowledgement.
- An urgent check-in raises an open Review alert instead of opening a second one. A later urgent check-in, with no Review alert left, opens its own.
- `rpm_public_holidays` is empty until its screen (or an insert) fills it.
- Alerts already open when the migration ran were escalated by the next tick.
- Not built here: WhatsApp Acknowledge button, nudges, failed-message page (BR-42), 60-minute reminder, on-call and holiday screens. Nurse Today still shows its sample "New Urgent alert" banner until the dashboard module.

## Phase 4 notes (acknowledge, handover and resolve)
- Alert page for nurse and doctor at `/nurse/alert/[id]` and `/doctor/alert/[id]`, reached from the patient page and
  the in-app notices. Its sample screens are gone. Migrations `0020` and `0021`.
- A repeat red-flag check-in on an acknowledged alert keeps the owner and tells the owner again: see the SDD.
- Not built: WhatsApp Acknowledge (no credentials), live refresh of the alert page, undo or reopen (OQ-18), closing
  tasks.

## Phase 4 notes (dashboard and task list)
- Nurse and doctor Today are one screen on real data: open and acknowledged alerts (Urgent first, then unacknowledged,
  then oldest), counts, task list, response figures, and a banner for alerts that arrive while it is open. It reads
  `GET /api/staff/today` every 10 seconds, which is not activity (BR-78). The sample banner and sample data are gone.
- Migration `0022_dashboard`: tasks now close themselves when watch data or a check-in arrives (no manual close), and
  `rpm_team_metrics()` gives the figures under row-level security, without simulated patients.
- Figures are per care team and over all time. Time runs from when the alert opened (BR-54), also for one later
  raised to Urgent. The demo team's hand-made test patients are not flagged as simulated, so they count.
- The patient page says whether clinic default or patient-specific limits apply (FEAT-06 9).
- The doctor's sample "waiting for your review" list is removed. The limits screen was wired in the thresholds module.

## Phase 4 notes (thresholds)
- Limits screen: `/doctor/patients/[id]/limits`, from the patient page. The sample `/doctor/limits` screen and
  `DOCTOR_PATH.LIMITS` (with its smoke test) are removed; `e2e/thresholds.spec.ts` covers the new one.
- A doctor can override the watch limits, the patient-entered critical SpO2 and the "far from usual" rules. A limit
  against the usual is in the measurement's own units; days are 2 to 7. Red-flag answers cannot be overridden.
  The allowed ranges are unsigned placeholders, written in `LIMIT_RULES`/`BASELINE_MEASURES` and migration `0024`.
- Changes are kept in `rpm_threshold_changes` with the reason, read by the care team. The audit log records who,
  when, which rule and "reason recorded", not the reason's text, because admins read it and see no clinical data.
  FEAT-09 3 asks for "why" for the clinic admin: confirm.
- Alerts already open are not changed (OQ-20). New limits apply from the next check-in or 30-second tick, and can
  raise alerts on readings of the last 7 days.
- Starting baseline: a whole number with "how it was measured". It stands in, with the smallest spread, until the
  patient has had 14 days of history and 10 values; baseline rules run against it. It can be replaced, not removed.
- Migrations `0023_thresholds` and `0024_thresholds_engine` are applied.

## Phase 5 notes (watch data)
- Webhook `POST /api/webhooks/rook`, signed with `ROOK_WEBHOOK_SECRET` (set your own in every environment; empty refuses all). There is no ROOK account: the signature and event shape are ours, see "Watch data" in the SDD.
- Connect and disconnect are test mode and say so. A patient shows "Linked" with no Garmin account behind it.
- Any source but `garmin` gives steps only (our reading of BR-05 until the brand test).
- The 12-hour nudge is a `test_mode` row in `rpm_outbox`; the 12 hours are written in migration `0026`, not in the thresholds file. Applying it nudged already-silent linked patients.
- A data-gap task now closes when the watch is unlinked; Today lists monitored patients who are "Not linked".
- Migrations `0025_lush_dust` and `0026_watch_data` are applied.
- Not built: real ROOK authorisation and revoke call (FEAT-01 12), extra check-in nudge on a watch alert (BR-18), sending the nudge.

## Phase 6 notes (simulator and scenario tests)
- `npm run db:simulate` adds 20 invented patients (`SIM-01` to `SIM-20`) to their own demo team, "Simulator (demo)",
  with the sign-ins `sim-nurse@clinic.example` and `sim-doctor@clinic.example` (seed password). Watch data goes to
  the running app's webhook (`SIMULATOR_URL`, else `NEXT_PUBLIC_APP_URL`). It only adds, and can be run again.
- It shows one Review alert (SIM-15), a data-gap task (SIM-17), a missed check-ins task (SIM-18), one baseline still
  building (SIM-19) and one "Not linked" (SIM-20). Nothing is added to the other teams' screens.
- History does not grow by itself. After a day without a re-run the simulator team shows data gaps, and after two,
  missed check-ins. Run it again before a demo.
- Live demo: `npm run db:simulate -- red-flag` (SIM-01) or `-- flare-up` (SIM-15). The on-call step goes to the test
  on-call account, `doctor@clinic.example`, who is told but cannot open another team's alert.
- Scenarios: `npm run test:scenarios` (also part of `npm run test:e2e`). Each run is stored in
  `rpm_scenario_runs` and `rpm_scenario_results` with the newest migration and threshold version, for the platform
  admin screen. Migrations `0027` and `0028` are applied.
- Not built: CI, so "on every change" means running the tests before a merge. No captured ROOK payloads: the message
  shape is ours. Simulated check-ins are saved straight to the database (same rules), not through the patient
  endpoint, as simulated patients have no sign-in. Nothing is sent to WhatsApp test numbers.
- The demo steps are 1 and 3 minutes (our reading of "1/2/3-minute steps": still to confirm).

## Phase 6 notes (system health and failed messages)
- Status screen and scenario results are on real data; the platform sample data and the sample "Emergency access"
  form are gone. ROOK, WhatsApp, SMS and email show test mode. Migrations `0029` and `0030` are applied.
- Failed messages show patient code, channel, time and attempts. Retry records the message again in test mode.
  With no provider, no message fails by itself: tests arrange one.
- A 2 minute heartbeat gap is recorded in `rpm_engine_alarms`; the dev team is **not** told (BR-98 is only partly
  met). An outside monitor and a provider are needed before the pilot.
- Scenarios are run with `npm run test:scenarios`, not from the screen.
- Not built: webhook region check (FEAT-16 4), break-glass.

## Phase 7 notes (team)
- Developer's decisions replace the invitations: see "Staff accounts" in the SDD. Staff self sign-up was removed.
- Not built: password change or reset, reactivating, adding care teams,
  deactivating an admin.
- `e2e/team.spec.ts` leaves its accounts as deactivated staff rows with no sign-in (audit records are
  append-only).

## Phase 7 notes (on-call rota and holidays)
- The clinic admin adds and removes shifts (any active nurse or doctor, India time, 366 days at most, no overlap
  for one person) and holidays (today or later). No editing: remove and add again. Changes are audited.
- The screen checks the next 14 days, 09:00 to 09:00 (OQ-34), for any time with nobody on call.
- The seeded test shift of `doctor@clinic.example` runs to 2100, so no gap shows until it is removed. Scenario
  and escalation tests expect it. `npm run db:seed` restores it only when the rota table is empty.
- No holidays are loaded: which calendar applies is open (OQ-14). Review escalation reads the list live.
- Nobody on call at minute 30 is still open (OQ-07): the step is retried until someone is on the rota.
- Migrations `0031_light_king_bedlam` and `0032_on_call_admin_access` are applied.

## Phase 7 notes (audit log view)
- The clinic admin sees the whole log, newest first, 50 to a page, or every entry for one patient code. Colleagues
  named by id in an entry are shown by name. No migration: the admin-only read policy was already there.
- It lists staff views and actions. A patient's own check-ins and changes are not written to the audit log.
- The sample access request and the CSV button are gone. Break-glass is before the pilot, and the screen says so.
- Phase 7 spec items not built, by earlier decision: invitations and resend (see "Staff accounts" in the SDD).

## Screens with non-real data
- All patients and readings are invented (BR-90). No screen reads `src/utils/mock-data` for data: the start page
  takes only its list of roles and links from `start.ts`.
- Patient Home and Progress: "usual range" is the stored baseline staff see (see "Database data" below).
- Patient screens show no email button when the care team has no clinic email.
- Watch connection, messages and ROOK are test mode (see the phase 5 and 6 notes).

## Removed at the developer's request (restore before real patients or any public access)
- [ ] Staff MFA (BR-77): sign-in is email and password only (migration `0019_staff_password_access`).
- [ ] Protection of admin sign-up: no setup code or attempt limit, so anyone who can reach `/staff/sign-up` can
  make an admin account.
- Details and how to restore: "Removed protections" in the SDD. `ADMIN_SIGNUP_CODE` is no longer read.

## Email only (feature/email-only)
- Mobile numbers are gone from every screen and form. Patients sign up and in with email and password; only for an
  email staff have added. Messages are email, test mode. See "Email only" in the SDD.
- Migrations `0034_email_only` and `0035_email_only_access` are applied to the shared database. Code from before this
  branch no longer works against it (`rpm_add_patient` and `rpm_is_signed_up` changed).
- Demo patients are `p-0036@patients.example` to `p-0041@patients.example`; a test sign-up uses `SEED_USER_PASSWORD`.
- Other patients added earlier have no email: staff add it on the patient page.
- Not verified: the email address itself (no message is sent), so whoever knows it can claim the record.
- Signing out: Back now ends on the sign-in page, for every role and after the idle sign-out.

## Notification bell (feature/notifications)
- A bell with the unread count for every role, replacing the nurse and doctor alert banner. See "Notifications" in the SDD.
- Migrations `0036_lonely_mongoose` (`rpm_notice_reads`) and `0037_notice_reads_access` are applied to the shared database.
- `/api/staff/notifications` is now `/api/notifications`.
- Urgent alerts now show as a red count on the bell, not a banner across the screen: confirm this is enough for BR-32.

## Known issues
- Flagged by stage 06 QA (see the report): no staff password reset, open admin sign-up, demo nurse `nurse@clinic.example` showing as deactivated.
- Fixed earlier: the idle sign-out that lost `?session=idle` in the production build; sign-out now loads the
  full page (all 163 tests then passed).

## Database data (feature/database-data)
- Every screen reads readings, usual ranges and figures from stored rows; empty ones say "No data found". See
  "Data from the database" in the SDD.
- Clinic hours, escalation and reminder timings and form choices are in `rpm_clinic_settings` and
  `rpm_lookup_options`, read by both the screens and the engine. Values unchanged.
- Migrations `0038_tan_hellcat` and `0039_clinic_settings_engine` are applied to the shared database.
- Readings on screen for the demo patients (P-0036 to P-0041) were written by `npm run db:seed`, and those of the
  "Simulator (demo)" team by `npm run db:simulate`. All are invented (BR-90).
- A new patient has no usual range until 10 of 14 days have watch data (OQ-35 still open).
- Empty lists (queue sections, audit search, patient search) say "No data found" instead of their own sentences.
- Not built: a screen to edit the clinic settings or choices. Patient list pagination is not on this branch.
