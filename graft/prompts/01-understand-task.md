# Graft — Stage 1: Understand → GRILL the developer → ordered sub-steps

Goal: understand the codebase enough for THIS task, resolve every open decision with the developer via the
`grilling` skill, then turn the task into a small ordered plan — all before writing any code.

## Step 1 — Read the task
- The task text (inline from `/graft-run`, or `graft-task.md`) — a ticket, a feature PRD, or "fix this bug".
- The design for the screens involved: see `design-prompt.md`. Match it using the project's existing components
  and tokens; only use the `frontend-design` skill for genuinely new, design-less UI.
  existing components/tokens; only use the `frontend-design` skill for genuinely new, design-less UI.

## Step 2 — Understand the codebase ENOUGH FOR THIS TASK (not a quick glance)
- Start from the project map in `graft-docs/onboarding.md` (stack, structure, conventions, data layer) AND the
  **design-system inventory** `graft-docs/design-system.md` (theme tokens, component catalog, reference files).
- Then **trace everything this change touches and connects to**: the routes/screens involved, the components
  they use, the data layer for that area, shared/common code, and similar existing features to mirror.
- Read enough that you could explain how the affected flow works today. If an area is too unclear to plan
  safely (e.g. two similar flows and you can't tell which applies), that becomes a question in Step 3 — never
  guess your way past it.

## Step 3 — GRILL the developer (the interview)
Use the `grilling` skill to resolve the open **decisions** for this task. Follow its rules exactly:
- **One question at a time**, waiting for the answer before the next. Never batch questions.
- **Give your recommended answer** with each question, so the developer can simply agree.
- **Look up FACTS yourself** in the codebase/filesystem (what exists, how it's currently done, which component
  is used) — only ask the developer about **decisions** that are genuinely theirs.
- Walk the decision tree, resolving dependencies between decisions one by one.
- **Do not act until the developer confirms shared understanding.**

Cover at minimum this Graft agenda (skip any item you can answer from the code — that's a fact, not a decision):
- **Scope** — what's in and explicitly out of this change.
- **Existing flows touched** — which current flow/screen/shared code this affects; anything that must NOT change.
- **Edge cases & scenarios** — empty/error/permission/failure paths ("what if the email fails to send?").
- **Behavior choices** — placement, wording, limits, expiry, defaults, which roles can use it.
- **Data & validation rules** — required fields, formats, limits; any schema/API change needed.
- **Design & reuse** — which EXISTING page/pattern this should mirror, and which existing components it should
  use (name them from `design-system.md`). If the task needs a UI element the project does NOT have, ASK:
  *extend the existing X, or create a new component?* — never decide this silently.
- **Ambiguities** — anything in the task text with more than one reasonable reading.

## Step 4 — Write the plan (to `graft-docs/tasks/<slug>/plan.md`)
1. **Decisions** — every answer the developer gave during grilling (the record of what was chosen and why).
2. **Acceptance criteria** — 3–8 short, plain statements of what "done" means, built from the task and the
   Decisions. Each has an ID and describes an outcome the user/business can observe — not code details:
   `AC-1 A user can request a password reset by entering their email.`
   `AC-2 A wrong or unknown email shows a clear message and does not reveal whether the account exists.`
   `AC-3 The reset link works once, then expires.`
   Rules: one outcome per criterion; testable (true/false); include the important failure/permission outcomes,
   not only the happy path; nothing the developer didn't agree to. For a **bug**, include an AC for the fixed
   behavior AND one for "nothing nearby broke".
3. **Affected code** — the files/modules/routes this change touches.
4. **Ordered sub-steps** — small, sequential steps. **Each step must name the existing components it will
   use and the existing file it mirrors** (from `design-system.md`). Example ("add forgot-password"):
   (1) add link + route — mirrors `app/(auth)/login/page.tsx`;
   (2) reset-request form — uses `components/ui/Input`, `components/ui/Button`, mirrors the login form;
   (3) wire reset via the project's existing data layer (same pattern as login);
   (4) confirm page — mirrors the login page shell; (5) Playwright spec for the flow.
5. **Reuse plan** — an explicit list: components reused (with paths), theme tokens/classes used, and any
   NEW component the developer approved (with the reason it couldn't be reused/extended). If this list is
   empty of reuse for new UI, something is wrong — go back and look again.
6. **Impact + risk list** — what each step touches, and what existing behavior could break (regression risk).
7. For a **bug**: expected vs actual behavior and the suspected cause, to reproduce in a spec.

## Step 5 — Confirm the plan
Show the **acceptance criteria** and the sub-step list + approach. Ask the developer to confirm the criteria
specifically ("Is this what 'done' means?") — add, remove, or reword as they say. Their confirmation of shared
understanding (end of grilling) plus their OK on the criteria and the step list is the go-ahead. Do NOT write
code before that.

## Finish
Checkpoint Stage 1 done + the approved acceptance criteria and sub-step list to `graft-docs/tasks/<slug>/progress.md`.
