# @AGENTS.md
# @.claude/skills/frontend-standards.md
# @docs/rules/layout.md
# @docs/rules/components.md

# ADLC Auto-Local — POC flow

This is a POC built from the PRD with `/adlc-run` (`ADLC-GETTING-STARTED.md`).

- PRD: `project-docs/requirements/PRD.md` (source of truth). Design: `design-prompt.md`.
- Backend: Supabase (Mumbai) for Postgres, Auth, RLS, Realtime and Edge Functions; Drizzle for schema,
  migrations, seed and trusted server jobs. The browser never calls Supabase.
  Screens call action files (`src/store/actions/`), which call endpoints (`src/app/api/**/route.ts`). Business
  logic lives in `src/server/`, which uses the Supabase client with the user's session so RLS applies.
  Server pages read data through GET endpoints before rendering; screens write through actions that store the
  reply in Redux and report it with a toast. Public env values are declared in `next.config.ts`.
  API calls go through `src/store/server-api-action/` and `src/utils/axios-config/`; schema and policies are in
  `src/db/schema.ts`, migrations in `src/supabase/migrations/`. Components and pages use `export default function`.
  Each action is one thunk with `try`/`catch` that dispatches to a reducer. Loading and error stay in component
  `useState` (never in reducers), with `try`/`catch`/`finally` around the dispatch. Component prop types go in
  `src/types/components/`.
  This replaces the external Axios/GraphQL backend for new features.
- `src/proxy.ts` guards every non-public page by role (`src/utils/route-guard.ts`) and refreshes the session.
  Errors and successes are shown as toasts only. Endpoints answer with the matching HTTP status.
  Every module uses the sidebar in `src/components/ui/app-sidebar.tsx`.
- Real data only once a feature is wired. Forms use only `simple-react-validator`.
- Table and enum prefix: `APP_PREFIX` in `src/utils/constant.ts`.
- Project rules above (`AGENTS.md`, standards, layout, components) still apply.
- Branch `adlc/build` from `dev`. Never delete or re-initialise `.git`; never commit to `dev` or `main`.

## Patient data and secrets
- Invented data only (BR-90). Patient screens keep the 112/108 notice; no diagnostic wording.
- Messages show the patient code. Admins see no clinical data. No patient data in URLs or logs.
- `.claude/settings*.json` and `.env*` stay untracked. Check staged changes for tokens before committing.
