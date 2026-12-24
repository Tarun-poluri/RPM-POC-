# Graft — Stage 3: Think like a senior QA → approve test cases → write the Playwright spec (up front)

Goal: define "done" as a set of passing e2e tests BEFORE implementing (test-first), with coverage a senior
human QA would sign off on — not just the happy path.

## Ensure Playwright is available
- Playwright is set up: `playwright.config.ts`, specs in `e2e/`, `npm run test:e2e` (installed Chrome, port 3100).
  Import routes from `src/utils/constant.ts`; never hardcode them. See `e2e/smoke.spec.ts`.

## Step 1 — Think like a senior QA: enumerate the test cases
Work from the **acceptance criteria**, the grilling **Decisions** and the **impact + risk list** in
`tasks/<slug>/plan.md`, and the
QA rubric (`docs/rules/qa-standard.md`). Go through every category below and list the cases that apply.
Skip a category only if it genuinely doesn't apply to this change — say so in one word ("n/a").

- **Happy path** — the main flow works end to end with valid input.
- **Validation & edge inputs** — required fields empty, too long, special characters, whitespace-only,
  wrong formats (email/phone/number), boundary values (min/max, zero, negative).
- **Error paths** — wrong credentials, API returns an error, server 500, network failure / timeout, duplicate
  record. (Use `page.route` to simulate API/network failures when the real backend can't be made to fail.)
- **Auth & permissions** — logged-out access is blocked/redirected; a role that shouldn't see/do it can't;
  session survives a page refresh.
- **Data states** — empty, loading, error, and populated states all render correctly.
- **Navigation** — refresh on the page, back/forward, direct URL to a deep route.
- **After-action behavior** — success message shown, list/data refreshes after create/update/delete,
  no double-submit, button disabled while pending.
- **Neighbors (regression risk)** — each existing flow named in the plan's risk list gets at least one check
  that it still works.
- **Rubric items** — every rubric item relevant to this change becomes a test case where it can be automated
  (e.g. loading state on submit, confirm dialog before delete).

For each case, mark it **[auto]** (goes in the spec) or **[manual]** (a spec can't verify it well — e.g. reading
a real email inbox, a visual-judgment check). Manual cases become a short checklist for the developer.

## Step 2 — Show the case list and get approval (ask, don't guess)
- Write the list to `graft-docs/tasks/<slug>/test-cases.md` — one line per case, with an ID and the acceptance
  criterion it proves:
  `TC-01 [auto] → AC-1  Happy path — valid email submits and shows "check your inbox"`
  `TC-02 [auto] → AC-2  Unknown email shows the neutral message, no account leak`
  `TC-09 [manual] → AC-3  Reset email arrives; link works once then expires`
  Cases that protect neighbor flows (regression) link to `→ regression` instead of an AC.
- **Coverage check — every AC must have at least one test case.** At the top of `test-cases.md`, write a
  coverage map: `AC-1: TC-01, TC-05 · AC-2: TC-02 · AC-3: TC-09 (manual only)`. If any AC has NO case, add one.
  If an AC can only be checked manually, say so clearly — the developer must know it isn't automated.
- Show it to the developer compactly (coverage map first) and ask: **"Anything to add, remove, or change?"**
  Wait for the answer.
- If a case's expected result is unclear (e.g. what message should show), ASK — never invent the expectation.

## Step 3 — Write ALL approved [auto] cases into the spec
- One `test()` per case, with the ID in the title (`TC-02 wrong password shows error`) so results map back.
- Group with `test.describe` by category. Follow the project's existing selectors/testing patterns.
- **Test data:** use clearly-marked test data (e.g. `graft-test-` prefix) and clean up what tests create, so
  runs don't depend on leftovers or pollute a shared backend.
- **Feature:** the cases will fail now (not built yet) — expected; implementation makes them pass.
- **Bug:** the reproduce case MUST fail now, demonstrating the bug. Do not fix the bug in this stage.

## Step 4 — Confirm the app runs for tests
- Using the run command + env from onboarding, confirm Playwright can start/reach the app and run the spec once.
  If it can't start the app or needs env/services you don't have, ASK. Do not guess env values.

## Finish
- Leave the spec + `test-cases.md` UNCOMMITTED in the working tree (no commits during the run).
- Checkpoint Stage 3 done in `graft-docs/tasks/<slug>/progress.md`.
- Token note: keep the case list one line per case. Thinking deeply ≠ writing long — the depth goes into
  WHICH cases you find, not how many words describe them.
