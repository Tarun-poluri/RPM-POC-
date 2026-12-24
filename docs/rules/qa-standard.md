# QA Standard — ADLC Graft (RPM)

The fixed checklist QA verifies on **every change**. It is the **floor, not the ceiling**:
QA checks every item here that is relevant to what the change touches **and** keeps hunting for anything
else that broke. In Graft the priority is twofold: the new feature/fix works, AND nothing that already
worked is broken (regression).

**Stack-agnostic note:** some items below name a specific framework/stack (Next.js `error.tsx`,
Supabase RLS, Drizzle, `revalidatePath`, PKCE, etc.). Apply those **only when the project actually uses
that stack**. Otherwise translate the *intent* to whatever the project uses (REST/GraphQL/other) — the
principle holds; the mechanism differs.

---

## How QA uses this document

Graft QA (Stage 5) runs **two jobs together**, scoped to what the change touches plus a regression pass:

1. **Rubric pass (the floor).** Verify every relevant item in this document on the areas the change touches.
2. **Open-ended bug hunt (the ceiling).** Beyond this list, look for anything the change may have broken —
   crashes, console errors, broken flows in impacted areas.

Two lenses:
- **Code-review lens** — read the changed code + the existing patterns it sits in; confirm it follows the
  project's conventions and doesn't break neighbouring code.
- **Browser lens (Playwright)** — run the app (using the run command detected at onboarding) and drive it
  end-to-end: the new feature/fix works, AND the existing Playwright specs still pass (regression).

Rule for handling findings (Graft is interactive — ASK, don't assume):
- **Fix** safe, unambiguous gaps (a missing loading state, a clear bug in the new code). → `[fixed]`
- **ASK the developer** for anything unsure — an ambiguous convention, two viable approaches, unclear intent,
  or a fix that might affect existing behaviour. STOP and ask; do NOT guess a default. → `[ask]`
- **Flag only** (do NOT touch) for DESTRUCTIVE / IRREVERSIBLE / SECURITY-SENSITIVE things beyond the task's
  scope (deleting data, weakening auth, wide refactors). → `[flagged]`

Output: a **coverage report** (format at the bottom) — rubric results on the touched areas, the Playwright
new-spec + regression results, plus anything found, asked, or flagged.


## How to add a new rule (this is how the rubric improves)

When you find a bug — in any project — capture the **lesson**, not the incident, so it's caught forever:

1. Ask: *"What is the general version of this bug?"*
2. Write it as a **checkable standard** (something QA can verify true/false).
3. Add **one line** under the right category below.
4. Save it in the Graft overlay's `docs/rules/qa-standard.md` → every future Graft run checks it.

**Bug → rule examples:**
- Bug: "Date picker allowed a future date of birth." → Rule: *"Date inputs reject impossible values (no future DOB; no end-date before start-date)."*
- Bug: "Refresh logged me out." → Rule: *"Session persists across page refresh on all authenticated routes."*
- Bug: "Deleting a patient left their vitals behind." → Rule: *"Deletes cascade — no orphaned child records remain."*

**Guardrail:** keep rules **general and checkable**, not tied to one page.
- Good: *"All money values display with correct currency formatting."*
- Too narrow: *"The invoice total shows a $ sign."* (only helps that one page)

You can add rules yourself (edit this file) or ask the agent: *"Add a Graft rubric rule so this never repeats: [describe the bug]."* Rules stay READ-ONLY during a run — the agent fixes code and reports; humans curate the rubric between runs.

---

## The rubric

> Legend for the report: ✅ pass · ⚠️ gap (auto-fixed or noted) · ⛔ fail

### 1. Feedback & loading states
- [ ] Every submit / async control shows a **loading indicator** and is **disabled** while the action is pending. *(a real escape: some modals had no loader)*
- [ ] Success and failure of an action are visibly communicated (toast / inline message).
- [ ] The user can never double-submit a form (button disabled or guarded while in flight).

### 2. Core affordances (standard app controls)
- [ ] **Logout** exists and is reachable (default: sidebar or header or user menu), and uses the shared confirm dialog (see 2b.1). *(a real escape: no logout affordance existed)*
- [ ] Login works, and the logged-in state is clear (who am I, my role).
- [ ] A locked-out user can recover: the phone or email code can be re-sent, and any password sign-in has a working "Forgot password" flow.
- [ ] Every screen named in the PRD is reachable from the navigation.

### 2b. Confirmations on risky actions
- [ ] A **single, reusable confirm dialog component** exists and is used app-wide — not one-off dialogs re-built per screen.
- [ ] **Every destructive or irreversible action** goes through it before running: logout, delete/remove, cancel/discard unsaved changes, bulk actions, status changes that can't be undone, sign-out of others, etc.
- [ ] The dialog clearly states what will happen, names the item where relevant ("Delete patient John Doe?"), and has an explicit confirm + cancel; cancel is the safe default.
- [ ] No risky action fires on a single click without this confirmation.

### 3. Runtime-works / no silent failures
- [ ] Every feature **produces a visible result when used** — not just "the code exists." QA must actually use each main feature in the browser. *(a real escape: an AI feature was fully coded but silently did nothing because a required key was unset)*
- [ ] If a feature "degrades gracefully" on failure, it must still show a **visible notice** (e.g. "AI features unavailable — not configured"), never fail invisibly.
- [ ] No dead buttons/links (every control does something or is clearly disabled).

### 4. Config & environment
- [ ] **Every environment variable the code reads is documented** in the required-env list and present in `.env.local`. *(a real escape: an AI key was used in code but never listed, so it was missing at runtime)*
- [ ] Any env var needed at runtime is also set on the deploy target, not just local.
- [ ] The app does not crash or blank-screen when an optional integration key is absent — it degrades with a visible notice.

### 5. Forms & input validation
- [ ] Required fields are enforced with clear messages.
- [ ] Inputs reject impossible/invalid values (dates, numbers, emails, ranges).
- [ ] **Number-only fields (age, quantity, phone, amount, etc.) never accept letters or other non-numeric characters** — blocked at typing time (input type/pattern) and re-checked on submit, not just validated after the fact. *(a real escape: the "age" field accepted alphabet characters typed directly into it)*
- [ ] Phone fields are Indian mobile numbers: `+91` prefix, exactly 10 digits, and the validation message says so.
- [ ] Long text and unusual characters don't break layout or submission.
- [ ] **A required gender/sex selection control is never pre-picked to a value that visually reads as already selected** — whether rendered as a `<select>` dropdown or a custom toggle-button / segmented-control group, it must render on open with no option visually marked as chosen, and its underlying state must start at a real unselected value (not defaulted to one of the valid options), enforced the same way a required text input is. *(a real escape: a custom two-button gender toggle defaulted its state to one of the two options, and the toggle's own styling highlighted whatever the current state was — so an option appeared pre-selected on open even though the underlying type modeled only the two valid options with no unselected state to represent; the fix widened the type to allow a real blank state and required an explicit click before submit)*
- [ ] **Validation error messages are styled distinctly from normal text — red (error) color, not black/default, and at a consistent minimum readable size (14px)** — check every form's validation message styling, not just that a message appears. *(a real escape: a validation message appeared on failed input, but rendered in the default black text color and a smaller font size than the standard, so it did not visually read as an error)*
- [ ] **Every password input field has a show/hide toggle (eye icon) at the end of the field** — clicking it switches the field between masked and plain text so the user can check what they typed, on every password field app-wide (login, signup, reset/change password, etc.), not just some of them. *(a real escape: a password input shipped with no eye icon, so the user had no way to verify the password they typed)*
- [ ] **The required-field mark (`*`) on a form label is rendered inside a `<sup>` tag and colored red, not as a plain inline black/default character** — so it sits raised half a character above the baseline (via `<sup>`) AND visually reads as a required marker (red color), not blended into the label text. Check every form's required-field labels, not just one. *(a real escape: the `*` mark was plain text next to the label instead of `<sup class="text-red-...">*</sup>`, so it sat on the same line and in the same color as the label instead of appearing raised and red)*

### 6. Data states (every data view)
- [ ] **After any successful create, edit, or delete on a list/table page, the list reflects the change immediately — without a manual page refresh.** Verify on every listing page, not just one, and for all three mutation types, through BOTH flows the create/edit form can take:
  - **Modal/drawer opened from the list page** — verify it closes on success and does not show stale data if reopened.
  - **Separate page** (e.g. `/users/new`) — verify the full round trip: submit → the app navigates back to the list → the new/changed row is visibly there, with no manual refresh. A client-side navigation back to a server-rendered list can serve a cached pre-mutation payload, so the mutation must invalidate the list's cached data (`revalidatePath` / `revalidateTag`) or the client must force a re-fetch (`router.refresh()`) — a working modal case is NOT evidence this path works; test it separately.

  Also check the related states around the same refresh: for **pagination**, creating a new item while sitting on page 2+ still shows a clear success confirmation (toast/message) even though the new item may correctly belong on a different page (e.g. page 1, under a "newest first" sort) — and the item must actually be retrievable at its correct sorted position without a manual page refresh, not silently lost or only visible after a hard reload; conversely, **deleting the last row on the final page** must not strand the user on a now-empty page — it steps back to the previous page (or shows the empty state, never a blank page implying no results exist). An active **filter/search/sort** still shows an accurate result set (the item appears or disappears based on whether it actually matches, not stale pre-mutation results); any visible **count/total** (e.g. "42 users") updates along with the rows; and a **failed** create/edit/delete shows an error and leaves the list unchanged, with no phantom row added/removed. *(a real escape: clicking "Add user," filling the form, and submitting showed a success response, but the new user did not appear in the list until the page was manually refreshed)*
- [ ] **Empty** state (no data yet) is handled with a helpful message, not a blank/broken screen.
- [ ] **Loading** state is shown while data is fetched.
- [ ] **Error** state (fetch failed) is shown, not a crash or infinite spinner.
- [ ] **Populated** state renders correctly. Until an API exists, sample data from `src/utils/mock-data` passed as props is expected; once wired, no sample data remains.

### 7. Auth & session
- [ ] Protected routes are not accessible when logged out (redirect to login).
- [ ] Session persists across page refresh on authenticated routes.
- [ ] Role-based access works (e.g. admin-only screens blocked for non-admins).
- [ ] Every way of creating a user (sign-up, staff invite, seed) sets the role where `src/proxy.ts` reads it.
- [ ] **The post-login redirect to the authenticated home route is verified with a real sign-in for every account/role, watching the URL actually change — and given enough time to do so, not just a quick glance.** A client-side router transition (e.g. Next.js `router.push`) does not update the URL until the destination route finishes rendering server-side; if that route has no `loading.tsx` (see item 8) and its data fetching is slow (e.g. N+1 queries — see item 12), the redirect can look "stuck" for several seconds while it is actually still working. Diagnose a slow-looking redirect as a **slow destination page**, not a broken router — check the destination route's own render time and query pattern before concluding the navigation call itself is unreliable, and prefer fixing the real bottleneck (add `loading.tsx`, fix the N+1) over swapping in a hard page reload, which papers over the slowness without fixing it and gives up client-side navigation everywhere it's used. *(a real escape: the post-login redirect appeared to silently fail — verified only with a short wait — and was wrongly diagnosed as `router.push` intermittently not committing; the actual cause was the destination route missing a `loading.tsx` boundary combined with N+1 queries making its render take 8-12s, which a longer wait window and query-pattern check would have caught immediately)*

### 8. Navigation & routing
- [ ] No broken routes / 404s on links that should work.
- [ ] Back/forward and direct-URL access to a screen work (no blank page on refresh of a deep route).
- [ ] Active nav item reflects the current page.
- [ ] Every route segment that can throw has an `error.tsx` matching the app's own design system — a user never sees the framework's raw, unstyled default crash screen. *(a real escape: no `error.tsx` existed anywhere in the app — any unhandled error would show Next.js's generic default error screen with no branding)*
- [ ] A custom `not-found.tsx` exists and matches the app's design — a mistyped, expired, or deleted-record URL shows a friendly branded message, never the framework's bare default 404 page.
- [ ] Routes with a noticeable data-fetch delay have a `loading.tsx` (or equivalent skeleton/spinner) matching the app's design, so navigation never shows a blank white flash.

### 8b. Branded error & fallback surfaces
- [ ] Every route segment that can throw has an `error.tsx` matching the app's own design system — a user never sees the framework's raw, unstyled default crash screen. *(a real escape: no `error.tsx` existed anywhere in the app — any unhandled error would show Next.js's generic default error screen with no branding)*
- [ ] A custom `not-found.tsx` exists and matches the app's design — a mistyped, expired, or deleted-record URL shows a friendly branded message, never the framework's bare default 404 page.
- [ ] Routes with a noticeable data-fetch delay have a `loading.tsx` (or equivalent skeleton/spinner) matching the app's design, so navigation never shows a blank white flash.

### 9. Data integrity
- [ ] Deletes cascade correctly — no orphaned child records.
- [ ] Related records stay consistent after create/update/delete.
- [ ] Unique constraints (e.g. duplicate email) are handled with a clear message, not a raw DB error.

### 10. Security basics
- [ ] The server restricts data to the right role and patient (test as a user who should not see it).
- [ ] No secret keys or service-role keys exposed to the client bundle.
- [ ] Server-only operations aren't callable from the client without auth.

### 11. Responsive & basic accessibility
- [ ] Layout works at mobile width (no overflow, unusable controls, or cut-off content).
- [ ] Interactive elements are keyboard-reachable; inputs have labels.
- [ ] Text has reasonable contrast; nothing critical is color-only.

### 12. Query performance (server-rendered / DB-reading pages)
- [ ] **No N+1 queries** — a page never re-runs the same per-item lookup (e.g. one query per row in a loop) for a list of records; batch it into a single query keyed by ID (e.g. `inArray` + group in memory) instead. Time the page with a realistic-sized list, not just 1-2 rows, since N+1 cost scales with data volume.
- [ ] **Independent queries that don't depend on each other's results run concurrently** (`Promise.all`), never as an unnecessary sequential `await` chain — including inside a `for` loop over a list, where each iteration's queries should run alongside the other iterations', not block them. *(a real escape: several pages awaited 3-4 unrelated queries one after another, and one page ran a `for...await` loop per patient where each patient's whole chain of queries had to finish before the next patient's could start — turning what should be one round-trip's worth of latency into several seconds per page load)*

---

### 12b. Design-system reuse (no new themes, no duplicate components)
- [ ] **New UI reuses the project's existing components** — no duplicate component is created when one exists that could be reused or extended (a new component only when the developer approved it). *(seeded: Graft created its own components instead of using the project's)*
- [ ] **No new theme values are introduced** — colors, fonts, sizes, spacing, radii and shadows all come from the project's existing tokens/classes; no raw hex, arbitrary px, or inline styles. *(seeded: Graft created its own theme instead of using the project's)*
- [ ] No UI library, CSS framework, or styling approach is added that the project doesn't already use.
- [ ] The new/changed screen is visually consistent with an existing comparable screen (same buttons, inputs, spacing, typography, states).

### 13. Graft regression & change safety (brownfield)
- [ ] The new feature/bug-fix has a **Playwright spec that passes** — and for a bug, a spec that **failed before** the fix and passes after.
- [ ] **All existing Playwright/tests still pass** — the change introduced no regression.
- [ ] **Every acceptance criterion is covered by at least one test case**, and none is marked met without a passing test behind it.
- [ ] **No existing test was edited, deleted, skipped, or loosened to make it pass** — any change to an existing test was approved by the developer and is listed in the change report.
- [ ] Existing features in the **impacted area** still work when exercised in the browser (not just the new one).
- [ ] The change introduces **no new console errors/warnings** in the areas it touches.
- [ ] The change **follows the project's existing conventions** (data layer, components, naming, styling) — it reads like it was always part of the app.
- [ ] Any **new env var / config** the change introduces is documented where the project documents env, and noted in the change report.
- [ ] The change stays **within the task's scope** — no unrelated files rewritten, no opportunistic refactors, no dependency bumps unless the task asked for them.

### 14. RPM patient safety & privacy
- [ ] Every patient screen shows the emergency notice (112/108) or the call-now action.
- [ ] A "much worse" answer always leads to the call-now screen.
- [ ] No wording diagnoses or advises treatment; readings are flagged for clinician review.
- [ ] Messages and notifications show the patient code, never a name.
- [ ] Clinic admin and platform admin screens show no readings or symptoms.
- [ ] Only doctors can change patient limits, and each change records who made it.
- [ ] Urgent / Review / OK states are shown with text or an icon, not colour alone.
- [ ] No patient data in URLs, console output or browser storage.

---

## Coverage report format (QA writes this to `graft-docs/tasks/<slug>/change-report.md`)

**A. Rubric results** — one row per item, marked per screen (or globally where the item is app-wide):

| # | Rubric item | Scope | Result | Notes / fix |
|---|-------------|-------|--------|-------------|
| 1.1 | Loading state on submit | all forms | ⚠️ | added to enroll-modal, manual-vitals-modal (were missing) |
| 2.1 | Logout with confirm | global | ⚠️ | added to header user menu |
| 2b.1 | Shared confirm dialog on risky actions | global | ⚠️ | added reusable ConfirmDialog; wired to logout + all deletes |
| 3.1 | Feature produces result at runtime | AI copilot | ⛔ | coded but required AI key not set — see 4.1 |
| 4.1 | Env vars documented + present | global | ⛔ | AI key used in code, missing from required list & .env.local |
| ... | ... | ... | ✅/⚠️/⛔ | ... |

**B. Open bug-hunt / regression findings** — anything found beyond the rubric:
- [fixed] short description + what was changed
- [ask] short description + the question put to the developer + their answer
- [flagged] short description + why it needs a human decision

**C. Asks (answered during the run)** — every `[ask]`: the question + the developer's decision.

**D. Summary line** — counts: `X passed · Y fixed · A asked · Z flagged`.

---

*This is a living document. Every new escape becomes a one-line rule here so the same class of miss never repeats.*
