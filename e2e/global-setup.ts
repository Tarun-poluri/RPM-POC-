import { expect, request, type FullConfig } from "@playwright/test";
import { STAFF_API } from "../src/utils/constant";
import { adminClient, passwordStep, staffEmail, staffKey, timeStep, totp, withDatabase, type SavedStaff } from "./auth";

/** Signed in with password and code before the tests start. */
const VERIFIED = [
  "nurse",
  "doctor",
  "clinic-admin",
  "platform-admin",
  "nurse-b",
  "form",
  "leaver",
  "idle",
  "stale",
];
/** Password only. */
const HALF = ["code"];
/** Left without an authenticator, for the set-up test. */
const UNTOUCHED = ["setup"];

/** Removes the authenticators of the test accounts, so each run sets them up again. */
async function resetAuthenticators(names: string[]) {
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (error) {
    throw error;
  }
  const emails = names.map(staffEmail);

  for (const user of data.users.filter((item) => emails.includes(item.email!))) {
    const factors = await admin.auth.admin.mfa.listFactors({ userId: user.id });
    if (factors.error) {
      throw factors.error;
    }
    for (const factor of factors.data.factors) {
      const removed = await admin.auth.admin.mfa.deleteFactor({ id: factor.id, userId: user.id });
      if (removed.error) {
        throw removed.error;
      }
    }
  }
  await withDatabase(async (sql) => {
    const members = await sql`SELECT id FROM rpm_staff WHERE email = ANY(${emails})`;
    if (members.length !== names.length) {
      throw new Error("The test staff accounts are missing. Run `npm run db:seed`.");
    }
    await sql`DELETE FROM rpm_staff_security WHERE staff_id = ANY(${members.map((member) => member.id)})`;
  });
}

export default async function globalSetup(config: FullConfig) {
  const { baseURL } = config.projects[0].use;
  await resetAuthenticators([...VERIFIED, ...HALF, ...UNTOUCHED]);

  for (const name of [...VERIFIED, ...HALF]) {
    const context = await request.newContext({ baseURL });
    await passwordStep(context, name);
    const saved: Partial<SavedStaff> = {};
    if (VERIFIED.includes(name)) {
      const setUp = await context.post(STAFF_API.FACTOR);
      expect(setUp.status()).toBe(201);
      saved.secret = (await setUp.json()).data.secret as string;
      saved.step = timeStep();
      const verified = await context.post(STAFF_API.CODE, { data: { code: totp(saved.secret, saved.step) } });
      expect(verified.status()).toBe(200);
    }
    saved.cookies = (await context.storageState()).cookies;
    process.env[staffKey(name)] = JSON.stringify(saved);
    await context.dispose();
  }
}
