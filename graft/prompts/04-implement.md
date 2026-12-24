# Graft — Stage 4: Implement the sub-steps, one at a time

Goal: build the change incrementally, following the project's existing conventions — WITHOUT committing during
the run, so the developer sees the whole change as live edits in their editor's Changes view for local review.

## Loop — for each sub-step from the approved plan, in order:
1. Implement ONLY that sub-step.
2. Follow the project's existing patterns exactly — its data layer (REST/GraphQL/Supabase/etc.), components,
   naming, styling, validation. Reuse what's there; introduce nothing new in style or stack.
3. Quick-check it works (`npx tsc --noEmit`, `npx eslint <changed files>`, `npm run build`) before moving to the next step.
4. **Do NOT commit.** Leave the edits in the working tree (uncommitted) so they accumulate in the developer's
   Source Control / Changes view as one reviewable set. Record the step as done in `graft-docs/tasks/<slug>/progress.md`
   (this is the checkpoint — a stop resumes mid-feature from the working tree + progress.md, not from scratch).

## Existing tests are off-limits
Never modify, delete, or skip an existing test file while implementing. Only the new spec from Stage 3 is yours
to edit. If an existing test is in the way, STOP and ASK.

## Ask, don't guess (throughout)
If you hit an unclear pattern, an ambiguous convention, two viable approaches, or anything about intent —
STOP and ask the developer. Never assume a default and move on.

## Design & components — HARD RULES (not advice)
Read `graft-docs/design-system.md` before writing any UI, and follow the approved **Reuse plan** from Stage 1.
- **DO NOT create a new component** if one exists that can be reused or extended. Check the component catalog
  first. A new component is allowed ONLY if the developer approved it in the Stage 1 reuse plan.
- **DO NOT introduce new theme values.** No new hex colors, font families/sizes, spacing values, radii, or
  shadows. Use ONLY the project's existing tokens/classes from the inventory.
- **DO NOT add a UI library, CSS framework, or styling approach** the project doesn't already use.
- **DO NOT write inline styles or raw values** (e.g. `style={{color:'#3366ff'}}`, `p-[13px]`) when a token or
  existing class exists.
- **DO copy the structure of the reference file** named in the plan for this pattern (form/modal/list/detail),
  so the new screen is built the same way as the rest of the app.
- Any approved new component goes where the project keeps components, follows its naming/variant conventions,
  and is built FROM existing tokens.
- If you find yourself needing something not in the inventory — STOP and ASK. Do not invent it.
- The `frontend-design` skill stays OFF unless the developer explicitly asks for it.

## Finish
When all sub-steps are done, checkpoint Stage 4 complete. The change stays uncommitted on the feature branch.
Committing happens only after the developer reviews and approves (Stage 6).
