import { expect, test } from "@playwright/test";
import { NURSE_PATH, PUBLIC_PATH, STAFF_API } from "../src/utils/constant";
import {
  anonClient,
  dataClient,
  passwordStep,
  savedStaff,
  signInStaff,
  staffEmail,
  totp,
  timeStep,
  withDatabase,
} from "./auth";

test.describe.configure({ mode: "serial" });

const PATIENT_TABLES = [
  "rpm_patients",
  "rpm_consents",
  "rpm_family_members",
  "rpm_health_profiles",
  "rpm_medicines",
  "rpm_watch_links",
  "rpm_checkins",
  "rpm_watch_daily",
  "rpm_onboarding_items",
  "rpm_outbox",
];
/** Set up in one test and used by a later one. */
let setUpSecret = "";
const loginFor = (login: string, page: string) => `${login}?redirect=${encodeURIComponent(page)}`;

/** How many rows of each patient table this session can read. */
async function patientRows(name: string) {
  const client = dataClient(savedStaff(name).cookies);
  return Promise.all(
    PATIENT_TABLES.map(async (table) => {
      const { count, error } = await client.from(table).select("*", { count: "exact", head: true });
      expect(error).toBeNull();
      return count!;
    }),
  );
}

test("a password alone opens no staff page, endpoint or data", async ({ page }) => {
  await signInStaff(page, "code");
  await page.goto(NURSE_PATH.PATIENTS);
  await expect(page).toHaveURL(loginFor(PUBLIC_PATH.STAFF_CODE, NURSE_PATH.PATIENTS));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Set up your login code");
  expect((await page.request.get(STAFF_API.SESSION)).status()).toBe(403);
  expect((await patientRows("code")).every((count) => count === 0)).toBe(true);
});

test("the code screen needs a password first", async ({ page }) => {
  await page.goto(PUBLIC_PATH.STAFF_CODE);
  await expect(page).toHaveURL(PUBLIC_PATH.STAFF_LOGIN);
});

test("a nurse sets up the code, and neither a wrong nor a used code works", async ({ page }) => {
  test.setTimeout(150_000);
  await passwordStep(page.request, "setup");
  await page.goto(PUBLIC_PATH.STAFF_CODE);
  const setUp = page.getByRole("button", { name: "Set up authenticator app" });
  const secretText = page.getByTestId("totp-secret");

  // Left half-way, the set-up simply starts again with a new key.
  await setUp.click();
  const first = await secretText.innerText();
  await page.reload();
  await setUp.click();
  await expect(secretText).not.toHaveText(first);
  const secret = await secretText.innerText();
  setUpSecret = secret;

  const field = page.getByLabel("6-digit code");
  const submit = page.getByRole("button", { name: "Sign in" });
  await submit.click();
  await expect(page.getByText("6-digit code is required")).toBeVisible();
  await field.fill(totp(secret, timeStep() - 20));
  await submit.click();
  await expect(page.getByText("That code is wrong or has already been used.", { exact: false })).toBeVisible();

  const code = totp(secret);
  await field.fill(code);
  await submit.click();
  await expect(page).toHaveURL(NURSE_PATH.HOME, { timeout: 30_000 });
  await expect(page.getByText("Test Setup Nurse")).toBeVisible();
  await expect(page.getByText("· Nurse")).toBeVisible();
  expect((await page.request.post(STAFF_API.FACTOR)).status()).toBe(409);

  await page.context().clearCookies();
  await passwordStep(page.request, "setup");
  const reused = await page.request.post(STAFF_API.CODE, { data: { code } });
  expect(reused.status()).toBe(401);
});

test("another authenticator needs a verified session, and even then gives no access", async () => {
  const intruder = anonClient();
  const signedIn = await intruder.auth.signInWithPassword({
    email: staffEmail("setup"),
    password: process.env.SEED_USER_PASSWORD!,
  });
  expect(signedIn.error).toBeNull();
  const add = () => intruder.auth.mfa.enroll({ factorType: "totp", friendlyName: "intruder" });
  expect((await add()).error).not.toBeNull();

  // With the real code once, Supabase does allow a second authenticator.
  const factors = await intruder.auth.mfa.listFactors();
  const real = factors.data!.totp[0];
  expect((await intruder.auth.mfa.challengeAndVerify({ factorId: real.id, code: totp(setUpSecret) })).error).toBeNull();
  const added = await add();
  expect(added.error).toBeNull();
  const code = totp(added.data!.totp.secret);
  expect((await intruder.auth.mfa.challengeAndVerify({ factorId: added.data!.id, code })).error).toBeNull();
  expect((await intruder.rpc("rpm_register_factor")).data).toBe(false);
  expect((await intruder.rpc("rpm_staff_session", { p_touch: true })).data).toBe("refused");
  expect((await intruder.from("rpm_patients").select("code")).data).toEqual([]);
});

test("a care team reads its own patients, another team's nurse reads none", async () => {
  const [patients] = await patientRows("nurse");
  expect(patients).toBeGreaterThan(0);
  expect((await patientRows("doctor"))[0]).toBe(patients);
  expect((await patientRows("nurse-b")).every((count) => count === 0)).toBe(true);
});

test("admins read no clinical rows, only patient codes", async () => {
  for (const name of ["clinic-admin", "platform-admin"]) {
    expect((await patientRows(name)).every((count) => count === 0)).toBe(true);
    const codes = await dataClient(savedStaff(name).cookies).rpc("rpm_admin_patient_codes");
    expect(codes.error).toBeNull();
    expect(codes.data.length).toBeGreaterThan(0);
    expect(Object.keys(codes.data[0])).toEqual(["code"]);
  }
  const asNurse = await dataClient(savedStaff("nurse").cookies).rpc("rpm_admin_patient_codes");
  expect(asNurse.error?.code).toBe("42501");
});

test("the audit log records sign-ins and cannot be written or changed directly", async () => {
  const asAdmin = dataClient(savedStaff("clinic-admin").cookies);
  const entries = await asAdmin.from("rpm_audit_log").select("id, action").eq("staff_name", "Test Nurse").limit(1);
  expect(entries.data).toHaveLength(1);
  const { id } = entries.data![0];

  const asNurse = dataClient(savedStaff("nurse").cookies);
  expect((await asNurse.from("rpm_audit_log").select("id")).data).toEqual([]);
  const forged = { staff_id: id, staff_name: "x", staff_role: "nurse", action: "x" };
  expect((await asNurse.from("rpm_audit_log").insert(forged)).error).not.toBeNull();
  expect((await asAdmin.from("rpm_audit_log").update({ action: "changed" }).eq("id", id)).error).not.toBeNull();
  expect((await asAdmin.from("rpm_audit_log").delete().eq("id", id)).error).not.toBeNull();
  // The database owner is refused too.
  await withDatabase(async (sql) => {
    await expect(sql`UPDATE rpm_audit_log SET action = 'changed' WHERE id = ${id}`).rejects.toThrow("append-only");
    await expect(sql`DELETE FROM rpm_audit_log WHERE id = ${id}`).rejects.toThrow("append-only");
  });
});

test("a login with no staff record is refused", async ({ request }) => {
  const res = await request.post(STAFF_API.SIGN_IN, {
    data: { email: staffEmail("no-record"), password: process.env.SEED_USER_PASSWORD },
  });
  expect(res.status()).toBe(403);
});

test("deactivated staff lose access at once and cannot sign in", async ({ page }) => {
  const setStatus = (status: string) =>
    withDatabase((sql) => sql`UPDATE rpm_staff SET status = ${status} WHERE email = ${staffEmail("leaver")}`);
  await signInStaff(page, "leaver");
  expect((await page.request.get(STAFF_API.SESSION)).status()).toBe(200);
  await setStatus("deactivated");
  try {
    expect((await patientRows("leaver")).every((count) => count === 0)).toBe(true);
    await page.goto(NURSE_PATH.HOME);
    await expect(page).toHaveURL(loginFor(PUBLIC_PATH.STAFF_LOGIN, NURSE_PATH.HOME));
    const res = await page.request.post(STAFF_API.SIGN_IN, {
      data: { email: staffEmail("leaver"), password: process.env.SEED_USER_PASSWORD },
    });
    expect(res.status()).toBe(403);
  } finally {
    await setStatus("active");
  }
});

test("30 idle minutes end the session on the server", async ({ page }) => {
  await signInStaff(page, "stale");
  expect((await page.request.get(STAFF_API.SESSION)).status()).toBe(200);
  await withDatabase(
    (sql) => sql`UPDATE rpm_staff_sessions SET last_seen_at = now() - interval '31 minutes'
      WHERE staff_id = (SELECT id FROM rpm_staff WHERE email = ${staffEmail("stale")})`,
  );

  expect((await patientRows("stale")).every((count) => count === 0)).toBe(true);
  expect((await page.request.get(STAFF_API.SESSION)).status()).toBe(401);
  await page.goto(NURSE_PATH.HOME);
  await expect(page).toHaveURL(loginFor(PUBLIC_PATH.STAFF_LOGIN, NURSE_PATH.HOME));
});

test("an unattended screen signs itself out after 30 minutes", async ({ page }) => {
  await signInStaff(page, "idle");
  await page.clock.install();
  await page.goto(NURSE_PATH.HOME);
  await expect(page.getByText("Test Idle Nurse")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.clock.fastForward("31:00");
  await expect(page).toHaveURL(`${PUBLIC_PATH.STAFF_LOGIN}?session=idle`, { timeout: 30_000 });
  await expect(page.getByText("You were signed out after 30 minutes without activity.")).toBeVisible();
  expect((await page.request.get(STAFF_API.SESSION)).status()).toBe(401);
});
