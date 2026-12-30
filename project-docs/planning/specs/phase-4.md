# Phase 4 — Alert workflow and dashboards
Outcome: alerts are escalated, acknowledged, handed over and resolved from real dashboards.
In scope: outbox notifications (test mode) at 0/10/30 minutes; working hours, holidays, 11 am rule; acknowledge (first wins), handover, resolve with outcome and note, 60-minute reminder; nurse and doctor Today with counts, task list and new-alert banner without reload; alert page with rule, values, window and history; time to acknowledge and false-alarm rate, excluding simulated patients; doctor's limits screen with reason, audited, and starting baseline; exclude days from the patient page.
Data: alerts, alert_events, outbox, patient_thresholds.
Edge cases: two acknowledgements at once; resolve by a non-owner; nurse cannot change limits (403).
Done check: FEAT-04 1-7,9,14,15; FEAT-05 1,6-14; FEAT-06 1,2,5,8-13; FEAT-09; BR-31-36, 43, 45, 48-55, 65, 66.
