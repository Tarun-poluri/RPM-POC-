# ADLC Graft — getting started (RPM)

ADLC Graft adds a **feature or change** to an **existing project** safely: it learns your codebase, works on
a branch, tests with Playwright, follows your existing conventions, and asks you when unsure. It never
touches `main` and never auto-merges.

## One-time (per developer)
1. `npm install` (Playwright drives your installed Google Chrome).
2. Have the `grilling` skill available in your Claude Code setup.
3. Open the project: `claude`. Graft is interactive, so do not use a skip-permissions mode.

## Run a task
Type the task inline after the command — a ticket, a feature request, or a bug:
```
/graft-run add a "forgot password" link to the login page that emails a reset link
/graft-run fix the dashboard total showing NaN when there are no orders
```
For a big task, put it in `graft-task.md` at the repo root and just run `/graft-run`.
You can also point it at a design (a mockup file or a shared UI folder) — mention it in the task.

## What it does
Onboard (detect stack, data layer, conventions, run command) → understand the task & break it into ordered
sub-steps (you approve) → branch → write the Playwright spec (bug: reproduce first) → implement step by step
(uncommitted) → run the new spec + all existing specs (regression) + a scoped rubric check → write a
change report and hand it to you.

## Review the result
Changes are left uncommitted on `graft/<slug>`: review them in your editor's Changes view or with `git diff`.
See `graft-docs/tasks/<slug>/change-report.md`.

## Principles
- **Never guesses — asks you** when unsure. **Follows your existing stack & conventions** (REST / GraphQL /
  Supabase — whatever you use). **Playwright** proves it works and that nothing broke. **Branch only** — you
  review and merge yourself.

## Shared skills (same as ADLC Auto-Local)
Graft's defaults reference two skills — `caveman` (compact chat) and `best-practice`
(coding standards). They are included in `.claude/skills/`.

## Running more than one feature
Run features one at a time. For each new feature:
1. Make sure the previous change is committed (or stashed) — a new task needs a clean working tree; Graft will ask if it isn't.
2. Run `/graft-run <the next task>`. The agent auto-creates a new per-task folder `graft-docs/tasks/<slug>/` and a new branch `graft/<slug>` off the base — it never overwrites a previous task's report, and it reuses the existing `graft-docs/onboarding.md` (quick refresh only).
3. Review that feature's uncommitted changes, commit when happy, then move to the next.

## What a run looks like
1. `/graft-run <your task>` — freeform (ticket, feature PRD, or "fix this bug").
2. Graft onboards (or reuses `onboarding.md`), then reads the code the task touches.
3. **It grills you** — one question at a time, with a recommended answer, about scope, edge cases, behavior,
   data rules, and design. It looks up facts itself and asks you only the decisions.
4. You confirm the plan (ordered sub-steps) → it branches, writes the Playwright spec, implements step by step.
5. Tests + regression run; then it **stops** and asks you to review and test on your end.
6. Happy? Tell it to push — it **asks for your commit message**, commits, and pushes the branch.
   **You** open the PR and merge.

`grilling` is one of your global skills (like `caveman` and `best-practice`) — Graft references it, doesn't ship it.

## Keep the regression safety net growing
- Each task branches off the base branch. **Merge each task's PR before starting the next task** — otherwise
  the next branch won't contain the earlier task's Playwright tests, and regression won't check them.
- Regression runs every test in the repo. If an old test fails, Graft stops and asks you — it never edits an
  old test just to make it pass.
