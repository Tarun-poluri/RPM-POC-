# Stage 00 — Preflight (no repo creation, no history reset)

Check everything before changing anything. If any item fails, print one checklist and STOP.
- `node -v` (22) and `npm -v`; `npm install` succeeds.
- `project-docs/requirements/PRD.md` and `design-prompt.md` exist; the design artifact can be read.
- `.env.local` has every variable in `.env.local.example`. Check that each is non-empty; never print values.
- The Supabase project is in Mumbai (ap-south-1) and `DATABASE_URL` connects.
- The working tree is clean and `origin` is set.

Then switch to `adlc/build` (create it from `dev` if missing).
