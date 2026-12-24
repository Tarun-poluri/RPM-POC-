# ADLC (POC) — getting started

Adapted from Bitcot's ADLC Auto-Local (`bitcot/ADLC-NextJs-Supabase`, commit f599d14) for this repo.

## Before the first run
1. Create a Supabase project in **Mumbai (ap-south-1)**, used only for this POC.
2. In Supabase Auth, add test phone numbers with fixed codes.
3. `copy .env.local.example .env.local` and fill it in. Do not paste keys into chat.
4. `npx supabase login` (needed to deploy the alert engine).
5. Commit your changes so the tree is clean.

## Run
Open Claude Code in this folder (restart it if it was already open) and type `/adlc-run`.
It stops for real blockers; run `/adlc-run` again to resume.

## Differences from the template
- Keeps this repository: no history reset, no new GitHub repo. Commits and pushes to `adlc/build` from `dev`.
- UI already exists, so stage 01 only fills gaps.
- Signed-in requests go through row-level security; Drizzle is for schema, seed and server jobs.
- No committed admin password. No deploy stage. No gstack; QA uses Playwright.
