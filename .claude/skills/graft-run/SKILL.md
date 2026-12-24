---
name: graft-run
description: ADLC Graft — safely add a feature or change to an EXISTING project. Detects the stack, works on a branch, tests with Playwright, follows existing conventions, and asks the developer when unsure. Trigger with /graft-run followed by the task (a ticket, a feature PRD, or "fix this bug"); freeform is fine.
---

# ADLC Graft — orchestrator

Runs the Graft stages in order on the EXISTING project in the current repo. Interactive: pause and ASK the
developer whenever a stage says to — never guess.

## Get the task, then set up its own workspace
1. Use the text passed inline after `/graft-run` as the task (a ticket, a feature PRD, or "fix this bug").
2. If nothing was passed inline, read `graft-task.md` at the repo root.
3. If both are empty, ASK the developer to describe the task before continuing.
- The product design is referenced in `design-prompt.md`. A task may name another mockup; note its path.

### Task slug + per-task folder (agent creates these — never the human)
- Derive a short **task slug** from the task text (e.g. "add CSV export to reports" → `csv-export`), the same
  slug used for the branch. If the slug would collide with an existing task folder for a DIFFERENT task, ASK
  the developer for a short name instead of clashing.
- The agent creates and owns `graft-docs/tasks/<slug>/` holding this task's `plan.md`, `progress.md`,
  `change-report.md`. Each task is isolated here — a new feature never overwrites a previous task's docs.

### New task vs resume (decide before doing anything)
- If `graft-docs/tasks/<slug>/progress.md` exists and is NOT marked complete → **resume** that task from its
  last finished step. Do not recreate its branch or redo steps.
- If it exists and IS complete → this is a finished task; treat the current run as a **new** task.
- Otherwise → **new task**: create the task folder + a fresh branch off the base (see Stage 2).

### Clean-tree check (before starting a NEW task)
- Run `git status`. If the working tree is NOT clean (a previous task's changes are still uncommitted),
  STOP and ASK the developer how to proceed — commit them first, stash them, or branch from here — so the new
  feature's changes never mix with an unreviewed previous change. Do not start a new task on a dirty tree.

### Onboarding is reused across tasks (don't re-learn the whole codebase)
- If `graft-docs/onboarding.md` already exists from a previous task, REUSE it — Stage 0 only does a quick
  refresh of areas the new task touches, not a full re-onboard. If it's missing, Stage 0 runs in full.

## Defaults for the whole run
- Apply the `caveman` skill (`.claude/skills/caveman/SKILL.md`) — keep chat output compact. Code/commits full.
- Apply the `best-practice` skill (`.claude/skills/best-practice/SKILL.md`) across every stage.
- Use the `grilling` skill for the Stage 1 interview — one question at a time, recommend an answer, look facts
  up in the code yourself, and ask the developer only about decisions. (The `grilling:grilling` skill.)
- Never guess — ASK. Follow this project's rules (see `CLAUDE.md`). Base branch is `dev`; never commit to it or to `main`.
- **Token use:** save by being efficient — compact chat output, targeted reads (only what the task touches),
  reuse `onboarding.md`, resume from checkpoints, implement sub-steps one at a time, keep written outputs brief.
  **Never skip a stage, a check, or a test to save tokens.** Correctness first.

## Run the stages in order (read each prompt, do it, checkpoint)
0. `graft/prompts/00-onboard.md`          — understand the codebase; detect stack, data layer, conventions, run command
1. `graft/prompts/01-understand-task.md`  — understand the affected code; GRILL the developer (decisions); acceptance criteria; ordered sub-steps; impact + risk; plan approved
2. `graft/prompts/02-branch.md`           — create the feature branch
3. `graft/prompts/03-playwright-spec.md`   — think like a senior QA: list all test cases (each linked to an AC), developer approves, write them all into the spec
4. `graft/prompts/04-implement.md`        — implement sub-steps one at a time, uncommitted (working tree)
5. `graft/prompts/05-test-regression.md`  — new spec passes + existing specs still pass; rubric on changed areas; fix/ask/flag
6. `graft/prompts/06-review.md`           — write the change report; hand to the developer for local review; STOP and wait
7. `graft/prompts/07-finalize.md`         — OPTIONAL, only if the developer says to push: ask for the commit message, commit + push the branch, verify, stop

After each stage, checkpoint to `graft-docs/tasks/<slug>/progress.md`. On re-run with the same task, resume from the last finished step. Stage docs (plan/report) live in the same per-task folder; `graft-docs/onboarding.md` stays shared across tasks.
