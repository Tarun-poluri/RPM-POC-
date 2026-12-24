# Graft — Stage 6: Local review handoff (no auto-merge, no PR yet)

Goal: leave the change as uncommitted edits on the feature branch so the developer reviews it directly in their
editor's Changes view, then commits only if they approve.

## Write `graft-docs/tasks/<slug>/change-report.md`
- **Task** — the original task text.
- **Branch / base** — the feature branch and base branch.
- **Sub-steps done** — the ordered steps that were implemented (all uncommitted in the working tree).
- **Files changed** — grouped by area.
- **Acceptance criteria** — FIRST in the report: each AC with ✅ met / ⏳ manual-pending / ❌ not met, and the
  test case IDs behind it. This is the one-glance answer to "is it done?".
- **Test cases** — every approved case by ID with its result (from `tasks/<slug>/test-cases.md`).
- **Manual checks for you** — the `[manual]` cases a spec can't verify (e.g. real email, visual judgment).
  The developer does these on their end before saying push.
- **Playwright** — new spec result, and the regression result: how many existing specs ran and passed.
- **Existing tests changed (approved)** — any existing test updated, with the developer's reason. Normally empty.
- **Rubric (scoped)** — results on the changed areas: `[fixed]` / `[ask]` / `[flagged]` items.
- **Asks** — anything the agent stopped to ask about + the answers given.
- **Flags** — destructive/uncertain items left for the developer.

## Tell the developer how to review
Print this at the end:
```
============================================
 Graft done on branch: graft/<task>   (base: <base>)
 Changes are UNCOMMITTED — review them in your editor's Source Control / Changes view.
 Acceptance criteria: <n> met · <n> manual-pending · <n> not met
 Test cases: <N>/<N> PASS · existing specs: PASS (regression)
 Manual checks for you: see change-report.md

 Review the full change:
   your editor's Changes view   (or: git diff            — working-tree diff)

 Happy with it? Tell me to push — I'll ask for your commit message,
 then commit + push this branch. You create the PR and merge.

 See graft-docs/tasks/<slug>/change-report.md for steps, tests, rubric, asks, and flags.
============================================
```
- Do NOT commit. Do NOT merge. Do NOT open a PR.
- Leave the change uncommitted on the branch and **STOP here — wait for the developer.**
- If they ask for changes, adjust the (still uncommitted) change and let them re-review.
- Only if they explicitly say to push, run Stage 7 (`graft/prompts/07-finalize.md`) — it asks for the commit
  message, then commits + pushes the branch. The developer creates the PR and merges themselves.
