# Stage 05 — Implement the phases

The main session calls `phase-builder` once per phase. It does not build phases itself. After each result,
run the checks, then commit and push.

Rules for a phase:
- Real data from Supabase; remove the matching `src/utils/mock-data` use. Access as set out in stage 03.
- Server-side data access (server components, server actions, route handlers). Forms use only
  `simple-react-validator`. Follow the layout and component rules.
- Engine: Supabase Edge Function + pg_cron, pinned to ap-south-1. Acknowledge (first wins), handover and
  escalation steps are SQL functions with row locks. Deploy with `npx supabase` (the developer logs in).
- External services without credentials (ROOK, WhatsApp, SMS, email) sit behind one adapter each with a test
  implementation that records to the outbox and shows as "test mode". Never pretend a message was sent.
- Patient screens keep the 112/108 notice. No wording diagnoses or advises. No patient data in URLs or logs.
- Turning on auth will redirect the smoke tests: update `e2e/smoke.spec.ts` to sign in, keep every
  assertion, and note it in the report.
- `npx tsc --noEmit`, lint and `npm run build` pass before the phase is done.
