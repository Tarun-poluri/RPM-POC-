# TSD — RPM Dashboard POC

## Stack
Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Redux Toolkit, Axios,
simple-react-validator, Supabase (Postgres, Auth, RLS, Realtime, pg_cron), Drizzle, Playwright.

## Folder structure
`src/app` pages and `api/<role-or-domain>/**/route.ts` · `src/components/<module>` · `src/server/<domain>`
(service and validation) · `src/store/actions`, `reducers` · `src/types` · `src/utils` · `src/db` ·
`src/supabase/migrations`.

## Key decisions
- Staff endpoints live under `/api/staff`, `/api/clinic-admin`, `/api/platform-admin`; patient ones stay.
- Responses are `{ success, message, data }` with 200, 201, 400, 401, 403, 404, 409, 429 or 500.
- Toasts only for success and failure; field messages under inputs.
- Mock data in `src/utils/mock-data` is removed module by module as each is wired.

## Data access
User requests use the `@supabase/ssr` client with the user's session. Drizzle is only for migrations, seed and
scripts. Every table has RLS. Actions that race (acknowledge, hand over, resolve, escalate) are SQL functions
with row locks. New migrations are generated or `--custom`; applied ones are never edited.

## Engine and escalation
`pg_cron` calls `rpm_engine_tick()` every 30 seconds under an advisory lock: evaluate rules, open or update
alerts, advance escalation (0, 10, 30 minutes; 1, 2, 3 in the demo team only), add tasks, queue outbox rows,
record a heartbeat. Rules use recorded time; escalation uses real time (BR-97). Dashboards poll, and use
Realtime where a banner is needed.

## Non-functional
India region only. No patient data in logs or URLs: URLs carry ids, messages carry the patient code.

## Forms and validation
`simple-react-validator` in a ref inside each form component, redrawn with `forceUpdate`. Endpoints check again on the server.