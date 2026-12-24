# QA Standard — ADLC Auto-Local (RPM POC)

The fixed checklist QA verifies on **every** project. It is the **floor, not the ceiling**:
QA must check every item here **and** keep hunting for anything else that is broken.

---

## How QA uses this document

QA (Stage 06) runs **two jobs together**:

1. **Rubric pass (the floor).** Verify every item in this document. This is the guaranteed baseline —
   the known essentials that must never be missed.
2. **Open-ended bug hunt (the ceiling).** Beyond this list, freely explore the app — code review +
   real browser click-through — looking for crashes, hangs, broken logic, console errors, or anything
   that feels wrong. The rubric does NOT limit the hunt; QA still tests like a skeptical human tester.

Two lenses are used for both jobs:
- **Code-review lens** — read the built code for consistency/completeness (e.g. do ALL forms share the
  loading pattern; is every required env var documented). Catches gaps a click can't see.
- **Browser lens** — drive the running app (gstack `/qa` if available, else the Playwright fallback) to
  confirm things actually work at runtime (features return results, forms submit, nav works).

Rule for handling findings (non-blocking):
- **Fix** safe, unambiguous gaps (e.g. add a missing loading state, add the shared confirm dialog). → `[fixed]`
- **Solve + document the assumption** for judgment calls that are SAFE/reversible/cosmetic (placement,
  wording, which standard control). Implement a sensible default, isolate the commit, and record it under
  **"Assumptions made (review these)"** so you can change or revert it. → `[assumed]`
- **Flag only** (do NOT guess) for DESTRUCTIVE / IRREVERSIBLE / SECURITY-SENSITIVE judgment calls
  (deleting an entity, exposing data, weakening auth/RLS). → `[flagged]`
- Never pause. A human reviews the Assumptions + Flagged sections later.

Output: a **coverage report** (format at the bottom) showing every rubric item as pass / gap / fail per
screen, plus a list of anything found during the open hunt.

---

## How to add a new rule (this is how the rubric improves)

When you find a bug — in any project — capture the **lesson**, not the incident, so it's caught forever:

1. Ask: *"What is the general version of this bug?"*
2. Write it as a **checkable standard** (something QA can verify true/false).
3. Add **one line** under the right category below.
4. Commit it to the template repo → every future project inherits it.

**Bug → rule examples:**
- Bug: "Date picker allowed a future date of birth." → Rule: *"Date inputs reject impossible values (no future DOB; no end-date before start-date)."*
- Bug: "Refresh logged me out." → Rule: *"Session persists across page refresh on all authenticated routes."*
- Bug: "Deleting a patient left their vitals behind." → Rule: *"Deletes cascade — no orphaned child records remain."*

**Guardrail:** keep rules **general and checkable**, not tied to one page.
- Good: *"All money values display with correct currency formatting."*
- Too narrow: *"The invoice total shows a $ sign."* (only helps that one page)

You can add rules yourself (edit this file) or ask the agent: *"Add a rubric rule so this never repeats: [describe the bug]."*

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
- [ ] A locked-out user can recover: phone and email codes can be re-sent, and staff password sign-in has a working "Forgot password" flow.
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
- [ ] Any env var needed at runtime is also pushed to the deploy target (Vercel), not just local.
- [ ] The app does not crash or blank-screen when an optional integration key is absent — it degrades with a visible notice.
- [ ] **Any Supabase Auth email link (invite, password reset, magic link) resolves to the deployed app URL, not `localhost`** — verify the project's Redirect URLs allow-list includes the production domain (e.g. `https://*.vercel.app/**` on a shared multi-tenant project) before relying on `redirectTo`, and confirm by actually generating a link and inspecting where it points. *(a real escape: invite emails linked to `localhost:3000` in production because the shared Supabase project's Redirect URLs allow-list didn't include the deploy domain)*
- [ ] **On a shared multi-tenant backend (one Supabase project reused across POCs), no project hardcodes its own branding into a shared, project-agnostic asset** (e.g. an Auth email template). Project identity (app name, accent color, initial/logo) is passed as per-call metadata — e.g. `data: { app_name, app_accent_color }` on `inviteUserByEmail` — and the shared template reads it via `{{ .Data.* }}` with a neutral fallback, so every project renders correctly without editing the shared template. *(a proactive standard, set before any cross-project branding conflict actually occurred, so no project ever has to touch the shared template)*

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
- [ ] **Populated** state renders correctly with real data (no mock data).

### 7. Auth & session
- [ ] Protected routes are not accessible when logged out (redirect to login).
- [ ] Session persists across page refresh on authenticated routes.
- [ ] Role-based access works (e.g. admin-only screens blocked for non-admins).
- [ ] **Every code path that creates a new authenticated user (self-serve signup, admin invite, seed script) sets the role in the SAME field the route-guard middleware actually reads it from** — if middleware checks `app_metadata.role` (JWT-based, no DB call), a signup/invite path that only sets `user_metadata.role` (or a DB profile row) leaves that user permanently unable to reach their own role's protected routes despite a fully valid session. Verify by creating a user through EVERY such path, not just the seed script, and logging in as each. *(a real escape: the seed script correctly set `app_metadata.role` via a dedicated admin call, but the app's own real enrollment/invite endpoint never did — every user created through the actual product UI could authenticate but was bounced back to login from every protected route)*
- [ ] **Any page that completes a Supabase Auth flow via a redirect link (invite, password recovery, magic link) actually establishes a working session on that page** — test the real link end-to-end (not just that Supabase accepted it), then confirm the resulting session survives a follow-up request. If the browser client uses PKCE flow (default with `@supabase/ssr` for SSR cookie sessions), it only auto-detects a `?code=` param; admin-generated invite/recovery links redirect with session tokens in the URL **hash fragment** instead, which PKCE-mode `detectSessionInUrl` never reads — the page must explicitly parse the hash and call `setSession()` as a fallback. *(a real escape: an invite/reset-confirm page showed "invalid or expired" for links Supabase had just issued as fully valid, because the hash tokens were silently never read)*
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
- [ ] Row-Level Security policies actually restrict data to the right users (test as a non-owner).
- [ ] No secret keys or service-role keys exposed to the client bundle.
- [ ] Server-only operations aren't callable from the client without auth.

### 11. Responsive & basic accessibility
- [ ] Layout works at mobile width (no overflow, unusable controls, or cut-off content).
- [ ] Interactive elements are keyboard-reachable; inputs have labels.
- [ ] Text has reasonable contrast; nothing critical is color-only.
- [ ] New UI reuses the project's existing components; no duplicate component is created when one exists.
- [ ] No new theme values are introduced — colors, fonts, spacing and radii come from the project's existing tokens.

### 12. Query performance (server-rendered / DB-reading pages)
- [ ] **No N+1 queries** — a page never re-runs the same per-item lookup (e.g. one query per row in a loop) for a list of records; batch it into a single query keyed by ID (e.g. `inArray` + group in memory) instead. Time the page with a realistic-sized list, not just 1-2 rows, since N+1 cost scales with data volume.
- [ ] **Independent queries that don't depend on each other's results run concurrently** (`Promise.all`), never as an unnecessary sequential `await` chain — including inside a `for` loop over a list, where each iteration's queries should run alongside the other iterations', not block them. *(a real escape: several pages awaited 3-4 unrelated queries one after another, and one page ran a `for...await` loop per patient where each patient's whole chain of queries had to finish before the next patient's could start — turning what should be one round-trip's worth of latency into several seconds per page load)*

---

### RPM patient safety & privacy
- [ ] Every patient screen shows "Not an emergency service - call 112/108" (BR-58).
- [ ] A red-flag answer shows the call screen and opens an Urgent alert (BR-61).
- [ ] No wording diagnoses, detects or predicts (BR-57, BR-100).
- [ ] Messages show only the patient code (BR-37); nudges carry no clinical content (BR-38).
- [ ] A nurse of another care team gets nothing back; admins see no clinical data (BR-81, BR-83).
- [ ] Only doctors change thresholds, with a reason, audited (BR-66).
- [ ] Watch data alone never raises an Urgent alert (BR-10).
- [ ] Alert states are shown with text or an icon, not colour alone.
- [ ] No patient data in URLs, console output, logs or browser storage (BR-91).

## Coverage report format (QA writes this to `project-docs/qa/stage-06-qa-report.md`)

**A. Rubric results** — one row per item, marked per screen (or globally where the item is app-wide):

| # | Rubric item | Scope | Result | Notes / fix |
|---|-------------|-------|--------|-------------|
| 1.1 | Loading state on submit | all forms | ⚠️ | added to enroll-modal, manual-vitals-modal (were missing) |
| 2.1 | Logout with confirm | global | ⚠️ | added to header user menu |
| 2b.1 | Shared confirm dialog on risky actions | global | ⚠️ | added reusable ConfirmDialog; wired to logout + all deletes |
| 3.1 | Feature produces result at runtime | AI copilot | ⛔ | coded but required AI key not set — see 4.1 |
| 4.1 | Env vars documented + present | global | ⛔ | AI key used in code, missing from required list & .env.local |
| ... | ... | ... | ✅/⚠️/⛔ | ... |

**B. Open bug-hunt findings** — anything found beyond the rubric:
- [fixed] short description of bug + what was changed
- [assumed] short description + the default chosen (also listed in C)
- [flagged] short description + why it needs a human/design decision

**C. Assumptions made (review these)** — every `[assumed]` judgment call:
- what QA did · the assumption · how to change it  (each in its own `adlc(qa-assumption):` commit)

**D. Summary line** — counts: `X passed · Y auto-fixed · A assumed (review) · Z flagged for review`.

---

*This is a living document. Every new escape becomes a one-line rule here so the same class of miss never repeats.*
