# Graft — Stage 5: Test + regression (Playwright + rubric on changed areas)

Goal: prove the change works AND that nothing that used to work is broken.

## 1. The new spec must pass — every approved test case
- Run the Playwright spec from Stage 3. Every approved `[auto]` case in `tasks/<slug>/test-cases.md` must pass.
  Feature: all cases green. Bug: the reproduce case must now be GREEN.
- Record pass/fail per case ID (TC-01, TC-02…), then roll up to each acceptance criterion:
  an AC is **met** only if ALL its linked [auto] cases pass; **manual-pending** if it relies on [manual] cases;
  **not met** if any linked case fails. Never mark an AC met without a passing test behind it.
- If it fails, fix the implementation (safe fixes) or ASK if the cause is an unclear convention/intent.

## 2. Regression — existing behavior must still work
- Run the WHOLE existing test suite — every Playwright spec in the repo (from earlier Graft tasks and any the
  project already had), not only the new one. They must all still pass.
- Run a browser pass over the areas the change touched + impacted areas from the Stage 1 risk list.

### ⛔ If an EXISTING test fails — STOP and ASK (hard rule)
An existing test is the record of behavior that used to work. When one fails:
- **NEVER edit, delete, skip, `.only`, `test.fixme`, loosen assertions, or raise timeouts on an existing test
  to make it pass.** That hides a real break.
- STOP and ask the developer, with: the failing test name + file, what it expected vs what happened, and your
  read of the cause. Ask: **"Did this task break it, or is the test now outdated by an intended change?"**
- If the developer says the task broke it → fix the IMPLEMENTATION, not the test, then re-run everything.
- If the developer says the test is outdated (the behavior change was intended) → only then update that test,
  exactly as they describe, and record it in the change report under "Existing tests changed (approved)".
- If it looks flaky (passes on re-run, timing/shared-data issue) → still report it to the developer; don't
  silently retry until green.
- You MAY freely change only the NEW spec written in Stage 3 for this task.

## 3. Rubric pass (scoped)
- Verify `docs/rules/qa-standard.md` items **on the areas the change touches** (not the whole app — it already
  exists). Apply items only where the project's stack matches (rubric notes which are stack-specific).
- Also do a short open-ended check on the changed areas for anything obviously broken.

## Handling findings (Graft policy — ASK, don't assume)
- `[fixed]`  — safe, unambiguous → fix it (in the working tree — no commits during the run).
- `[ask]`    — anything unsure (a pattern, an approach, intent, a judgment call) → STOP and ask the developer.
              Do NOT implement a guessed default (this is different from other pipelines).
- `[flagged]`— destructive / irreversible / security-sensitive → flag for the developer, don't act.

## Finish
Record results (new spec, regression, rubric) for the report. Checkpoint Stage 5 done.

## Design-drift verification (mechanical — check the diff, don't trust intent)
Run these against the actual change before reporting:
1. **New-file check** — list every NEW component/style file created. Each must be justified by the approved
   Stage 1 reuse plan. An unapproved new component is a finding: replace it with the existing component, or
   ASK the developer.
2. **Hardcoded-style scan** — scan the diff for raw hex/rgb colors, arbitrary px values (e.g. `p-[13px]`,
   `text-[15px]`), inline `style={{...}}`, and font/spacing values not in `graft-docs/design-system.md`.
   Replace them with the project's tokens/classes; if no token fits, ASK.
3. **Reuse check** — confirm the new UI actually imports from the existing component paths in the inventory
   (not locally redefined equivalents).
4. **Side-by-side consistency** — open the new/changed screen next to an existing comparable screen in the
   browser and confirm it looks like the same app (spacing, typography, buttons, form controls, states).
   Note the result in the change report.
