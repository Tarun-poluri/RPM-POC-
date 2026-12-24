# Graft — Stage 0: Onboard

> If `graft-docs/onboarding.md` AND `graft-docs/design-system.md` already exist from a previous task, REUSE them — only refresh the areas the
> new task will touch. Full onboarding runs only when it's missing. Onboarding is about the PROJECT, shared
> across tasks — it is NOT per-task. (understand the existing codebase)

Goal: learn the project before touching anything. Detect how it's built and how to run it. ASK if unclear.

## Detect and record (write findings to `graft-docs/onboarding.md`)
- **Stack & framework** — language, framework, version (e.g. Next.js App Router, Vite React, plain React, etc.).
- **Data layer** — how the app talks to data: REST APIs, GraphQL, Supabase+Drizzle, an ORM, direct SQL, etc.
  Record the exact pattern the project uses (client, hooks, fetch wrappers, generated types) — you will FOLLOW it.
- **Structure & conventions** — folder layout, component patterns, naming, state management, styling system
  (Tailwind / CSS modules / styled-components / a design system), form handling, validation.
- **Auth & routing** — how auth works, how protected routes are guarded, how routing is done.
- **How to RUN the app (critical for Playwright)** — the dev/start command, the port, and any required env
  vars / `.env` files / backend services that must be running. If you cannot determine how to start the app,
  ASK the developer.
- **Existing tests** — is there a test runner? Playwright already set up? Where do specs live?
- **Optional codebase map** — if a graph/index tool is available, use it to map key modules and coupling.

## Build the design-system inventory (write to `graft-docs/design-system.md`) — REQUIRED
This is fact-finding: read the code and record what ALREADY EXISTS, **with file paths**. Stage 4 is forbidden
from inventing theme values or components, so this inventory is what it must build from. Be concrete.

- **Theme source** — where colors, spacing, font sizes/families, radii, shadows are defined
  (`tailwind.config.*`, CSS variables / `globals.css`, a theme file, a UI-library theme). List the actual
  token names/classes available (e.g. `bg-primary`, `--color-surface`, `text-muted`).
- **UI library in use** — shadcn/ui, MUI, Ant, Chakra, Radix, or fully custom — and how it is themed/wrapped.
- **Component catalog** — every reusable UI component that exists, with its **path** and main props:
  buttons, inputs, selects, checkboxes, textareas, modals/dialogs, confirm dialog, tables, cards, badges,
  tabs, tooltips, toasts/notifications, loaders/spinners, empty states, pagination, layout/page shells.
- **Reference files to copy from** — name ONE existing file to mirror for each common pattern:
  a form page, a modal with submit, a list/table page, a detail page, an empty state, an error state.
- **Styling conventions** — how className/variants are handled (`cva`, `clsx`, variant props), and whether
  inline styles / raw hex values are used anywhere (normally they should NOT be).
- **Icons & assets** — which icon set is used and how icons are imported.

If a category genuinely doesn't exist in the project, write "none found" for it — do NOT leave it blank and
do NOT invent one. If you can't tell which of several similar components is the canonical one, ASK.

## RPM notes
- Both files already exist for this project. Verify what the task touches against the code and update them.
- Auth is not enforced yet (`src/proxy.ts` body is commented out). Never turn it on as a side effect of another task.

## Ask, don't guess
If the stack is unusual, the data-layer pattern is ambiguous, conventions conflict, the run command is
unclear, or you can't tell which component/theme source is canonical — STOP and ask the developer before proceeding. Record answers in `graft-docs/onboarding.md`.

## Finish
Checkpoint Stage 0 done in `graft-docs/tasks/<slug>/progress.md`. `onboarding.md` and `design-system.md` are shared across tasks. Do not create branches or write feature code yet.
