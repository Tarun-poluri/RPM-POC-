# Stage 06 QA report

Branch `feature/qa`, not committed. Checked by code review, a screenshot pass of every role's pages at 360px and
1440px, and the Playwright suite against a production build. Stage 07 results are at the end.

## A. Rubric results

| # | Rubric item | Scope | Result | Notes / fix |
|---|---|---|---|---|
| 1.1 | Loading state, disabled while pending | all forms | ⚠️ | "Please wait…" added to add patient, details, health, add medicine, consent, check-in, connect watch |
| 1.2 | Success and failure shown | global | ✅ | Toasts |
| 1.3 | No double submit | all forms | ✅ | Buttons are disabled while a request is in flight |
| 2.1 | Logout with confirm | all roles | ✅ | |
| 2.2 | Login works, role is clear | all roles | ✅ | |
| 2.3 | Locked-out user can recover | staff | ⛔ | Patient codes can be re-sent. Staff have no "Forgot password" (B-F3) |
| 2.4 | PRD screens reachable from navigation | all roles | ✅ | Screens left out by earlier decision are in `progress.md` |
| 2b | Shared confirm dialog on risky actions | global | ⚠️ | Added to resolve alert, exclude days, finish setup, disconnect Garmin |
| 3.1 | Every feature gives a visible result | main flows | ✅ | Exercised by the e2e suite. Watch and messaging are test mode and say so |
| 3.2 | Degraded features show a notice | watch, messaging | ✅ | |
| 3.3 | No dead buttons or links | all pages | ✅ | |
| 4.1 | Env vars documented and present | global | ⚠️ | Required ones are in `.env.local.example` and set. Not listed: `SIMULATOR_URL` (optional), `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_GRAPHQL_API_URL` (read by the old `utils/config.ts`). `ADMIN_SIGNUP_CODE` is still in `.env.local` but no longer read |
| 4.2 | Env vars on the deploy target | Vercel | ⚠️ | Not verified: no deploy checked |
| 4.3 | Missing optional key does not crash | webhook | ✅ | Code review: an empty `ROOK_WEBHOOK_SECRET` refuses all events. Not run without the key |
| 4.4 | Auth email links, shared templates | n/a | ✅ | The app sends no Auth email |
| 5.1 | Required fields, impossible values | all forms | ⚠️ | Health answers checked properly on the server; date rules added on "Exclude days" |
| 5.2 | Number fields take digits only | numeric inputs | ⚠️ | Added to the doctor's limit and starting baseline fields |
| 5.3 | Indian mobile, 10 digits | phone fields | ⚠️ | True for +91. Other country codes can be picked (C-5) |
| 5.4 | Long text does not break layout | pages shot | ✅ | Not tried with very long input on every field |
| 5.5 | Nothing pre-picked for gender | details | ✅ | |
| 5.6 | Validation messages red, readable, not stale | all forms | ⚠️ | Stale messages cleared after "Exclude days" succeeds |
| 5.7 | Eye button on passwords | sign-in, sign-up, team | ✅ | |
| 5.8 | Required `*` in red `<sup>` | all forms | ⚠️ | No `*` is used; optional fields say "(optional)" (C-3) |
| 6.1 | Lists update after create, edit, delete | team, on-call, patients, alerts, health | ✅ | |
| 6.2 | Empty, loading, error, populated states | data pages | ✅ | By code review and screenshots; the error state was not forced on every page |
| 7.1 | Protected routes and session on refresh | all roles | ✅ | |
| 7.2 | Role access | every endpoint | ✅ | New `e2e/role-access.spec.ts`: signed out 401, wrong role 403, other care team 404 |
| 7.3 | Every account path sets the role the guard reads | sign-up, team, seed | ✅ | |
| 7.4 | Auth redirect links, post-login redirect | staff, patient | ✅ | No redirect links are used; sign-in tested per role |
| 8.1 | No broken links, deep links work, active nav | all roles | ✅ | |
| 8b.1 | `error.tsx` in the app's design | global | ⚠️ | Added `src/app/error.tsx`. Not triggered in a browser |
| 8b.2 | `not-found.tsx` in the app's design | global | ⚠️ | Added `src/app/not-found.tsx`, with a test |
| 8b.3 | Loading boundary or equivalent | global | ✅ | NextTopLoader (C-2) |
| 9 | Data integrity, duplicates handled | team, on-call | ✅ | Staff are deactivated, never deleted; duplicates answer 409 with a message |
| 10.1 | RLS restricts data | all `rpm_` tables | ✅ | Every table has RLS; anonymous has no table grants (see B-F4 for one function) |
| 10.2 | No service key in the client bundle | `.next/static` | ✅ | |
| 10.3 | Server operations need auth | every endpoint | ⚠️ | True apart from the open admin sign-up (B-F2) |
| 11.1 | 360px and desktop | every page | ⚠️ | Tightened the phone nav and added a "Swipe sideways" hint to wide tables. Not re-shot afterwards; the responsive specs pass |
| 11.2 | Keyboard, labels, contrast, not colour only | every page | ✅ | Only low contrast found: decorative arrows on the start page |
| 11.3 | Existing components and tokens | new UI | ✅ | |
| 12 | No N+1, independent queries concurrent | services | ✅ | Code review; not timed with large lists |
| P.1 | 112/108 notice | patient screens | ✅ | |
| P.2 | Red flag shows call screen, opens Urgent alert | check-in | ✅ | |
| P.3 | No diagnostic wording | all screens | ✅ | |
| P.4 | Messages show patient code only | outbox | ✅ | |
| P.5 | Care teams isolated, admins see no clinical data | all | ✅ | |
| P.6 | Only doctors change thresholds, audited | limits | ✅ | |
| P.7 | Watch data alone never Urgent | engine | ✅ | |
| P.8 | Alert states not colour alone | alert screens | ✅ | |
| P.9 | No patient data in URLs, logs, storage | global | ⚠️ | Audit search puts the patient code in the query string (B-F5) |

## B. Open bug-hunt findings

Fixed:
- [fixed] Adding staff said "They set up their login code at first sign-in", a step that no longer exists.
- [fixed] `PUT /api/patient/health` stored `null` or `""` breathlessness as 0, and accepted no conditions. Now 400.
- [fixed] "Exclude days" kept its validation messages after saving, and had no checks in the browser for date order,
  future dates or the 31 day limit.
- [fixed] Four actions that cannot be undone ran on one click (resolve, exclude days, finish setup, disconnect).
- [fixed] Enter in the medicine fields submitted the whole health form; it now adds the medicine.
- [fixed] No branded error or "not found" page.
- [fixed] Submit buttons without a loading label; number fields that accepted letters.
- [fixed] Patient profile showed the date of birth without the year.
- [fixed] At 360px the last patient nav item was clipped, and tables gave no hint of hidden columns.
- [fixed] Start page said nurses get alerts "on WhatsApp"; it now says WhatsApp is in test mode.

Flagged (not changed):
- [flagged] F1. Staff MFA is removed, at the developer's request: email and password alone open patient records.
- [flagged] F2. Admin sign-up has no setup code, attempt limit or approval, and the start page links to it. Anyone who
  can reach the app can make a clinic admin, then a nurse, then read that nurse's team's patients. Restore before any
  public access or real data.
- [flagged] F3. Staff cannot reset or change a password. Needs a decision on who resets it and how.
- [flagged] F4. `rpm_is_signed_up` can be called without signing in, so anyone can test whether a phone number has an
  account. Sign-up relies on it; limiting it is a security decision.
- [flagged] F5. `GET /api/clinic-admin/audit?code=` carries the patient code (not a name) in the URL, as the SDD says.
- [flagged] F6. The seeded demo nurse `nurse@clinic.example` showed as Deactivated on the team screen. Not changed.
- [flagged] F7. A 2 minute engine heartbeat gap is recorded but nobody is told (BR-98, already in `progress.md`).

Noted:
- The team list holds many deactivated accounts left by earlier test runs (audit records are append-only).
- One test (`on-call`, about 30 remote calls) timed out once at 30 s under load and passed alone in 8.8 s. It now has
  90 s; no check changed.
- The `?redirect=` in the staff sign-in address is expected: it returns you to the page you asked for.
- Not shot: the setup checklist (no patient was "Setting up" in the team); the e2e suite does use it.
- A signed-out visit to an unknown address goes to staff sign-in, not the "not found" page.

## C. Assumptions made (review these)

Not committed separately: this run was told not to commit.

1. No confirm on Acknowledge (time-critical), Hand over, Retry message or form discard. To change: wrap the action in
   `ConfirmDialog`.
2. No `loading.tsx`: the top progress bar stands in, and a loading boundary would turn page 404s into 200s. To
   change: add `loading.tsx` to the slow route folders.
3. Required fields are not marked with `*`; optional ones are labelled. To change: add the mark in
   `components/ui/form-field.tsx`.
4. Wide tables scroll sideways on a phone with a hint, not a card layout. The doctor's limits table is the most
   awkward. To change: `components/ui/data-table.tsx`.
5. Country codes other than +91 stay allowed, as built. To change: remove the dropdown in
   `components/ui/phone-field.tsx` and tighten both server checks.
6. Confirm wording ("Yes, resolve" and so on) follows the existing sign-out dialog.

## D. Summary

Counting section A rows: 35 passed, 14 auto-fixed or noted as gaps, 1 failed (staff password recovery).
6 assumptions to review, 7 items flagged.

## Stage 07: test and build

| Command | Result |
|---|---|
| `npm run lint` | passed |
| `npx tsc --noEmit` | passed |
| `npm run build` | passed |
| End-to-end (`playwright test` against `next start -p 3100`) | 174 passed; scenarios 23 of 23 |

The full run was made before the last change (digits only in the doctor's two number fields). After it, the app was
rebuilt and the thresholds, smoke and responsive specs re-run: 40 passed. `npm run test:e2e` as written starts its
own dev server and was not used, because the developer's dev server was running.
