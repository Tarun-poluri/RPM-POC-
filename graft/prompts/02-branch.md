# Graft — Stage 2: Branch

- The base branch is `dev`. Make sure it is up to date (`git pull --ff-only`, if it tracks a remote).
- Create and switch to a feature branch: `graft/<short-task-name>` (kebab-case from the task).
- NEVER commit the feature work to `dev` or `main`.
- Record the branch name and the base branch in `graft-docs/tasks/<slug>/progress.md` (needed for the review diff later).

- Always branch a NEW task **off the base branch** (not off another feature's branch), so each feature is independent and can be reviewed/merged on its own.
