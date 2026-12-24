---
name: adlc-run
description: Run the RPM POC build pipeline (ADLC Auto-Local) in this session, from the PRD to a tested app on Supabase. Runs the stages in order, commits and pushes after each, resumes from the checkpoint, and stops on real failures. Trigger with /adlc-run.
---

# ADLC Run — RPM POC pipeline

Run the stages in order in THIS session. For each: read its prompt, do it, record it in
`project-docs/planning/progress.md`, then commit and push.

## Before every stage
Read `CLAUDE.md`, `.claude/skills/best-practice/SKILL.md`, `docs/rules/layout.md`, `docs/rules/components.md`.
Use the `caveman` skill for chat output; code, commits and SQL are written normally.

## Stages
| # | Prompt | Output |
|---|---|---|
| 00 | `adlc/prompts/00-preflight.md` | checks pass, build branch |
| 01 | `adlc/prompts/01-ui.md` | PRD screens covered |
| 02 | `adlc/prompts/02-sdd-tsd.md` | SDD + TSD |
| 03 | `adlc/prompts/03-db.md` | schema, RLS, seed, dev plan |
| 04 | `adlc/prompts/04-phases-specs.md` | phases + specs |
| 05 | `adlc/prompts/05-implement.md` | features, one `phase-builder` subagent per phase |
| 06 | `adlc/prompts/06-qa-fix.md` | QA report, fixes, tests |
| 07 | `adlc/prompts/07-test-build.md` | lint, typecheck, build, tests |

No deploy stage for now. Add one only when the developer asks.

## Scope
The PRD (`project-docs/requirements/PRD.md`) is the source of truth. Build the **week-8** features in PRD
section 1.4. "Before the pilot" and "To confirm" items are out unless the developer adds them.

## Git
- Work on `adlc/build`, cut from `dev`. Never commit to `dev` or `main`; the developer merges.
- After each stage: `git add -A`, check `git diff --cached` for tokens, keys and env files, then commit
  `adlc: <stage>` and `git push -u origin adlc/build`. Found a secret: STOP.
- Never delete or re-initialise `.git`, never force-push, never create repositories.

## Decisions
Unattended for small choices: take the simplest sensible option and record it in the SDD assumptions.
STOP and ask when the choice is destructive, weakens auth or RLS, changes alert rules, limits or escalation
in a way the PRD does not state, costs money, or needs an account or key that is missing.

## Resume
Read `progress.md` first and continue from the first unfinished stage or phase.

## At the end
Print each stage with pass/fail, the demo account emails (never passwords; they are in `.env.local`),
and remind the developer to review `adlc/build` before merging.
