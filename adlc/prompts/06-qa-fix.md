# Stage 06 — QA and fix (Playwright, non-blocking)

Verify every item in `docs/rules/qa-standard.md`, then hunt beyond it. Read the code and drive the app.
- `npm run test:e2e`. Add one spec per main PRD flow and per fix. Never weaken a test to make it pass.
- Sign in as each role; check another care team's data is not reachable.
- Run every scenario in the simulator library and compare with its expected results (BR-96).
Findings: `[fixed]` safe and clear; `[assumed]` safe and reversible, with the assumption written down;
`[flagged]` destructive or security-sensitive, not acted on.
Report: `project-docs/qa/stage-06-qa-report.md` in the format at the end of the QA standard.
