# Phase 5 — Watch data
Outcome: watch data arrives through one signed webhook and drives link status and gaps.
In scope: `/api/webhooks/rook` with signature check, raw storage, duplicate ids ignored, readings placed at recorded time; test-mode connect and disconnect (BR-103) setting link status; 12-hour sync nudge and 24-hour task; brand steps-only rule; "Not linked" on dashboards. No ROOK account: signature uses a secret from the environment, documented in `.env.local.example`.
Done check: FEAT-01 3-10,14,17; BR-01-05, 13, 14, 103. Tests: bad signature 401, duplicate counted once.
