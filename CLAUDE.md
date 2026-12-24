# @AGENTS.md
# @.claude/skills/frontend-standards.md
# @docs/rules/layout.md
# @docs/rules/components.md

# ADLC Auto-Local — POC flow

This is a POC built from the PRD with `/adlc-run` (`ADLC-GETTING-STARTED.md`).

- PRD: `project-docs/requirements/PRD.md` (source of truth). Design: `design-prompt.md`.
- Backend: Supabase (Mumbai) for Postgres, Auth, RLS, Realtime and Edge Functions; Drizzle for schema,
  migrations, seed and trusted server jobs. Signed-in requests use the Supabase client so RLS applies.
  This replaces the Axios/GraphQL data layer for new features.
- Real data only once a feature is wired. Forms use only `simple-react-validator`.
- Table and enum prefix: `APP_PREFIX` in `src/utils/constant.ts`.
- Project rules above (`AGENTS.md`, standards, layout, components) still apply.
- Branch `adlc/build` from `dev`. Never delete or re-initialise `.git`; never commit to `dev` or `main`.

## Patient data and secrets
- Invented data only (BR-90). Patient screens keep the 112/108 notice; no diagnostic wording.
- Messages show the patient code. Admins see no clinical data. No patient data in URLs or logs.
- `.claude/settings*.json` and `.env*` stay untracked. Check staged changes for tokens before committing.
