# Phase 3 — Alert rules, baseline, engine
Outcome: check-ins and watch values raise the right alerts and tasks.
In scope: versioned placeholder thresholds in one file seeded to `threshold_versions`; red-flag check-in → Urgent; critical manual SpO2 → Urgent; sustained watch breach → Review; baseline (median, spread, 10 of 14, exclusions, frozen while alert open); one open alert per patient and rule; Review raised to Urgent by a check-in; missed check-in and data gap tasks; `rpm_engine_tick()` on `pg_cron` with heartbeat; patient sees call-112/108 for red flags.
Out of scope: notifying and escalation, dashboards.
Data: threshold_versions, patient_thresholds, baseline_exclusions, starting_baselines, alerts, alert_events, tasks, heartbeats.
Edge cases: single reading never alerts; watch data alone never Urgent; late data; re-run is idempotent.
Done check: FEAT-02 1-7,9-12,14-16; FEAT-03 1-9,13; FEAT-08 1,2; BR-07-12, 14, 16, 17, 19-28, 61. SQL-level tests per rule.
