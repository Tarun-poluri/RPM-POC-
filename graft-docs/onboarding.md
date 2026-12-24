# Onboarding — RPM (COPD remote patient monitoring POC)

## Stack
Next.js 16.2.3 App Router (read `node_modules/next/dist/docs/` first), React 19.2.4 with React Compiler,
TypeScript strict, Tailwind v4, Redux Toolkit. Node 22.

## Run and check
- Dev: `npm run dev` (port 3000). Tests: `npm run test:e2e` (port 3100, installed Chrome).
- `npx tsc --noEmit`, `npx eslint <files>`, `npm run build`.
- Env: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_GRAPHQL_API_URL` (`src/utils/config.ts`). Screens run without them.

## Structure
- `src/app/(public)/` start page, patient and staff sign-in. One folder per role: `patient/`, `nurse/`,
  `doctor/`, `clinic-admin/`, `platform-admin/`, each with its own layout.
- `src/components/{ui,hoc,<module>}`; module-only pieces in `<module>/ui`. Nurse and doctor share `staff/`.
- Route constants: `src/utils/constant.ts`. Sample data: `src/utils/mock-data/`, passed to screens as props.

## Data layer (present, not used by any screen yet)
- Axios: `src/utils/axios-config/`, wrappers in `src/store/server-api-action/`.
- GraphQL: `src/utils/graphql/` (`graphql-request`, server actions). Auth slice: `src/store/`.
- Which one a new feature uses is not decided: ASK.

## Auth and routing
- Not enforced. `src/proxy.ts` body is commented out and its matcher is only `/`.
- `src/utils/proxy-services.ts` still has roles from a template (admin, educator, student).

## Forms
Uncontrolled or local state. Project rules call for `simple-react-validator`, which is not installed.

## Tests
Playwright only: `e2e/smoke.spec.ts`. No Jest setup.

## Known gaps (not regressions)
No API wiring, validation, confirm dialog, `error.tsx`, `not-found.tsx` or `loading.tsx`. Some buttons do
nothing. `npm run lint` reports errors in template files (`types/`, `utils/`, interceptors).
