import { request, type FullConfig } from "@playwright/test";
import { passwordStep, staffEmail, staffKey, withDatabase, type SavedStaff } from "./auth";

/** Signed in before the tests start. */
const SIGNED_IN = ["nurse", "doctor", "clinic-admin", "platform-admin", "nurse-b", "leaver", "idle", "stale"];
/** Signed in by their own tests. */
const OWN_SIGN_IN = ["form", "setup"];

export default async function globalSetup(config: FullConfig) {
  const { baseURL } = config.projects[0].use;
  const emails = [...SIGNED_IN, ...OWN_SIGN_IN].map(staffEmail);
  const members = await withDatabase((sql) => sql`SELECT id FROM rpm_staff WHERE email = ANY(${emails})`);
  if (members.length !== emails.length) {
    throw new Error("The test staff accounts are missing. Run `npm run db:seed`.");
  }

  for (const name of SIGNED_IN) {
    const context = await request.newContext({ baseURL });
    await passwordStep(context, name);
    const saved: SavedStaff = { cookies: (await context.storageState()).cookies };
    process.env[staffKey(name)] = JSON.stringify(saved);
    await context.dispose();
  }
}
