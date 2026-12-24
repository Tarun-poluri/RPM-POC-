# Graft — Stage 7: Finalize (OPTIONAL — only on the developer's explicit go-ahead)

Do NOT run this stage automatically. Stage 6 hands the change over and STOPS. Run this only when the developer
has reviewed/tested on their end and explicitly says to push.

## Steps
1. **Ask for the commit message.** Always ask the developer for it — never invent one and commit.
   (You may offer a suggestion drawn from the task, but the developer's message is what gets used.)
2. **Commit** the change on the feature branch: `git add -A`, then check `git diff --cached` for tokens, keys,
   `.env` or `.claude/settings*.json` (GitHub rejects such pushes). If any appear, STOP and ASK. Otherwise commit
   with the message they gave.
3. **Push** the branch: `git push -u origin graft/<slug>`.
4. **Verify** the push succeeded (branch exists on the remote, correct commit). If it fails, report the error
   and STOP — do not retry destructively, do not reset, do not discard anything.
5. **Stop there.** Print the branch name and confirm it's pushed.

## Hard rules
- **Never merge.** The developer creates the PR and merges it themselves.
- **Never clean, reset, stash, or discard** anything — no worktree cleanup. Leave the repo exactly as it is.
- **Never switch branches** or touch the base branch.
- If the developer asks for changes instead of a push, go back and adjust the (still uncommitted) change, let
  them re-review, and only come back here when they say to push.

## Finish
```
============================================
 Pushed: graft/<slug>
 Commit: "<the developer's message>"

 Next (you): open a PR from graft/<slug> into dev and merge when ready.
============================================
```
Checkpoint Stage 7 done in `graft-docs/tasks/<slug>/progress.md`.
