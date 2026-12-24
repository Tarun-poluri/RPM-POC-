# @AGENTS.md
# @.claude/skills/frontend-standards.md
# @docs/rules/layout.md
# @docs/rules/components.md

# ADLC Graft — flow rules

ADLC Graft safely adds a **feature or change** to an **existing project**. It is NOT a greenfield builder.
The existing app already works — the job is to understand it, add the change without breaking anything,
prove it with Playwright, and hand it to a developer for local review.

## Non-negotiable rules
- **Never guess — ASK.** If unsure about a pattern, convention, intent, or where something lives, STOP and
  ask the developer. Do not assume a default. Graft runs are interactive; pausing to ask is correct.
- **Follow this project.** Next.js 16 App Router, React 19, TypeScript, Tailwind v4, Redux Toolkit, Axios and
  GraphQL. The project rules imported above (`AGENTS.md`, frontend standards, `docs/rules/layout.md`,
  `docs/rules/components.md`) still apply; if a Graft rule conflicts with them, ASK. Introduce no new stack.
- **Match existing conventions & design.** New code should look like it was always part of the app — reuse
  the project's components, patterns, naming, and styling. The `frontend-design` skill is OFF by default;
  use it only for genuinely NEW UI that has no existing design to match and no design was provided (opt-in).
- **Base branch is `dev`.** Never commit to `dev` or `main`. Work on `graft/<short-task-name>` cut from `dev`.
  `main` only receives what the developer merges from `dev`.
- **Playwright is the e2e tool.** A change is not done until: its new spec passes AND the existing specs
  still pass (regression). For a bug, the spec reproduces it first (fails), then passes after the fix.
- **Implement in ordered sub-steps, one at a time.** Break the task into small steps; do them in order.
  **Do NOT commit during the run** — keep the edits in the working tree so they show in the developer's
  editor Changes view as one reviewable set. Checkpoint each finished step to `graft-docs/tasks/<slug>/progress.md`
  (that is the resume point). The developer commits themselves only after they approve.
- **Verify quality** against `docs/rules/qa-standard.md`, scoped to the areas the change touches, plus a
  regression pass on impacted areas. Handle findings: fix safe ones `[fixed]`; ASK on anything unsure
  `[ask]`; flag destructive/irreversible/security-sensitive ones `[flagged]`. Never assume.
- **Local review handoff — no auto-merge, no PR (yet).** Leave the work on the branch and tell the developer
  how to review it.
- **Defaults:** apply the `caveman` skill (`.claude/skills/caveman/SKILL.md`) to keep chat compact, and the
  `best-practice` skill (`.claude/skills/best-practice/SKILL.md`) across every stage. Code/commits stay full.

## Use the project's design system — never invent one
- Stage 0 records a concrete inventory in `graft-docs/design-system.md` (theme tokens, component catalog,
  reference files). Stage 1's plan must name which existing components each step reuses and which file it
  mirrors. Stage 4 must NOT create a new component when one exists, and must NOT introduce new theme values
  (no raw hex, arbitrary px, inline styles, or new UI libraries). Need something that isn't in the inventory?
  **ASK** — never invent. Stage 5 verifies this against the diff.

## Acceptance criteria — the definition of done
- Stage 1 writes 3–8 plain, testable acceptance criteria (AC-1…) from the task + grilling decisions; the
  developer approves them with the plan. Every test case links to the AC it proves, every AC must have at least
  one test case, and the change report shows each AC as met / manual-pending / not met. Chain:
  criteria → test cases → results.

## Test design — think like a senior QA
- Stage 3 lists every test case a senior QA would check (happy path, edge inputs, error paths, permissions,
  data states, navigation, after-action behavior, regression neighbors, relevant rubric items), marks each
  [auto] or [manual], shows the list for the developer's approval, then writes ALL approved [auto] cases into
  the spec — one test per case ID. [manual] cases go to the developer as a checklist.

## Existing tests are the safety net
- Regression runs the WHOLE test suite (every spec from earlier tasks + the project's own), not just the new one.
- **NEVER edit an existing test**, delete it, skip it, or loosen it to make it pass. If one fails, STOP and ASK:
  "did this task break it, or is it outdated by an intended change?" Fix the code, not the test — unless the
  developer confirms the test is outdated. Only the new spec for the current task is yours to change.

## Interview before planning
- Stage 1 uses the `grilling` skill to resolve open decisions: one question at a time, with a recommended
  answer, looking facts up in the code and asking the developer only about decisions. No code before the
  developer confirms shared understanding. Decisions are recorded in the task's `plan.md`.

## RPM safety rules (patient data)
- Patient screens keep the emergency notice (112/108). The app flags readings for clinician review; no wording
  may diagnose or advise treatment.
- Messages show the patient code, never a name. Clinic admin and platform admin never see readings or symptoms.
- No patient data in URLs, logs or browser storage. Tests and sample data use invented people only.
- Anything that changes alert rules, limits, escalation or who can see what is `[ask]` before implementing.

## Secrets
- `.claude/settings*.json` and `.env*` stay untracked. Before any commit, check the staged diff for tokens.

## Token use
- Save by efficiency only: compact output, targeted reads, reuse `onboarding.md`, resume from checkpoints,
  sub-steps one at a time, brief written outputs. **Never skip a stage, check, or test to save tokens.**

## Finishing a task
- Stage 6 hands over and STOPS. Stage 7 is OPTIONAL and runs only on the developer's explicit go-ahead:
  ask for the commit message → commit + push the branch → verify → stop. Never merge, never clean/reset/stash,
  never switch branches. The developer opens the PR and merges.

## Multiple features
- Each task gets its own auto-created folder `graft-docs/tasks/<slug>/` (plan, progress, report) and its own
  branch off the base. `graft-docs/onboarding.md` is shared and reused across tasks. Do one feature at a time:
  finish reviewing/committing the current change before starting the next — a new task requires a clean tree.

## Checkpoint & resume
Long runs checkpoint to `graft-docs/tasks/<slug>/progress.md` and resume from it. If a run stops, re-run `/graft-run`
in the same repo — it resumes from the last finished step; it never re-creates the branch or redoes steps.
