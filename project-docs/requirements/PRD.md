# PRD — RPM Dashboard POC (COPD remote patient monitoring)

Version: 0.3 (draft) · Date: 29 December 2026 · Client sign-off: 

Source: grilling session of 16 December 2026, confirmed by the product owner. The full decision record is in the project as `claude/rpm-poc-decision-record.md`. Version 0.2 adds the product owner's decisions from the screen reviews of 17–21 December 2026. The screens are in the design canvas "RPM screens v2 · simple".

### Changes in v0.3
- **Patient sign-up is separate from sign-in.** A new patient signs up once and goes through setup. A returning patient signs in and lands on Home (FEAT-11, Flows 1 and 17a, BR-101).
- **Consent is asked once, at sign-up.** Signing in never asks again. Profile shows the notice to read (FEAT-13, BR-102).
- **Patients can connect and disconnect Garmin at any time**, during setup and afterwards from Home, Check-in and Profile (FEAT-01, FEAT-18, Flow 10a, BR-103).
- **The 8-week plan is removed:** the week-8 deliverables, week numbers and week-based due dates. The cut line keeps the same scope under "POC (must have)".
- **New open questions** in OQ-36.

### Changes in v0.2
- **English only.** Hindi is dropped from every screen, message, nudge and the printed guide (BR-62, BR-70). OQ-23 is partly answered.
- **Patients sign in with a phone code** (confirmed). Staff keep email, password and a login code.
- **Patients enter their own details and health information** in a 4-step setup after their first sign-in (from v0.3, after sign-up): Consent, Your details, Your health, Link watch. New FEAT-17 and BR-99.
- **What patients see after sign-in:** Home, My progress and Profile. New FEAT-18 and BR-100. OQ-19 is answered; follow-ups are in OQ-35.
- **Staff sign-up by invitation** from the clinic admin, and a role home after sign-in (FEAT-11, FEAT-12). To confirm in OQ-34.
- **Flows rewritten to match the simpler v2 screens:** Flow 1 updated; Flows 15–17 added.
- **Screen details still to decide** are collected in OQ-34 and OQ-35.

---

## 1. Problem and goals

### 1.1 Problem

Between clinic visits, care teams cannot see how their COPD patients are doing at home. Early signs that a patient is getting worse build up over days: lower overnight SpO2, a higher resting heart rate, less activity, broken sleep and worse breathlessness. These signs appear at home, where nobody on the care team sees them.

Many patients already wear fitness watches that record some of these signs. Patients can also report how they feel each day. Neither reaches the care team today, and nobody is set up to act on it.

### 1.2 Business goals of the POC

1. **Prove the care-team workflow end to end:** watch readings and patient check-ins → checked against limits → alert at the right level → escalation → acknowledge → resolve → audit trail.
2. **Be pilot-ready at the end of the POC**, so that a 5–10 patient COPD pilot can start as soon as a clinical partner commits and signs off the default thresholds.
3. **Produce the evidence a clinical partner will ask for first:** time to acknowledge, and the false-alarm rate for each rule.
4. **Keep the system of record in India** and meet India's DPDP rules from the start.
5. **Build as medical device software from day 1**, so that the work can be reused for a later regulatory filing.

The POC does **not** aim to prove that Indian watch brands (boAt, Noise, Fire-Boltt) work. That is a later goal, and the brands are tested once, early in the POC.

### 1.3 Delivery phases (cut line)

| Phase | What it includes |
|---|---|
| **POC (must have)** | ROOK receiver; alert engine with the three alert levels, escalation, acknowledge and resolve; nurse/doctor dashboard; patient check-in web app; simulator with scenario tests; staff email + password + MFA login; patient login code (test numbers); access rules on every table, and the audit log; simple consent screens; team Garmin data; Indian-brand test report |
| **Before the pilot (after the POC)** | Break-glass screens; full deletion and grievance flow; live DLT SMS and WhatsApp templates; voice call for the on-call step; backup and restore drill; final pilot paperwork (including the onboarding kit, loan form and day-3 call) |
| **To confirm** | Items not named in the cut line (see OQ-15): medicines log; manual vitals other than SpO2; the doctor's per-patient threshold screen; the on-call rota screen; clinic admin screens for staff and teams, staff invitations and staff deactivation; system health (heartbeat alarm, failed-messages page); patient details and health screens (FEAT-17); patient Home, My progress and Profile (FEAT-18) |

Phase for each feature:

| Feature | Phase |
|---|---|
| FEAT-01 Watch connection and data intake | POC |
| FEAT-02 Alert rules and levels | POC |
| FEAT-03 Personal baseline | POC |
| FEAT-04 Escalation and notifications | POC with test numbers; live DLT SMS, WhatsApp templates and voice call before the pilot |
| FEAT-05 Acknowledge, handover and resolve | POC |
| FEAT-06 Dashboard and patient page | POC |
| FEAT-07 Daily check-in | POC; wording signed off in the clinician sign-off pack before the pilot |
| FEAT-08 Manual vitals and medicines | Manual SpO2: POC. Other vitals and medicines log: to confirm |
| FEAT-09 Thresholds | Versioned clinic defaults: POC. Doctor's per-patient screen: to confirm |
| FEAT-10 Patient onboarding and watch loan | Creating a patient and linking Garmin: POC. Pilot kit, loan form, day-3 call and end-of-pilot steps: before the pilot |
| FEAT-11 Login and sessions | POC |
| FEAT-12 Care teams, access and audit | Access rules and audit log: POC. Break-glass screens: before the pilot. Staff and team screens, and deactivation: to confirm |
| FEAT-13 Consent and privacy | Simple consent screens: POC. Full deletion and grievance flow: before the pilot |
| FEAT-14 On-call rota | Test account: POC. Rota screen: to confirm |
| FEAT-15 Simulator and scenario tests | POC |
| FEAT-16 System health and failed messages | To confirm |
| FEAT-17 Patient details and health information | To confirm (OQ-15) |
| FEAT-18 Patient Home, My progress and Profile | To confirm (OQ-15) |

### 1.4 Pilot success targets (draft, for the clinical partner to agree)

- Urgent alerts acknowledged within 10 minutes in 90% of cases.
- False alarms under 30% for each rule.

### 1.5 Key risks

1. **Scope:** a lot for 2–3 developers. The cut line above controls it.
2. **No clinical partner yet:** thresholds, night cover and ethics approval all depend on one.
3. **Regulatory timing:** if CDSCO permission is needed on top of ethics approval, the pilot could slip by months.
4. **Quiet patients:** Urgent alerts depend on patients checking in. No alerts does not mean the patient is well.
5. **Wrist SpO2 noise:** watch SpO2 is not medical grade. False alarms erode clinicians' trust.
6. **Data gaps:** watches upload only now and then, and phones may stop background apps.
7. **Single data supplier:** everything depends on ROOK, and going direct to Garmin may not be possible.
8. **On-call at night:** WhatsApp or SMS may not wake anyone until the voice call is added before the pilot.

---

## 2. User roles

### 2.1 Terms used in this PRD

| Term | Meaning |
|---|---|
| **Care team** | A group of nurses and doctors in a clinic. Each patient belongs to exactly one care team |
| **Demo care team** | A separate care team that holds only simulated patients |
| **Patient code** | The short code that identifies a patient in messages and admin screens, for example P-0042 |
| **Check-in** | The patient's short daily questionnaire in the patient web app |
| **Nudge** | A WhatsApp message to a patient asking them to do something (check in, or sync their watch). It never contains clinical content |
| **Alert** | Something that needs a staff member's attention. It has a level and a status |
| **Alert levels** | **Urgent**, **Review**, **Data gap** |
| **Alert statuses** | **Open** → **Acknowledged** → **Resolved** |
| **Owner** | The staff member who acknowledged an alert, or who was handed it |
| **Handover** | Moving ownership of an alert to another staff member |
| **Outcome** | The reason chosen when resolving an alert |
| **Nurse task list** | The list of tasks for the care team, for example "no data for 24 hours" or "missed check-ins" |
| **Link status** | **Linked** or **Not linked**: whether the patient's Garmin account is connected through ROOK |
| **Baseline status** | **Baseline building: X of 14** or active |
| **Clinic defaults** | The default COPD thresholds for a clinic, the values the clinician signs off |
| **Clinician sign-off pack** | The document of default thresholds, windows, red flags and wording that a clinician reviews and signs before the pilot |
| **On-call rota** | The schedule of which nurse or doctor is on call at a given time |
| **Break-glass access** | Time-limited, approved access to clinical data for a platform admin |
| **Outside-services list** | The list of every outside service that receives data, what it receives and why |
| **Sign-up** | The patient's one-time first entry with a login code, which starts setup |
| **Setup** | The patient's 4 steps after sign-up, done at the clinic with the nurse: Consent, Your details, Your health, Link watch |
| **Usual range** | The words patient screens use for the patient's baseline |
| **Home, My progress, Profile** | The patient screens after sign-in, next to Check-in |
| **Today** | The nurse's and doctor's home screen: the dashboard of open alerts and the nurse task list |
| **Invitation** | A clinic admin's email to a new staff member, carrying their role and care team |

### 2.2 Roles

| Role | Can | Cannot |
|---|---|---|
| **Patient** | Sign up once, then sign in with a phone login code; complete setup; enter and update their own details and health information; do check-ins; enter manual vitals; see only their own data on Home and My progress; give and withdraw consent; ask for deletion; connect and disconnect their own Garmin account at any time; choose their daily nudge time | See any other patient; see staff screens; change thresholds |
| **Family member** (no account) | Help the patient do a check-in on the patient's phone, with the "filled in by family member" tick; be recorded as the patient's helper (name, relationship, phone) so the nurse can call them | Have their own login. There are no caregiver accounts in the POC |
| **Nurse** | See their care team's patients; acknowledge, hand over and resolve alerts; add notes; work the nurse task list; onboard patients; start the Garmin link; mark days "exclude from baseline" | See patients of other care teams; change thresholds; approve break-glass |
| **Doctor** | Everything a nurse can do, plus change a patient's thresholds (with a reason, audited) and enter a starting baseline (audited) | See patients of other care teams; approve break-glass |
| **On-call** (a place on the rota, not a role) | Receive Urgent alerts at the 30-minute step while on call, and act on them as a nurse or doctor | Nothing beyond their own role. In the POC, on-call is a test account |
| **Clinic admin** | Invite and manage staff, care teams and the on-call rota; see patient codes; approve break-glass requests; see the break-glass log | See clinical data (readings, symptoms, alerts' clinical content, notes) |
| **Platform admin** (dev team) | See system health, failed messages and the heartbeat; see patient codes; request break-glass access | See clinical data without an approved break-glass grant |

---

## 3. Features

### FEAT-01 Watch connection and data intake

Phase: POC.

1. As a nurse, I want to start a patient's Garmin link from the patient page, so that the patient can approve data sharing during onboarding.
2. As a patient, I want to sign in to my own Garmin account and approve access myself, so that my watch data reaches my care team only with my permission.
3. As a nurse, I want the patient page to show "Linked" as soon as the approval works, so that I know the link succeeded.
4. As a nurse, I want to see the patient's first watch data arrive before they leave the onboarding visit, so that I know the watch, phone and link all work together.
5. As a nurse, I want the dashboard to show "Not linked" when a patient's Garmin link is revoked, so that I don't mistake a broken link for a flat battery.
6. As a nurse, I want to see each patient's last watch data time, so that I can spot gaps early.
7. As a doctor, I want the patient's Garmin daily summary values (resting heart rate, overnight SpO2, sleep, breathing rate) and activity stored against the patient, so that charts and rules use the same agreed values.
8. As a nurse, I want data that arrives late to be placed at the time it was recorded, so that charts and rules show what actually happened.
9. As a nurse, I want a reading that arrives twice to count only once, so that duplicates don't create false alerts or skew the baseline.
10. As a platform admin, I want readings accepted only after checking they really came from ROOK, so that nobody can inject fake readings.
11. As a patient, I want to be able to revoke the link from my Garmin account, so that I stay in control of my data.
12. As a clinic admin, I want ROOK access revoked when a patient's pilot participation ends, so that no more data flows after they leave.
13. As the product owner, I want the Indian-brand test to record which data types (steps, heart rate, SpO2, sleep) arrive from one model each of boAt, Noise and Fire-Boltt, so that we know which brands could feed alerts later.
14. As a doctor, I want data from a brand that only sends steps to be used only for activity trends, never for heart rate or SpO2 alerts, so that alerts rest only on data that supports them.
15. As a team member wearing a test Garmin, I want my real data to flow through the same path as a patient's, so that the team can see real sync delays, gaps and false alarms before the pilot.
16. As the product owner, I want real ROOK payloads captured from team members' watches, so that the simulator sends exactly what ROOK sends.
17. As a patient, I want to connect or disconnect my Garmin account from the app at any time, so that I decide when my watch data is shared. (BR-103)

### FEAT-02 Alert rules and levels

Phase: POC.

1. As a nurse, I want an **Urgent** alert when a patient reports a red-flag symptom in a check-in, so that I can act straight away.
2. As a nurse, I want an **Urgent** alert when a patient enters a manual SpO2 below the critical limit, so that a dangerous reading is never missed.
3. As a doctor, I want low watch SpO2 to become **Urgent** only when it lasts long enough *and* the patient has reported a symptom, so that noisy wrist readings alone never page anyone.
4. As a doctor, I want watch data alone never to raise an **Urgent** alert, so that clinicians aren't woken at night by sensor noise.
5. As a nurse, I want a **Review** alert when a watch measurement stays outside its fixed limit over the agreed window (for example most of one night, or 2 days in a row), so that I see sustained changes.
6. As a nurse, I want a **Review** alert when a watch measurement stays far from the patient's own baseline over the agreed window, so that I see changes that matter for *this* patient.
7. As a doctor, I want a single watch reading never to fire an alert, so that one bad night's sensor reading doesn't create work.
8. As a patient, I want a WhatsApp nudge to sync my watch if no data has arrived for 12 hours, so that I can fix it myself.
9. As a nurse, I want a **Data gap** task on the nurse task list if no data has arrived for 24 hours, so that I can call the patient.
10. As a doctor, I want **Data gap** alerts never to page a clinician, so that a flat battery never wakes anyone.
11. As a nurse, I want a new breach of the same rule for the same patient to update the open alert, not create a new one, so that my list isn't flooded with repeats.
12. As a nurse, I want a task on the nurse task list when a patient misses check-ins two days in a row, so that I can follow up.
13. As a nurse, I want a patient with an open **Review** alert from watch data to get an extra nudge to check in now, so that their own report can confirm or rule out a problem.
14. As a nurse, I want a patient's check-in answers to raise an open **Review** alert to **Urgent** when they match the Urgent rules, so that a real flare-up is escalated quickly.
15. As a nurse, I want each alert to show the rule that fired, the level, the values and time window involved, and whether a clinic default or a patient-specific threshold applied, so that I understand why it fired.
16. As a clinician, I want every limit, window and red flag to come from the signed-off clinician sign-off pack, so that the system uses values I agreed.
17. As the product owner, I want every alert rule to have at least one scenario with expected results, so that every rule is tested and traceable.
18. As a nurse, I want simulated patients' alerts to stay in the demo care team, so that they never mix with real patients' alerts.

### FEAT-03 Personal baseline

Phase: POC.

1. As a doctor, I want each patient's baseline built from their Garmin daily summary values (resting heart rate, overnight SpO2, sleep, breathing rate), not single readings, so that it reflects their normal days.
2. As a nurse, I want a new patient to show "Baseline building: X of 14" for their first two weeks, so that I know baseline rules aren't active yet.
3. As a doctor, I want only fixed limits to apply during days 0–14, so that a new patient is still covered before their baseline exists.
4. As a doctor, I want the baseline to switch on only once there are at least 10 valid days out of 14, so that patchy data doesn't produce a misleading baseline.
5. As a doctor, I want "far from baseline" measured against the patient's own usual spread, not one fixed number for everyone, so that naturally variable patients don't alert constantly.
6. As a doctor, I want days with an open alert for a measurement left out of that measurement's baseline, so that a slow flare-up never becomes the patient's new normal.
7. As a nurse, I want days resolved as "false alarm or device problem" allowed back into the baseline, so that a sensor glitch doesn't punch holes in it.
8. As a nurse, I want to mark days "exclude from baseline" (for example a known illness or a hospital stay), so that unusual days don't distort the baseline.
9. As a doctor, I want a measurement's baseline frozen while an alert for it is open, so that the alert doesn't quietly cancel itself.
10. As a doctor, I want to enter a starting baseline (for example a stable SpO2 measured in clinic), so that a patient doesn't have to wait 14 days.
11. As a clinic admin, I want every manually entered baseline audited, so that changes can be reviewed later.
12. As a nurse, I want each patient page to show a chart of every measurement with its baseline band, so that I can see why a Review alert fired.
13. As the product owner, I want baseline settings versioned, and every baseline value to record which days it came from, so that any alert can be explained later.
14. As a developer running the simulator, I want simulated patients to come with 30 days of history, so that baseline rules can be tested from day 1.

### FEAT-04 Escalation and notifications

Phase: POC, using test numbers. Live DLT SMS, live WhatsApp templates and the voice call for the on-call step come before the pilot.

1. As a nurse, I want to be notified the moment an **Urgent** alert opens, on WhatsApp, SMS, email and in-app, so that I see it wherever I am.
2. As a doctor, I want to be notified if an **Urgent** alert hasn't been acknowledged after 10 minutes, so that a missed alert still gets handled.
3. As the on-call nurse or doctor, I want to be notified if an **Urgent** alert hasn't been acknowledged after 30 minutes, at any hour, so that nights and weekends are covered.
4. As a nurse, I want **Review** alerts sent to me in-app plus one WhatsApp or email message, so that they get attention without the noise of an Urgent alert.
5. As a nurse, I want **Review** alerts raised outside working hours (9 am–6 pm, Monday to Friday; weekends and public holidays are not working hours) to wait until the next working day, so that they never disturb anyone off duty.
6. As a doctor, I want **Review** alerts still unacknowledged at 11 am on a working day to come to me, so that nothing sits unseen.
7. As a nurse, I want every WhatsApp, SMS and email about an alert to show only the patient code, never a name, phone number, reading or symptom, so that patient details never sit in messaging apps.
8. As a nurse, I want WhatsApp alerts to carry an Acknowledge button, so that I can stop the escalation in one tap.
9. As a nurse, I want SMS and email alerts to carry a link that opens the alert in the app after login, so that I can act from any channel.
10. As a nurse, I want an SMS if the WhatsApp message fails, so that a WhatsApp problem doesn't mean a missed alert.
11. As the on-call nurse or doctor, I want a voice call at the on-call step (before the pilot), so that a phone on silent still wakes me.
12. As a clinic admin, I want the on-call step to go to whoever is on the rota at that moment, so that the right person is called at any hour.
13. As a platform admin, I want messages that keep failing to move to a "failed" state and appear on the admin page, so that the team can fix delivery problems.
14. As a developer, I want the demo care team to use short escalation steps (1, 2 and 3 minutes) for live demos, so that escalation can be shown in a meeting.
15. As a clinic admin, I want those short demo steps blocked from being used on any real care team, so that a demo setting can never reach real patients.
16. As a patient, I want nudges (check-in, watch sync) to contain no clinical content, so that nothing private shows on my lock screen.
17. As the product owner, I want all WhatsApp messages sent from a dedicated business number that is never used in the normal WhatsApp app, so that the account stays in good standing.
18. As the product owner, I want the POC build to use test phone numbers and a WhatsApp test number, so that the build doesn't wait for DLT registration or Meta business verification.

### FEAT-05 Acknowledge, handover and resolve

Phase: POC.

1. As a nurse, I want to acknowledge an alert in the app, so that the escalation clock stops and others know I'm handling it.
2. As a nurse, I want to acknowledge an alert with the WhatsApp Acknowledge button, so that I can stop the clock without logging in at that moment.
3. As a clinic admin, I want WhatsApp acknowledgement accepted only from the staff member's registered phone number, so that nobody else can stop the clock.
4. As a nurse, I want the WhatsApp acknowledgement to show no patient details, so that clinical information stays in the app.
5. As a nurse, I want to log in to the web app to see the alert and resolve it, so that clinical work happens in one secure place.
6. As a nurse, I want the first acknowledgement to win when two of us acknowledge at once, so that ownership is never confused.
7. As a nurse, I want to see who owns an alert when someone else acknowledged it first, so that I don't duplicate work.
8. As an owner, I want to hand an alert to another staff member (for example nurse to doctor), so that the right person handles it.
9. As a clinic admin, I want every handover recorded in the audit trail, so that responsibility can be traced.
10. As an owner, I want to resolve an alert by choosing an outcome — called patient, no action needed; advised rescue medicine or self-management plan; asked to visit the clinic; sent to emergency care; false alarm or device problem; patient could not be reached — so that every alert ends with a recorded result.
11. As an owner, I want to add an optional note when resolving, so that I can record details the outcome list doesn't cover.
12. As an owner of an **Urgent** alert, I want a reminder if I haven't resolved it 60 minutes after acknowledging, so that it doesn't get forgotten.
13. As a doctor, I want that 60-minute reminder to go to the owner only, so that nobody else is re-paged.
14. As the product owner, I want the outcomes to feed the false-alarm rate for each rule, so that we can show which rules are useful.

### FEAT-06 Dashboard and patient page

Phase: POC.

1. As a nurse, I want a list of my care team's open alerts, sorted by level, so that I handle Urgent alerts first.
2. As a nurse, I want new alerts to appear on the dashboard with a banner without reloading, so that I see them as they happen.
3. As a nurse, I want a patient list showing each patient's last check-in time next to their last watch data time, so that I can see who has gone quiet.
4. As a nurse, I want the patient list to show link status ("Linked" / "Not linked") and baseline status ("Baseline building: X of 14"), so that I know whose data I can rely on.
5. As a nurse, I want a nurse task list for data gaps and missed check-ins, so that follow-up work is in one place.
6. As a nurse, I want a patient page showing recent check-ins, manual vitals, watch measurements with baseline bands, and alert history, so that I have the full picture before I call.
7. As a nurse, I want to see when a check-in was ticked "filled in by family member", so that I know who answered.
8. As a nurse, I want to mark days "exclude from baseline" from the patient page, so that I can handle illness or hospital stays.
9. As a doctor, I want to see whether a patient is on clinic defaults or patient-specific thresholds, so that I know which limits apply.
10. As the product owner, I want the dashboard to show time to acknowledge, so that we can measure response against the 10-minute target.
11. As the product owner, I want the dashboard to show the false-alarm rate for each rule, so that we can measure it against the 30% target.
12. As the product owner, I want simulated patients excluded from those metrics, so that pilot numbers reflect real patients only.
13. As a nurse, I want the dashboard to say "flags readings for clinician review" and never "detects", "diagnoses" or "predicts", so that it doesn't claim more than it does.
14. As a nurse in one care team, I want to see only my care team's patients, so that I see only the patients I'm responsible for.

### FEAT-07 Daily check-in

Phase: POC. The wording is signed off in the clinician sign-off pack before the pilot.

1. As a patient, I want a WhatsApp nudge at a time I choose each day, with a link to my check-in, so that I remember to do it.
2. As a patient, I want the link to open my check-in without a login code each day, so that it takes as little effort as possible.
3. As a patient, I want my session to last 30 days on my phone, so that I log in only about once a month or on a new phone.
4. As a patient, I want to land straight back on my check-in after logging in if my session had expired, so that I don't lose my place.
5. As a patient, I want every question in plain English, so that I understand it without help.
6. As a patient, I want at most six questions with big buttons that take under a minute, so that I can do it even when I'm breathless.
7. As a patient, I want questions about my breathlessness compared with usual (same, worse, much worse), changes in sputum colour or amount, using my rescue inhaler more than usual, and fever, so that I can report the signs that matter for COPD.
8. As a patient who owns a fingertip oximeter, I want to enter an SpO2 reading as an optional part of my check-in, so that my care team has a measured value.
9. As a patient, I want no free text to be required, with one optional note box, so that I can add something if I want to.
10. As a patient, I want to see "call 112/108" straight away if I report a severe symptom, so that I get emergency help without waiting for the care team.
11. As a patient, I want every screen to say "Not an emergency service - call 112/108", so that I never rely on the app in an emergency.
12. As a family member helping a patient, I want to tick "filled in by family member", so that the nurse knows who answered.
13. As a patient, I want an extra nudge to check in when my watch data looks unusual, so that my care team hears from me early.
14. As a patient, I want my check-in answers to stay in the web app and never be typed into WhatsApp, so that my symptoms don't pass through a messaging company.
15. As a clinician, I want the final question wording and the red-flag answers to come from the signed-off clinician sign-off pack, so that patients are asked what I agreed.
16. As a patient, I want a warning to appear as soon as I choose a red-flag answer such as "Much worse", before I send, so that I know I'll be told who to call.
17. As a patient, I want the call-112/108 screen to have Call 112 and Call 108 buttons and to tell me my care team has also been told, so that I act at once and don't wait for a call back.
18. As a patient, I want to see a summary of my answers and the time of my next check-in after I send, so that I know it was saved.

### FEAT-08 Manual vitals and medicines

Phase: manual SpO2 in the POC. Other manual vitals and the medicines log are to be confirmed (OQ-15, OQ-16, OQ-17).

1. As a patient, I want to enter a manual SpO2 reading, so that I can report a measured value from my own oximeter.
2. As a nurse, I want a manual SpO2 below the critical limit to open an **Urgent** alert, so that a dangerous measured value is acted on.
3. As a patient, I want to enter other manual vitals, so that my care team sees readings my watch doesn't take. (Which vitals: OQ-17.)
4. As a patient, I want to log my medicines, so that my care team knows what I'm taking. (What is logged: OQ-16.)
5. As a nurse, I want to see manual vitals and medicine logs on the patient page, so that they're part of the picture when I call.
6. As a nurse, I want manual entries clearly marked as entered by the patient (or by a family member), so that I know where a value came from.

### FEAT-09 Thresholds

Phase: versioned clinic defaults in the POC. The doctor's per-patient threshold screen is to be confirmed (OQ-15).

1. As a clinician, I want one set of clinic default COPD thresholds that I sign off before the pilot, so that every patient starts from agreed values.
2. As a doctor, I want to override a threshold for one patient, giving a reason, so that the limits fit that patient.
3. As a clinic admin, I want every threshold change audited with who, when and why, so that changes can be reviewed.
4. As a nurse, I want to see whether the clinic default or a patient-specific threshold applied to an alert, so that I understand it.
5. As the product owner, I want threshold settings versioned, so that every alert and test run can be tied to the version in force.
6. As a nurse, I want to be unable to change thresholds, so that only doctors set clinical limits.

### FEAT-10 Patient onboarding and watch loan

Phase: creating patients, patient codes and Garmin linking in the POC (needed for team members). The pilot kit, loan form, day-3 call and end-of-pilot steps come before the pilot.

1. As a nurse, I want to create a patient and have a patient code assigned, so that the patient can be identified without their name in messages.
2. As a nurse, I want an onboarding checklist for an in-person visit of about 40 minutes, so that every setup is done the same way.
3. As a nurse, I want the checklist to cover the following, so that nothing is missed:
   - consent screens
   - the patient's sign-up with a login code
   - the patient checking their details and filling in their health information (FEAT-17)
   - creating the patient's own Garmin account
   - pairing the watch
   - setting SpO2 to "During Sleep"
   - turning off battery optimisation for Garmin Connect
   - linking through ROOK
   - waiting for the first data
   - teaching three habits: the daily check-in, a charging routine, and when to call 112/108
4. As a nurse, I want to confirm that the patient's phone runs Garmin Connect before enrolling them, so that only eligible patients join.
5. As a patient without an email address, I want a family member's email used for my Garmin account with my written consent recorded, so that I can still take part.
6. As a nurse, I want the patient's choice of daily nudge time recorded at onboarding, so that reminders come when they suit the patient.
7. As a patient, I want a loaned watch, a charger, a printed one-page guide in English (charging, check-in, when to call 112/108) and the nurse's contact number, so that I have everything I need at home.
8. As the product owner, I want a one-page loan form covering return at the end, loss or damage, and the charger, so that loans are clear to everyone.
9. As a nurse, I want to call each patient on day 3, so that I catch data gaps, charging or comfort problems early.
10. As a clinic admin, I want every pilot patient to use the same watch model, so that thresholds and windows mean the same thing for everyone.
11. As a clinic admin, I want watches cleaned and reset between users, so that the next patient gets a clean device.
12. As a patient finishing the pilot, I want ROOK access revoked, the watch collected, and the choice of keeping or deleting my Garmin account, so that my participation ends cleanly.
13. As a nurse, I want to enter the patient's basic details when I add them (name, mobile, date of birth, care team, doctor, reminder time, loaned watch), so that the patient only has to check them.
14. As a nurse, I want a sign-up link sent to the patient's WhatsApp when I add them, so that they can sign up on their own phone during the visit.
15. As a nurse, I want the checklist to show, as it happens, the steps the patient finishes on their phone (signed up, consent, details and health, Garmin linked, first data), so that I don't have to keep asking.
16. As a nurse, I want "Finish setup" available only once every checklist item is done, so that no patient goes home half set up.

### FEAT-11 Login and sessions

Phase: POC.

1. As a patient, I want to log in with a code sent to my phone, so that I don't need a password.
2. As a patient, I want my login code sent on WhatsApp first and by SMS if that fails, so that it reaches me reliably. (Live from the pilot; test numbers before that.)
3. As a patient, I want a fresh login code required before I change consent, delete my data or change my phone number, so that someone else using my phone can't do those things.
4. As a nurse or doctor, I want to log in with email, password and a login code (MFA), so that patient data is protected.
5. As a clinic admin, I want staff sessions to end after 30 minutes idle, so that an unattended screen doesn't expose patient data.
6. As a developer, I want simulated patients and team members to log in with test phone numbers and fixed codes during the POC, so that the build doesn't depend on DLT.
7. As a patient on a new phone, I want to log in again with a code, so that my account moves with me safely.
8. As a new patient, I want a sign-up screen that takes me straight into setup, so that I finish it during the clinic visit.
9. As a staff member invited by a clinic admin, I want to accept the invitation by setting my name, my mobile number for alerts and a password, then my login code, so that my account is ready to receive alerts. (Invitation rules: OQ-34.)
10. As a staff member, I want to be told that the WhatsApp Acknowledge button works only from my registered mobile number, so that I register the phone I carry.
11. As a staff member, I want to land on my role's home after signing in (nurse and doctor: Today; clinic admin: Team; platform admin: System status), so that I start where my work is.
12. As a returning patient, I want signing in to take me to Home without repeating consent or setup, so that I get to my check-in quickly. (BR-101)

### FEAT-12 Care teams, access and audit

Phase: access rules and audit log in the POC. Break-glass screens come before the pilot. Staff and team screens, and staff deactivation, are to be confirmed (OQ-15).

1. As a clinic admin, I want to organise staff into care teams within the clinic, so that each team sees only its own patients.
2. As a clinic admin, I want each patient to belong to exactly one care team, so that responsibility is always clear.
3. As a nurse, I want access to my care team's patients only, so that other teams' patients stay private.
4. As the product owner, I want tests proving that a nurse from another team gets nothing back, so that the access rules are verified.
5. As a clinic admin, I want to manage staff, care teams and the on-call rota without seeing any clinical data, so that admin work doesn't expose patients.
6. As a platform admin, I want to operate the system seeing only patient codes, so that the dev team doesn't see clinical data by default.
7. As a platform admin, I want to request break-glass access with a written reason when I must look at a real patient's data to fix a problem, so that I can debug when necessary.
8. As a clinic admin, I want to approve each break-glass request before it can be used, so that the clinic stays in control of access.
9. As a clinic admin, I want break-glass access to end after at most 4 hours, so that access is never left open.
10. As a clinic admin, I want to be notified whenever break-glass access is used, and to see the log, so that every use is visible.
11. As a clinic admin, I want every opening of a patient's page logged, as well as every change, so that I can answer "who looked at my patient?".
12. As a clinic admin, I want staff who leave to be deactivated rather than deleted, so that the audit trail stays complete.
13. As a clinic admin, I want simulated patients kept in a separate, flagged demo care team, so that they can never appear next to real patients.
14. As a clinic admin, I want to invite a staff member by email with their role and care team, so that they can set up their own account. (OQ-34.)
15. As a clinic admin, I want to see each staff member as Invited, Active or Deactivated, and to resend an invitation, so that I know the state of my team.
16. As a clinic admin, I want to look up a patient code and see every view and action on that patient, so that I can answer "who looked at my patient?" quickly.
17. As a clinic admin, I want to approve or decline a break-glass request from a screen that shows who asked, for which patient code, for how long and why, so that I decide with the facts in front of me.

### FEAT-13 Consent and privacy

Phase: simple consent screens in the POC. The full deletion and grievance flow comes before the pilot.

1. As a patient, I want a clear notice of what is collected, why, and which outside services receive what, so that I can decide whether to take part.
2. As a patient, I want to give separate consent for monitoring and for sharing with my care team, so that I agree to each use on its own.
3. As a patient, I want the notice to say clearly that no alerts does not mean I am well, so that I don't rely on the system as if it watches me all the time.
4. As a patient, I want to withdraw my consent easily, so that I stay in control.
5. As a patient, I want to ask for my data to be deleted, so that my clinical data is removed when I leave.
6. As a clinic admin, I want audit log rows kept after deletion but pointing only to the patient code, so that the audit trail stays intact without the patient's details.
7. As a patient, I want a grievance contact, so that I can complain if something goes wrong.
8. As the product owner, I want an outside-services list kept up to date (Garmin, ROOK, WhatsApp/Meta, the SMS/WhatsApp provider, AWS SES, Vercel, Sentry) showing what each receives and why, so that it feeds the consent notice and the partner's review.
9. As the product owner, I want only simulated and team data in the system until consent, deletion and the grievance contact are built and tested, so that no real patient data arrives before patients can exercise their rights.
10. As a platform admin, I want logs and error reports scrubbed of patient names, readings and symptoms before they're sent, so that patient data doesn't leak into tools.
11. As the product owner, I want the system of record (database, backups, audit log, files, and every server that handles patient data) kept in India, so that we meet the "data stays in India" commitment.
12. As a patient, I want Profile to show the date I gave each consent, with Withdraw consent, Ask to delete my data and the grievance contact, so that I can find these controls easily.
13. As a patient, I want to give consent before I enter any personal or health details, so that nothing is collected before I agree. (BR-99)
14. As a patient, I want to be asked for consent once, when I sign up, so that I'm not asked again each time I sign in. (BR-102)
15. As a patient, I want to read the consent notice again from Profile without being asked to agree again, so that I can check what I agreed to.

### FEAT-14 On-call rota

Phase: the test account in the POC. The rota screen is to be confirmed (OQ-15).

1. As a clinic admin, I want to set who is on call and when, so that Urgent alerts at the 30-minute step reach the right person.
2. As a nurse or doctor, I want to be able to be on the rota whatever my role, so that cover can be shared.
3. As the product owner, I want the on-call step to go to a test account during the POC, so that night escalation can be tested without a real rota.
4. As the clinical partner, I want to decide who covers Urgent alerts at night before the pilot, so that real nights are covered. (OQ-07.)
5. As a clinic admin, I want to see who is on call now and spot any day with nobody on the rota, so that I fix gaps before they happen.
6. As a clinic admin, I want to keep the list of public holidays, so that Review alerts wait for the next working day correctly. (Calendar: OQ-14.)

### FEAT-15 Simulator and scenario tests

Phase: POC.

1. As the product owner, I want about 20 simulated COPD patients, so that the full workflow can be shown and tested without real patients.
2. As a developer, I want the simulator to send the same kind of messages ROOK sends, built from real captured ROOK payloads, so that simulated data follows the same path as real data.
3. As a developer, I want simulated patients to check in through the same route as real patients, so that the patient path is tested too.
4. As a developer, I want test nurse, doctor and on-call accounts receiving alerts on WhatsApp test numbers, so that notifications can be seen end to end.
5. As the product owner, I want a scenario library covering:
   - stable patients
   - a slow flare-up (Review, then Urgent after a "much worse" check-in)
   - a sudden red flag
   - one bad SpO2 night (must not alert)
   - a dead battery (nudge at 12 hours, task at 24 hours)
   - missed check-ins
   - a baseline still building
   - duplicate messages
   - late or out-of-order data
   - two acknowledgements at once
   - a handover
   - night on-call escalation
   - a revoked Garmin link ("Not linked")

   This shows every important path.
6. As the product owner, I want each scenario to state its expected results (which alerts open, at what level, who is notified in what order), so that it works as a test.
7. As the product owner, I want all scenarios run automatically on every change, so that a change never silently breaks a rule.
8. As the regulatory owner, I want the scenario results to serve as requirement-to-test traceability for each alert rule, so that they support a later filing.
9. As the product owner, I want each test run to record which rule and threshold versions it used, so that results can be reproduced.
10. As a developer, I want 30 days of history loaded instantly using the time the data was recorded, while escalation runs on real time, so that both history and live escalation can be tested.
11. As a presenter, I want to run a live demo in the demo care team with 1/2/3-minute escalation steps, so that I can show escalation in one meeting.

### FEAT-16 System health and failed messages

Phase: to be confirmed (OQ-15).

1. As a platform admin, I want the alert engine to record a heartbeat regularly, so that I know it's running.
2. As a platform admin, I want the dev team alerted if there's no heartbeat for 2 minutes, so that a stopped engine is fixed before alerts are missed.
3. As a platform admin, I want an admin page listing failed messages by patient code only, so that I can fix delivery without seeing clinical data.
4. As a platform admin, I want to see that every webhook address points to the India region, so that data handling stays in India.
5. As a platform admin, I want one status screen showing Garmin data (ROOK), the alert engine, WhatsApp and SMS, email, the message queue, and the database, each as working or needing a look, so that I see problems at a glance.
6. As a platform admin, I want to retry a failed message from the status screen, so that a delivery problem is fixed without code.

### FEAT-17 Patient details and health information

Phase: to confirm (OQ-15). Decided by the product owner on 17 December 2026: patients enter their own personal and health information, not only a phone number.

1. As a nurse, I want to enter a new patient's basic details when I add them, so that the patient only has to check them.
2. As a patient, I want to check and correct my details (full name, date of birth, gender, city or town) in setup, so that my record is right.
3. As a patient, I want my phone number shown but changeable only with a fresh login code, so that nobody else can take over my account. (BR-75)
4. As a patient, I want to choose my daily reminder time in setup, so that the check-in link comes when it suits me.
5. As a patient, I want to add a family member who helps me (name, relationship, phone), if I want to, so that my nurse can reach them when they can't reach me.
6. As a patient, I want to see my patient code and be told that messages about me use it instead of my name, so that I can trust my privacy is kept.
7. As a patient, I want to answer a few health questions with big buttons (when I get breathless on a normal day, other conditions, oxygen at home, smoking), so that my care team understands my readings.
8. As a patient, I want to see the medicines my nurse recorded and add one, so that the list is complete. (What is recorded: OQ-16.)
9. As a nurse, I want to help the patient fill in their health information during the visit, so that older patients aren't left alone with forms.
10. As a nurse or doctor, I want the patient's details and health information on the patient page, so that I have the context when I call.
11. As a patient, I want to update my details and health information later from Profile, so that my record stays current.
12. As a doctor, I want to know when a patient enters or changes their health information, so that I can review it. (Whether a doctor must review it: OQ-34.)
13. As a clinician, I want the health questions and answer options signed off in the clinician sign-off pack, so that they match clinical practice. (OQ-08.)
14. As a patient, I want to enter these details only after I have given consent, so that nothing is collected before I agree. (BR-99)

### FEAT-18 Patient Home, My progress and Profile

Phase: to confirm (OQ-15). Decided by the product owner on 17 December 2026: patients see modules after sign-in that show how they are doing. This answers OQ-19.

1. As a patient, I want a Home screen that shows whether today's check-in is done, with one button to start it, so that I always know what to do next.
2. As a patient, I want Home to show when my watch last synced, so that I can notice and fix a stopped watch myself.
3. As a patient, I want a short "This week" summary on Home (check-ins done, nights the watch was worn, and whether my readings are within my usual range), so that I see how I'm doing at a glance.
4. As a patient, I want Home to show how to call my nurse, that no alert does not mean I'm well, and 112 for emergencies, so that I know where to turn.
5. As a patient, I want My progress to show my check-ins for the last 14 days, each day marked with my breathlessness answer or as missed, so that I can see my pattern.
6. As a patient, I want My progress to show my overnight SpO2, resting heart rate, breathing rate and sleep against my usual range, and my average steps, so that I see how I'm performing. (Whether SpO2 is shown: OQ-35.)
7. As a patient, I want each reading labelled in plain words, such as "Within your usual range" or "Shorter than usual", and never a diagnosis, so that I'm neither alarmed nor misled. (BR-100)
8. As a patient, I want to be told that watch readings vary and that my care team looks at patterns over several days, so that one odd night doesn't worry me.
9. As a patient, I want to be told not to wait for my readings to change if I feel worse, so that I call for help when I need it.
10. As a patient, I want a Profile screen with my details, health information, family member, reminder time, watch status, consents and Sign out, so that I can manage everything in one place.
11. As a patient, I want to connect or disconnect my watch from Home, Check-in or Profile, so that I can fix a broken link or stop sharing whenever I choose. (BR-103)
12. As a patient, I want the same four places on every screen after sign-in (Home, Check-in, My progress, Profile), so that I never get lost.
13. As a clinician, I want the wording on these screens signed off, so that what patients read is safe. (OQ-08.)

---

## 4. Main user flows

### Flow 1 — Onboarding a patient (in person, about 40 minutes)
1. The nurse confirms the patient's phone runs Garmin Connect. If it doesn't, the patient is not eligible (BR-67).
2. On the Add patient screen, the nurse enters the patient's basic details: name, mobile, date of birth, care team, doctor, reminder time and the loaned watch. A patient code is assigned, and a sign-up link is sent to the patient's WhatsApp.
3. On their own phone, the patient signs up with a login code, using the mobile number the nurse entered, and goes straight into setup.
4. **Setup 1 of 4, Consent:** the patient reads the notice and gives the two consents: monitoring, and sharing with the care team (BR-99).
5. **Setup 2 of 4, Your details:** the patient checks what the nurse entered, confirms the reminder time, and can add a family member who helps them.
6. **Setup 3 of 4, Your health:** with the nurse's help, the patient answers the health questions and checks the medicines list.
7. The nurse helps create the patient's own Garmin account. If the patient has no email, a family member's email is used and the patient's written consent is recorded.
8. The nurse pairs the watch with Garmin Connect, sets SpO2 to "During Sleep" and turns off battery optimisation for Garmin Connect.
9. **Setup 4 of 4, Link watch:** the patient signs in to Garmin and approves access, and the status shows "Linked".
10. The nurse's checklist shows each step as the patient finishes it. The nurse waits until the first watch data arrives (BR-69).
11. The nurse teaches three habits: the daily check-in, a charging routine, and when to call 112/108.
12. The patient takes the kit and signs the loan form (pilot only). The nurse finishes setup once every item is done.
13. On day 3, the nurse calls the patient to check for data gaps, charging or comfort problems (pilot only).

### Flow 2 — Daily check-in (normal day)
1. At the patient's chosen time, the patient gets a WhatsApp nudge with a link. The nudge has no clinical content.
2. The patient taps the link, and the check-in opens without a login code (30-day session).
3. The patient answers up to six questions with big buttons, optionally enters an SpO2 reading and a note, and ticks "filled in by family member" if someone helped.
4. The patient submits. No red-flag answer is given, so no alert opens.
5. The patient sees a summary of their answers and the time of their next check-in.
6. On the dashboard, the patient's last check-in time updates.

### Flow 3 — Red-flag check-in → Urgent alert
1. In a check-in, the patient reports a red-flag symptom (for example much worse breathlessness at rest).
2. The patient immediately sees the screen telling them to call 112/108 if it's severe.
3. An **Urgent** alert opens for the patient's care team.
4. Minute 0: the nurse is notified on WhatsApp, SMS, email and in-app. Messages show only the patient code.
5. If nobody has acknowledged by minute 10, the doctor is notified.
6. If nobody has acknowledged by minute 30, the person on the on-call rota is notified (the test account during the POC; a voice call is added before the pilot).
7. Whoever acknowledges first becomes the owner, and the escalation stops.
8. The owner logs in, reviews the patient page, contacts the patient, and resolves the alert with an outcome and an optional note.
9. If the owner hasn't resolved it within 60 minutes of acknowledging, only the owner gets a reminder.

### Flow 4 — Watch data drifts → Review alert → patient report raises it to Urgent
1. Over several nights, the patient's overnight SpO2 stays far below their baseline, or outside the fixed limit, for the agreed window.
2. A **Review** alert opens. The nurse sees it in-app and gets one WhatsApp or email message.
3. The patient gets an extra nudge to check in now.
4. The patient checks in and reports "much worse" breathlessness, which meets the Urgent rules.
5. The alert is raised to **Urgent**, and the Urgent escalation (Flow 3, from step 4) applies.
6. If the patient's check-in is normal, the alert stays at Review and is handled in working hours.

### Flow 5 — Review alert outside working hours
1. A Review alert opens on Friday at 8 pm.
2. Working hours are 9 am–6 pm, Monday to Friday, and weekends and public holidays don't count. So the notification waits until Monday at 9 am, or the next working day after a holiday.
3. The alert is visible on the dashboard in the meantime.
4. If it is still unacknowledged at 11 am that working day, it goes to the doctor.

### Flow 6 — Data gap
1. No watch data arrives for 12 hours, so the patient gets a WhatsApp nudge to sync their watch.
2. No data arrives for 24 hours, so a Data gap task appears on the nurse task list.
3. The nurse calls the patient. No clinician is paged at any point.
4. When data arrives again, the last watch data time updates on the dashboard.

### Flow 7 — Acknowledge on WhatsApp, resolve in the app
1. The nurse gets a WhatsApp alert showing the level and patient code, with an Acknowledge button.
2. The nurse taps Acknowledge from their registered phone number.
3. The escalation clock stops, and the nurse becomes the owner. The reply shows no patient details.
4. The nurse logs in to the web app (email, password, MFA), opens the alert, and resolves it with an outcome.

### Flow 8 — Handover
1. The nurse owns an alert and decides the doctor should handle it.
2. The nurse hands the alert to the doctor. The doctor becomes the owner, and the handover is recorded in the audit trail.
3. The doctor resolves it with an outcome.

### Flow 9 — New patient's baseline
1. Days 0–14: only fixed limits apply. The patient list shows "Baseline building: X of 14".
2. Optional: a doctor enters a starting baseline (for example a stable SpO2 measured in clinic). This is audited.
3. Once at least 10 of the last 14 days are valid, baseline rules switch on.
4. From then on, the baseline is the median of the last 14 valid days. It leaves out days with an open alert for that measurement (unless resolved as "false alarm or device problem") and days marked "exclude from baseline".

### Flow 10 — Garmin link revoked
1. The patient revokes access in their Garmin account, or the link otherwise stops working.
2. The dashboard shows "Not linked" for the patient, not just a data gap.
3. The nurse contacts the patient and, if they agree, starts the Garmin link again.

### Flow 10a — Patient disconnects and reconnects Garmin
1. The patient sees the watch status on Home, Check-in or Profile.
2. To stop sharing, the patient taps Disconnect Garmin. The link status becomes "Not linked" for the patient and on the dashboard, and no new watch data is received.
3. Check-ins work as before.
4. To start again, the patient taps Connect Garmin and approves access, and the status shows "Linked".

### Flow 11 — Consent withdrawal and deletion (full flow before the pilot)
1. The patient opens their consent settings and enters a fresh login code.
2. The patient withdraws a consent, or asks for deletion.
3. On deletion, the patient's clinical data is deleted. Audit log rows are kept but point only to the patient code.
4. What happens to open alerts and further processing is in OQ-21.

### Flow 12 — Break-glass access (before the pilot)
1. A platform admin needs to see a real patient's data to fix a problem, and requests break-glass access with a written reason.
2. The clinic admin approves the request before it can be used.
3. The platform admin gets access for at most 4 hours. The clinic admin is notified when it's used, and every action is logged.
4. Access ends automatically at the time limit.

### Flow 13 — Live demo with simulated patients
1. The presenter opens the demo care team, which holds only simulated patients and uses 1/2/3-minute escalation steps.
2. The simulator plays a scenario, for example a slow flare-up followed by a "much worse" check-in.
3. The audience sees the Review alert, the Urgent escalation reaching test nurse, doctor and on-call phones, acknowledgement, and resolution.
4. The dashboard metrics leave the simulated patients out.

### Flow 14 — End of a patient's pilot participation
1. The nurse revokes ROOK access for the patient.
2. The watch and charger are collected, then cleaned and reset for the next user.
3. The patient decides whether to keep or delete their Garmin account.

### Flow 15 — Patient checks how they are doing
1. The patient opens the app (still signed in, 30-day session, or after signing in again) and lands on Home, with no consent or setup steps.
2. Home shows whether today's check-in is done, when the watch last synced, and this week's summary.
3. The patient opens My progress and sees 14 days of check-ins and their watch readings against their usual range, in plain words (BR-100).
4. Every screen reminds them not to wait for their readings if they feel worse, and to call their nurse or 112/108.

### Flow 16 — Staff invitation and first sign-in
1. The clinic admin invites a staff member by email, choosing their role and care team (OQ-34).
2. The staff member opens the invitation and sets their name, their mobile number for alerts, and a password.
3. They set up their login code (MFA), which every staff account needs.
4. They land on their role's home.

### Flow 17a — Patient returns after signing out
1. The patient opens Sign in and enters their mobile number and login code.
2. The patient lands on Home. If the watch is not connected, Home and Check-in offer Connect Garmin.

### Flow 17 — Staff daily sign-in
1. The staff member enters their work email and password.
2. They enter their login code.
3. They land on their role's home: Today for nurses and doctors, Team for clinic admins, System status for platform admins.
4. After 30 minutes idle, they are signed out (BR-78).

---

## 5. Business rules

| ID | Rule | Feature |
|---|---|---|
| BR-01 | Watch data is accepted only from ROOK, and only after checking it is genuine. | FEAT-01 |
| BR-02 | A reading with the same sender event ID as one already received is ignored. | FEAT-01 |
| BR-03 | Readings are placed and evaluated at the time they were recorded, not the time they arrived. | FEAT-01, FEAT-02 |
| BR-04 | When a patient's Garmin authorization is revoked, the link status becomes "Not linked", and the dashboard shows "Not linked" rather than only a data gap. | FEAT-01, FEAT-06 |
| BR-05 | Data from a watch brand that sends steps only is used for activity trends only, and never feeds heart rate or SpO2 alert rules. | FEAT-01, FEAT-02 |
| BR-06 | All pilot patients use the same watch model. | FEAT-10 |
| BR-07 | An Urgent alert opens when a check-in contains a red-flag answer, as listed in the clinician sign-off pack. | FEAT-02, FEAT-07 |
| BR-08 | An Urgent alert opens when a manual SpO2 entry is below the critical limit in the clinician sign-off pack. | FEAT-02, FEAT-08 |
| BR-09 | Low watch SpO2 opens or raises an alert to Urgent only when it lasts at least the agreed window *and* the patient has reported a symptom (details in the clinician sign-off pack). | FEAT-02 |
| BR-10 | Watch data alone never opens an Urgent alert or raises an alert to Urgent. | FEAT-02 |
| BR-11 | A single watch reading never opens an alert of any level. | FEAT-02 |
| BR-12 | A Review alert opens when a watch measurement stays outside its fixed limit, or far from the patient's baseline, for the agreed window (for example most of one night, or 2 days in a row). | FEAT-02 |
| BR-13 | After 12 hours with no watch data, the patient gets a WhatsApp nudge to sync their watch. | FEAT-02 |
| BR-14 | After 24 hours with no watch data, a Data gap task is added to the nurse task list. | FEAT-02 |
| BR-15 | A Data gap never starts the escalation chain and never pages a clinician. | FEAT-02, FEAT-04 |
| BR-16 | If an alert for a rule is already open for a patient, a new breach of that rule updates the open alert instead of creating a new one. | FEAT-02 |
| BR-17 | Two missed check-in days in a row add a task to the nurse task list. This is a task, not an alert. | FEAT-02, FEAT-07 |
| BR-18 | When a Review alert opens from watch data, the patient gets an extra nudge to check in. | FEAT-02, FEAT-07 |
| BR-19 | Check-in answers that meet the Urgent rules raise an open Review alert to Urgent. | FEAT-02 |
| BR-20 | Every limit, window, critical value and red-flag answer used by the rules comes from the clinician sign-off pack. No real patient is monitored before a clinician has signed it off. | FEAT-02, FEAT-09 |
| BR-21 | Alerts never close by themselves. Every alert ends when a person resolves it with an outcome. | FEAT-02, FEAT-05 |
| BR-22 | Baseline inputs are Garmin daily summary values: resting heart rate, overnight SpO2, sleep and breathing rate. | FEAT-03 |
| BR-23 | For a patient's first 14 days, only fixed limits apply. Baseline rules are off, and the status shows "Baseline building: X of 14". | FEAT-03 |
| BR-24 | A measurement's baseline switches on only when at least 10 of the last 14 days are valid, as defined in the clinician sign-off pack. | FEAT-03 |
| BR-25 | The baseline is the median of the last 14 valid days. "Far from baseline" is measured against the patient's own usual spread (rule and size in the clinician sign-off pack). | FEAT-03 |
| BR-26 | Days with an open alert for a measurement are left out of that measurement's baseline, unless the alert was resolved as "false alarm or device problem". | FEAT-03 |
| BR-27 | Days a nurse marks "exclude from baseline" are left out of the baseline. | FEAT-03 |
| BR-28 | A measurement's baseline does not update while an alert for that measurement is open. | FEAT-03 |
| BR-29 | A doctor can enter a starting baseline. Every such entry is audited. | FEAT-03 |
| BR-30 | Baseline settings are versioned, and every baseline value records the days it was calculated from. | FEAT-03 |
| BR-31 | Urgent escalation: the nurse is notified at minute 0; the doctor at minute 10 if not acknowledged; the on-call person at minute 30 if not acknowledged. This applies at any hour, on any day. | FEAT-04 |
| BR-32 | Urgent notifications to the nurse go on WhatsApp, SMS, email and in-app (see OQ-13). | FEAT-04 |
| BR-33 | Review notifications go to the nurse in-app plus one WhatsApp or email message. | FEAT-04 |
| BR-34 | Working hours for Review alerts are 9 am–6 pm, Monday to Friday. Weekends and public holidays are not working hours. | FEAT-04 |
| BR-35 | Notifications for a Review alert raised outside working hours wait until the next working day. | FEAT-04 |
| BR-36 | A Review alert still unacknowledged at 11 am on a working day goes to the doctor (see OQ-14). | FEAT-04 |
| BR-37 | WhatsApp, SMS and email messages to staff show only the patient code: no name, phone number, readings or symptoms. | FEAT-04 |
| BR-38 | Nudges to patients contain no clinical content. | FEAT-04, FEAT-07 |
| BR-39 | Staff WhatsApp alerts fall back to SMS if WhatsApp delivery fails. | FEAT-04 |
| BR-40 | SMS and email alerts contain a link to the alert, which requires login. | FEAT-04 |
| BR-41 | The on-call step goes to whoever is on the on-call rota at that moment. During the POC, it goes to a test account. | FEAT-04, FEAT-14 |
| BR-42 | Messages that keep failing move to a "failed" state and are listed on the admin page. | FEAT-04, FEAT-16 |
| BR-43 | The 1/2/3-minute demo escalation steps can be used only in the demo care team. They are blocked on every real care team. | FEAT-04, FEAT-15 |
| BR-44 | From the pilot onwards, the on-call step includes a voice call. | FEAT-04 |
| BR-45 | Acknowledging an alert stops its escalation. Nobody further down the chain is notified. | FEAT-05 |
| BR-46 | A WhatsApp acknowledgement is accepted only from the staff member's registered phone number. | FEAT-05 |
| BR-47 | The WhatsApp acknowledgement shows no patient details. | FEAT-05 |
| BR-48 | The first acknowledgement wins. Anyone acknowledging after that sees who owns the alert. | FEAT-05 |
| BR-49 | The person who acknowledges becomes the owner. | FEAT-05 |
| BR-50 | An owner can hand an alert to another staff member. Every handover is recorded in the audit trail. | FEAT-05 |
| BR-51 | Resolving requires one outcome: called patient, no action needed; advised rescue medicine or self-management plan; asked to visit the clinic; sent to emergency care; false alarm or device problem; patient could not be reached. A note is optional. | FEAT-05 |
| BR-52 | Alerts can be resolved only in the web app. WhatsApp can acknowledge but not resolve. | FEAT-05 |
| BR-53 | If an Urgent alert is not resolved 60 minutes after being acknowledged, the owner gets a reminder. Nobody else is notified. | FEAT-05 |
| BR-54 | Time to acknowledge is measured from the moment an alert opens to its first acknowledgement. | FEAT-06 |
| BR-55 | The false-alarm rate for a rule is the share of that rule's resolved alerts with the outcome "false alarm or device problem". | FEAT-06 |
| BR-56 | Simulated patients are left out of all metrics. | FEAT-06, FEAT-15 |
| BR-57 | Screens, messages and pitch material say "flags readings for clinician review", and never "detects", "diagnoses" or "predicts". | All |
| BR-58 | Every patient screen shows "Not an emergency service - call 112/108". | FEAT-07 |
| BR-59 | The daily check-in nudge is sent at the time the patient chose. | FEAT-07 |
| BR-60 | A check-in has at most six questions. No free text is required, and there is one optional note box. | FEAT-07 |
| BR-61 | A red-flag answer immediately shows the patient the "call 112/108" screen and opens an Urgent alert. | FEAT-07, FEAT-02 |
| BR-62 | All patient and staff screens, nudges, staff messages and the printed guide are in English only. | FEAT-07, FEAT-18 |
| BR-63 | A check-in can be ticked "filled in by family member", and the tick is shown to the nurse. | FEAT-07 |
| BR-64 | Check-ins are done only in the web app, never inside WhatsApp. | FEAT-07 |
| BR-65 | Clinic default thresholds apply to every patient unless a doctor sets a patient-specific threshold. | FEAT-09 |
| BR-66 | Only doctors can change a patient's thresholds. A reason is required, and the change is audited. | FEAT-09 |
| BR-67 | A patient is eligible for the pilot only if they have a phone that runs Garmin Connect. | FEAT-10 |
| BR-68 | If a patient has no email, a family member's email can be used for their Garmin account only with the patient's written consent, recorded in the dashboard. | FEAT-10 |
| BR-69 | Onboarding is complete only once the patient's first watch data has arrived. | FEAT-10 |
| BR-70 | Every pilot patient receives the kit (watch, charger, printed guide in English, nurse's contact number) and signs the loan form. | FEAT-10 |
| BR-71 | The nurse calls every pilot patient on day 3. | FEAT-10 |
| BR-72 | Watches are cleaned and reset between users. | FEAT-10 |
| BR-73 | When a patient's participation ends, ROOK access is revoked and the watch is collected. The patient decides whether to keep their Garmin account. | FEAT-10 |
| BR-74 | Patient sessions last 30 days. | FEAT-11 |
| BR-75 | Changing consent, deleting data or changing phone number needs a fresh login code. | FEAT-11 |
| BR-76 | Opening a check-in link after the session has expired leads to login, then straight back to the check-in. | FEAT-11 |
| BR-77 | Staff log in with email, password and MFA. | FEAT-11 |
| BR-78 | Staff sessions end after 30 minutes idle. | FEAT-11 |
| BR-79 | Patient login codes are sent on WhatsApp first and by SMS if that fails (live from the pilot). | FEAT-11 |
| BR-80 | During the POC, logins use test phone numbers with fixed codes. | FEAT-11 |
| BR-81 | Nurses and doctors see only patients of their own care team. | FEAT-12 |
| BR-82 | Each patient belongs to exactly one care team. | FEAT-12 |
| BR-83 | Clinic admins and platform admins see patient codes only, never clinical data. The one exception is a platform admin with an approved break-glass grant. | FEAT-12 |
| BR-84 | Break-glass access needs a written reason and the clinic admin's approval before use. It lasts at most 4 hours, notifies the clinic admin, and is logged. | FEAT-12 |
| BR-85 | Every opening of a patient page and every change is recorded in the audit log. | FEAT-12 |
| BR-86 | Staff who leave are deactivated, not deleted. | FEAT-12 |
| BR-87 | Simulated patients belong only to the demo care team and are flagged as simulated. | FEAT-12, FEAT-15 |
| BR-88 | Consent for monitoring and consent for sharing with the care team are recorded separately. | FEAT-13 |
| BR-89 | On a deletion request, the patient's clinical data is deleted. Audit log rows are kept and point only to the patient code. | FEAT-13 |
| BR-90 | No real patient data enters the system until consent, deletion and the grievance contact are built and tested. | FEAT-13 |
| BR-91 | Logs and error reports contain no patient names, readings or symptoms. | FEAT-13 |
| BR-92 | The database, backups, audit log, files and every server that handles patient data are located in India. | FEAT-13 |
| BR-93 | The consent notice names every service on the outside-services list and what it receives. | FEAT-13 |
| BR-94 | The consent notice and the clinician sign-off pack both state that no alerts does not mean the patient is well. | FEAT-13 |
| BR-95 | Every alert rule has at least one scenario with expected results. | FEAT-15 |
| BR-96 | All scenarios run on every change, and each run records the rule and threshold versions it used. | FEAT-15 |
| BR-97 | Alert rules use the time the data was recorded. Escalation timing uses real time. | FEAT-15, FEAT-04 |
| BR-98 | If no engine heartbeat is recorded for 2 minutes, the dev team is alerted. | FEAT-16 |
| BR-99 | A patient gives both consents before entering their details or health information. | FEAT-13, FEAT-17 |
| BR-100 | Patient screens describe the patient's own readings only against their usual range, in plain words, and never give a diagnosis or clinical judgement. | FEAT-18 |
| BR-101 | A patient signs up once, using the mobile number their clinic has. Later visits use sign-in, which goes to Home and never to setup. | FEAT-11 |
| BR-102 | Consent is asked once, at sign-up, and not again at sign-in. Reading the notice from Profile does not ask for it again. | FEAT-13 |
| BR-103 | A patient can connect or disconnect their Garmin account at any time. Disconnecting sets the link status to "Not linked" (as in BR-04) and stops new watch data. It does not withdraw consent. | FEAT-01, FEAT-18 |

---

## 6. Edge cases

"Open" means not decided yet. See the open question named.

### FEAT-01 Watch connection and data intake
- **Empty data:** the patient is "Linked" but no data has arrived yet. Onboarding is not complete (BR-69). What happens if no data arrives during the visit is open (OQ-29).
- **Wrong input:** a message that fails the genuineness check is rejected (BR-01).
- **No permission:** the patient revokes Garmin access, so the dashboard shows "Not linked" (BR-04). The nurse can start the link again with the patient's agreement.
- **Duplicates:** a reading with an event ID already received is ignored (BR-02).
- **Late or out-of-order data:** it's placed at the time it was recorded (BR-03). The scenario library includes this case.
- **Steps-only brand:** used for activity trends only (BR-05).
- **Patient changes phone:** they log in again with a code (BR-75) and pair Garmin Connect on the new phone.

### FEAT-02 Alert rules and levels
- **Empty data:**
  - Before the baseline exists, only fixed limits apply (BR-23).
  - With no check-ins, no symptom-based Urgent alert can open, but missed check-ins create tasks (BR-17).
  - No alerts does not mean the patient is well (BR-94).
- **Wrong input:** an implausible manual SpO2 value (for example 30% or 120%) is open (OQ-17).
- **Duplicates:** a new breach of the same rule updates the open alert (BR-16).
- **Patient answers a red flag by mistake:** the Urgent alert still opens. The owner resolves it, for example "called patient, no action needed".
- **Cancel or undo:** alerts cannot close by themselves (BR-21). Whether an alert can be withdrawn or reopened is open (OQ-18).
- **One bad SpO2 night** (sleep position): no alert, because a single reading never fires (BR-11). This is a defined scenario.
- **Simulated patients:** their alerts stay in the demo care team (BR-87).

### FEAT-03 Personal baseline
- **Empty data:** fewer than 10 valid days out of 14 keeps the status at "Baseline building" (BR-24).
- **Patient with long gaps after the baseline is active:** whether the baseline switches off again when valid days drop below 10 of 14 is open (OQ-32).
- **Flare-up:** days with an open alert are left out, and the baseline is frozen (BR-26, BR-28).
- **False alarm:** days resolved as "false alarm or device problem" are allowed back in (BR-26).
- **Undo:** whether a nurse can remove an "exclude from baseline" mark is open (OQ-18).
- **No permission:** only doctors enter a starting baseline (BR-29).

### FEAT-04 Escalation and notifications
- **Nobody on the on-call rota at minute 30:** open for the pilot (OQ-07). In the POC, it goes to the test account (BR-41).
- **WhatsApp delivery fails:** SMS fallback (BR-39). If messages keep failing, they move to "failed" and appear on the admin page (BR-42).
- **Review alert on Friday evening or before a public holiday:** notifications wait until the next working day, and it goes to the doctor at 11 am if still unacknowledged (BR-35, BR-36). Which holiday calendar applies is open (OQ-14).
- **Review alert raised during working hours shortly before 11 am:** open (OQ-14).
- **Demo timings on a real care team:** blocked (BR-43).
- **Patient without WhatsApp:** how nudges reach them is open (OQ-13).
- **Staff member without a registered phone number:** open (OQ-12).

### FEAT-05 Acknowledge, handover and resolve
- **Two acknowledgements at the same time:** the first wins, and the other person sees the owner (BR-48).
- **WhatsApp acknowledgement from an unregistered number:** it doesn't stop the clock (BR-46). The reply that person gets is open (OQ-27).
- **WhatsApp acknowledgement after the alert is already owned or resolved:** the first acknowledgement still stands. The reply is open (OQ-27).
- **Resolve without an outcome:** not allowed (BR-51).
- **Resolve from WhatsApp:** not possible, because resolving happens in the web app only (BR-52).
- **Handover:** only to staff who can see the patient, meaning their care team (BR-81).
- **Owner is deactivated while owning open alerts:** open (OQ-18).
- **Undo an acknowledgement, or reopen a resolved alert:** open (OQ-18).
- **Urgent alert still unresolved after the 60-minute reminder:** whether reminders repeat is open (OQ-30).

### FEAT-06 Dashboard and patient page
- **Empty data:** no open alerts is shown clearly. The patient list still shows last check-in and last watch data times, so quiet patients stand out.
- **No permission:** a nurse from another care team gets nothing back (BR-81). Clinic admins and platform admins see patient codes only (BR-83).
- **Simulated patients:** shown only in the demo care team and left out of metrics (BR-56, BR-87).

### FEAT-07 Daily check-in
- **Expired session:** the patient logs in and returns to the check-in (BR-76).
- **More than one check-in in a day** (for example an extra nudge after a Review alert): allowed. How a day with several check-ins is shown and counted is open (OQ-30).
- **Correcting or withdrawing a submitted check-in:** open (OQ-18).
- **No check-in for two days in a row:** a nurse task (BR-17).
- **Family member fills it in:** tick "filled in by family member" (BR-63).
- **Wrong input in the optional SpO2 field:** open (OQ-17).
- **Patient picks "Much worse", then changes the answer before sending:** only the answers sent count. No Urgent alert opens.

### FEAT-08 Manual vitals and medicines
- **Wrong input:** valid ranges and how wrong entries are handled are open (OQ-17).
- **Correcting an entry:** open (OQ-18).
- **Medicines log content:** open (OQ-16).

### FEAT-09 Thresholds
- **No permission:** nurses cannot change thresholds (BR-66).
- **Threshold changed while an alert is open:** whether the change affects that alert is open (OQ-20).
- **Who sets clinic defaults, and how a new signed-off version goes live:** open (OQ-20).

### FEAT-10 Patient onboarding and watch loan
- **Phone doesn't run Garmin Connect:** the patient is not eligible (BR-67).
- **No email:** family member's email with the patient's written consent (BR-68).
- **First data doesn't arrive during the visit:** open (OQ-29).
- **Lost or damaged watch:** covered by the loan form (BR-70). Two spare watches are in the budget.
- **Patient leaves early:** the end-of-participation steps apply (BR-73).
- **Patient doesn't finish setup during the visit:** open (OQ-34).

### FEAT-11 Login and sessions
- **Wrong or expired login code:** the patient asks for a new code.
- **Shared family phone:** the 30-day session means a relative could open the app. This is accepted for the pilot. Consent, deletion and phone changes still need a fresh code (BR-75).
- **Staff member loses their MFA device:** open (OQ-33).
- **Idle staff screen:** the session ends after 30 minutes (BR-78).

### FEAT-12 Care teams, access and audit
- **No permission:** another team's patients return nothing (BR-81).
- **Break-glass request not approved:** no access. Approved access ends after at most 4 hours (BR-84).
- **Staff member leaves:** deactivated, not deleted (BR-86).

### FEAT-13 Consent and privacy
- **Consent withdrawn, or deletion asked for, while alerts are open:** open (OQ-21).
- **Deletion:** clinical data is deleted, and audit rows are kept under the patient code (BR-89).
- **A real patient before the privacy features are ready:** not allowed (BR-90).

### FEAT-14 On-call rota
- **Empty rota:** open for the pilot (OQ-07). The test account is used in the POC.

### FEAT-15 Simulator and scenario tests
- **Simulated data reaching a real care team:** not possible, because simulated patients belong only to the demo care team (BR-87).
- **A scenario fails after a change:** the run records which rule and threshold versions it used, so the cause can be traced (BR-96).

### FEAT-16 System health and failed messages
- **Engine stops:** no heartbeat for 2 minutes alerts the dev team (BR-98).
- **Messages keep failing:** they're listed on the admin page by patient code (BR-42).

### FEAT-17 Patient details and health information
- **Empty data:** the family member is optional. Whether a patient can skip health questions is open (OQ-34).
- **Wrong input:** checks on date of birth and phone numbers are open (OQ-34).
- **Duplicates:** two patients with the same mobile number is open (OQ-34).
- **No permission:** the phone number changes only with a fresh login code (BR-75). Nothing is entered before consent (BR-99).
- **Undo:** the patient can correct details and health information later from Profile.

### FEAT-18 Patient Home, My progress and Profile
- **Empty data:** a new patient has no usual range for the first 14 days and may have no watch data yet. What Home and My progress show then is open (OQ-35).
- **Missed check-ins:** shown as Missed on My progress.
- **No permission:** a patient sees only their own data.
- **Wrong reading:** one odd reading is explained as normal watch variation; patients are told the care team looks at patterns (FEAT-18, story 8).

---

## 7. Platforms and other needs

### Devices and channels
- **Web app only.** There are no native mobile apps.
  - **Patient web app:** used in the browser on the patient's own phone, with a home-screen icon. One simple column, so it also works on a laptop.
  - **Staff dashboard:** used in a web browser. Which devices are supported is open (OQ-23).
- **Watches:** Garmin. The pilot model is chosen from the team's data, between Venu Sq 2 (likely default) and vívosmart 5. One model is used for all pilot patients.
- **Patient phones:** Android or iPhone that runs Garmin Connect.
- **Channels:**
  - WhatsApp, for staff alerts and patient nudges, from a dedicated business number
  - SMS, DLT-registered, for fallback
  - email
  - in-app
  - a voice call for the on-call step (before the pilot)

### Languages and usability
- **Language:** English only, for patient screens, staff screens, nudges, staff messages and the printed guide (decided 17 December 2026, BR-62). The clinician sign-off pack covers the patient wording.
- **Built for older, breathless patients:** big buttons, under a minute per check-in, and no typing required.

### Legal and regulatory
- **DPDP Act and Rules:** build to the full standard now:
  - a clear notice
  - separate consents
  - easy withdrawal
  - deletion on request
  - a grievance contact
- **Data location:** the system of record stays in India (BR-92). Outside services are named in the consent notice (BR-93).
- **Medical device software (CDSCO):** the product is treated as medical device software from day 1. An Indian regulatory adviser answers on the risk class, whether the pilot needs CDSCO permission, and what must be in place before enrolment. The build plan is reviewed if the answer changes scope.
- **Ethics:** the pilot runs as a research study through the clinical partner's ethics committee. The pilot plan and consent drafts are written in that format.
- **Design records,** kept from the start:
  - risk register
  - requirement-to-test traceability for each alert rule
  - version-controlled thresholds
  - release notes
- **TRAI DLT:** SMS needs DLT registration (entity, sender ID, templates). It runs in parallel and blocks only the pilot.
- **WhatsApp Business:** Meta business verification and approved message templates. These run in parallel and block only the pilot.
- **Wording and safety:** "flags readings for clinician review" (BR-57), and every patient screen says it is not an emergency service (BR-58).

### Clinical
- **Sign-off:** the clinician sign-off pack is signed by a clinician before the pilot.
- **Night cover:** who covers Urgent alerts at night is agreed with the clinical partner before the pilot.

### Suppliers and costs (from the decision record)
- **ROOK:**
  - The free sandbox until a clinical partner commits.
  - A Garmin-only pilot may need only ROOK Core (about $399 a month).
  - ROOK App (about $499 a month) is needed only if an Indian brand passes the test.
  - The production contract has a 12-month minimum and is not signed before a partner commits.
- **Messaging provider:** one Indian provider for WhatsApp and SMS (MSG91 or Gupshup), with India hosting and a signed data-processing agreement.
- **Watches:** about ₹2.2 lakh for 12 (10 for patients plus 2 spares). 2 Venu Sq 2 and 1 vívosmart 5 are bought for the team.
- **Regulatory adviser fees:** open (OQ-03).

---

## 8. Out of scope

- The pilot itself. The POC ends pilot-ready.
- The "before the pilot" items in section 1.3. They are needed before the pilot, not for the POC.
- Native mobile apps (iOS or Android).
- Conditions other than COPD.
- Medical devices such as BP cuffs, glucose meters and smart scales, and integrations with them. A patient can type in a reading from their own fingertip oximeter (manual entry only).
- Using boAt, Noise or Fire-Boltt data for heart rate or SpO2 alerts. These brands are tested once, early in the POC.
- ROOK App and QR-code linking, unless an Indian brand passes the test.
- Caregiver or family accounts.
- Check-ins inside WhatsApp, and acknowledging alerts by replying to an SMS.
- Real patient data before consent, deletion and the grievance contact are built and tested.
- A ROOK production contract before a clinical partner commits.
- Any emergency service. The product tells patients to call 112/108.
- Diagnosis, prediction or automated clinical decisions.
- Hospital record system integration and billing (not in the brief).
- Languages other than English, including Hindi (dropped in v0.2).

---

## 9. Open questions

| ID | Question | Who answers | By when |
|---|---|---|---|
| OQ-01 | Which company is registered for DLT and Meta business verification? | Product owner (client) | — |
| OQ-02 | Who is the regulatory owner (holds regulatory decisions and the adviser contract)? | Product owner (client) | — |
| OQ-03 | What is the budget for the regulatory adviser? | Product owner | — |
| OQ-04 | What is the risk class? Does the pilot need CDSCO permission? What must be in place before enrolment? | Regulatory adviser | — |
| OQ-05 | ROOK: Does the sandbox allow 2–3 real users for 3+ weeks (user cap, time limit)? Where is data stored? How long is it kept? Can it be deleted after delivery? Will ROOK sign a data-processing agreement? Does Garmin work on ROOK Core without ROOK App? | ROOK (asked by the product owner with the tech lead) | — |
| OQ-06 | Which clinic or pulmonologist will be the clinical partner? | Product owner / business | Before the pilot (search starts now) |
| OQ-07 | Who covers Urgent alerts at night in the pilot, and what happens if nobody is on the rota? | Clinical partner | Before the pilot |
| OQ-08 | Clinician sign-off pack values: fixed limits per measurement; Review windows; what counts as a valid day or night; the "far from baseline" rule and size; critical manual SpO2; red-flag symptoms and which check-in answers count as red flags; how recent a symptom must be to back low watch SpO2 for Urgent; check-in wording; patient health questions; wording on patient Home and My progress; quiet-patient warning text | Dev team drafts; clinician signs | Signed before the pilot |
| OQ-09 | Does the clinical partner agree the pilot success targets (90% of Urgent alerts acknowledged within 10 minutes; under 30% false alarms per rule)? | Clinical partner | Before the pilot |
| OQ-10 | MSG91 or Gupshup? | Tech lead / product owner | Before DLT registration starts |
| OQ-11 | Which Garmin model is used for the pilot? | Dev team, from team data | — |
| OQ-12 | Who exactly is notified at each step: every nurse or doctor in the care team, or a named nurse and doctor per patient? Do people notified at earlier steps stay able to acknowledge? What if a staff member has no registered phone number? | Product owner, with the clinical partner | — |
| OQ-13 | Channels: for Urgent alerts, do WhatsApp, SMS, email and in-app all go at once, or is SMS only a fallback (as for other staff alerts)? For Review, is the one extra message WhatsApp or email? How are nudges sent to a patient without WhatsApp? | Product owner | — |
| OQ-14 | Does the 11 am rule also apply to a Review alert raised the same morning (for example at 10:55 am)? Which public-holiday calendar applies, and who keeps it up to date? | Product owner, with the clinical partner | — |
| OQ-15 | Which phase do these unplaced items belong to: medicines log; manual vitals other than SpO2; the doctor's per-patient threshold screen; the on-call rota screen; clinic admin screens for staff and teams, staff invitations and staff deactivation; system health (heartbeat alarm, failed-messages page); patient details and health screens (FEAT-17); patient Home, My progress and Profile (FEAT-18)? | Product owner | — |
| OQ-16 | Medicines log: what does the patient record (name, dose, time, extra rescue inhaler use), and does any of it affect alerts? | Product owner, with the clinician | — |
| OQ-17 | Manual vitals: which ones besides SpO2? What are the allowed value ranges, and what happens to an implausible entry? | Clinician (in the clinician sign-off pack) | — |
| OQ-18 | Corrections and undo: Can a patient edit or withdraw a submitted check-in or manual value? Can staff undo an acknowledgement, reopen a resolved alert, or remove an "exclude from baseline" mark? What happens to open alerts owned by a staff member who is deactivated? | Product owner | — |
| OQ-19 | ~~What does a patient see in the app besides the check-in?~~ **Answered in v0.2:** Home, My progress and Profile (FEAT-18). Follow-ups are in OQ-35. | Product owner | Answered 17 Dec 2026 |
| OQ-20 | Who sets and changes the clinic default thresholds, and how does a new signed-off version go live? Does a threshold change affect alerts that are already open? | Product owner, with the clinician | Before the pilot |
| OQ-21 | When a patient withdraws consent or asks for deletion mid-pilot, what happens to open alerts and further data collection? | Product owner, with the regulatory adviser | Before the pilot |
| OQ-22 | Can monitoring and nudges be paused (for example during a hospital stay or travel), beyond marking days "exclude from baseline"? | Clinical partner | Before the pilot |
| OQ-23 | Staff screens: which devices (desktop, phone) must be supported? (Language answered in v0.2: English only.) | Product owner | — |
| OQ-24 | How long is data kept after the pilot ends? | Product owner, with the regulatory adviser | Before the pilot |
| OQ-25 | Who builds what? | Tech lead | — |
| OQ-26 | What is the total budget? | Product owner | — |
| OQ-27 | What reply does a staff member get on WhatsApp when their Acknowledge tap is not accepted (unregistered number, alert already owned, alert already resolved)? | Product owner | — |
| OQ-28 | What is the exact layout of the nurse/doctor dashboard? | Product owner, with the clinician | — |
| OQ-29 | If the first watch data doesn't arrive during the onboarding visit, what does the nurse do (wait, reschedule, enrol anyway)? | Clinical partner | Before the pilot |
| OQ-30 | Reminders and counting: Is the 12-hour sync nudge repeated? Is there a second check-in reminder if the patient hasn't checked in? Do 60-minute reminders for unresolved Urgent alerts repeat? How is a day with several check-ins shown and counted? | Product owner | — |
| OQ-31 | What are the expected results for the "late or out-of-order data" scenario, for example when late data shows a breach that has already ended? | Product owner, with the clinician | — |
| OQ-32 | When an active baseline drops below 10 valid days out of 14 (long data gaps), does it switch back to "Baseline building"? | Clinician | — |
| OQ-33 | How does a staff member recover access after losing their MFA device? | Product owner | — |
| OQ-34 | Details shown in the v2 screens that are not decided yet: Is staff sign-up by invitation only, and does an invitation expire? When does an on-call shift start and end (the screens show 09:00 to 09:00)? Does a doctor have to review health information a patient enters? Can a patient skip health questions, and what if setup isn't finished during the visit? What checks apply to date of birth and phone numbers, and can two patients share a mobile number? | Product owner, with the clinical partner | — |
| OQ-35 | Patient screens: Should patients see their watch SpO2 and other readings, or only their check-ins? What do Home and My progress show before the usual range exists (first 14 days) or before any watch data arrives? Do patients see their own alerts? | Product owner, with the clinician | — |
| OQ-36 | Sign-up and Garmin: what happens if a number the clinic doesn't have tries to sign up, or a signed-up number uses Sign up again? Is consent asked again if the notice changes or after it is withdrawn? Should Disconnect Garmin ask for confirmation, and is the care team told? Can setup finish without linking the watch? | Product owner, with the clinical partner | Before the pilot |

---

## Notes for SDD/TSD

These technical decisions came up in the grilling. They belong in the SDD and TSD, not the PRD.

- **Front end:** Next.js on Vercel. Server functions run in the Mumbai region (bom1) and handle screens and user actions only.
- **Back end:** Supabase in the Mumbai region:
  - Postgres for all data
  - Auth: patient phone login code; staff email + password + MFA
  - Row Level Security on every table, with tests that a nurse from another team gets nothing back
  - Realtime for live dashboard updates and new-alert banners
  - Edge Functions
  - Free tier for development; Pro for team testing with real data and for the pilot, so the project never pauses
- **Webhook receiver:** one Edge Function. Every webhook URL is pinned with `?forceFunctionRegion=ap-south-1`, and testing confirms it. It checks the signature, saves the raw payload to `inbound_events` with the sender's event ID (ignoring duplicates), and returns 200 straight away. ROOK and WhatsApp button replies arrive here.
- **Engine:**
  - pg_cron calls the engine Edge Function (pinned to Mumbai) every 30 seconds.
  - Each tick takes an advisory lock and handles a small batch, finishing well inside the function time limit. Leftovers wait for the next tick.
  - Each tick turns events into readings, checks rules (including time windows), advances escalation, and queues messages in the outbox.
- **Outbox and sender:** an outbox table, or Supabase Queues if simpler. The sender sends to WhatsApp, SMS and SES, retries, records delivery status, and moves messages that keep failing to "failed".
- **Atomic actions:** acknowledge (first wins), handover and escalation steps are SQL functions with row locks.
- **Heartbeat:** a heartbeat row each tick. No heartbeat for 2 minutes alerts the dev team.
- **Secret keys:** the Supabase service key is used only in Edge Functions, never in the browser or Next.js client code.
- **Patient login:** Supabase Send SMS hook to the Indian messaging provider. It tries a WhatsApp login template first, then falls back to SMS. Supabase test phone numbers with fixed codes are used during the POC.
- **Messaging:** MSG91 or Gupshup for WhatsApp and DLT SMS, with a WhatsApp utility template that has an Acknowledge quick-reply button. Email goes through AWS SES in Mumbai.
- **ROOK:**
  - Garmin is linked through ROOK's per-source authorizer endpoint, which returns an authorization URL, and ROOK's authorized-sources check.
  - No ROOK App is used for Garmin.
  - The simulator's payloads are built from real sandbox payloads.
- **Logs:** Vercel logs and Sentry are scrubbed of patient names, readings and symptoms before sending.
- **Clocks:** rules evaluate on the time data was recorded. Escalation uses wall-clock time.
- **Versioning:**
  - Thresholds, baseline settings and scenario files are version-controlled together.
  - Each test run records the versions it used.
  - Each baseline value records its source days.
- **Design records in the repo:**
  - risk register
  - requirement-to-test traceability
  - versioned thresholds
  - release notes

