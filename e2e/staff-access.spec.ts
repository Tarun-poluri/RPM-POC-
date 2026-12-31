import { expect, test } from "@playwright/test";
import { NURSE_PATH, PUBLIC_PATH, STAFF_API } from "../src/utils/constant";
import {
  dataClient,
  passwordStep,
  savedStaff,
  sessionFrom,
  signInStaff,
  staffEmail,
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
/** The id Supabase gave this sign-in, from inside its access token. */
const sessionId = (cookies: Parameters<typeof sessionFrom>[0]): string =>
  JSON.parse(Buffer.from(sessionFrom(cookies).session.access_token.split(".")[1], "base64url").toString()).session_id;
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

test("a password signs a nurse straight in to their role home", async ({ page }) => {
  await passwordStep(page.request, "setup");
  // The idle clock starts at sign-in, before any page is opened.
  const id = sessionId(await page.context().cookies());
  const [{ count }] = await withDatabase(
    (sql) => sql`SELECT count(*)::int AS count FROM rpm_staff_sessions WHERE session_id = ${id}`,
  );
  expect(count).toBe(1);
  await page.goto(NURSE_PATH.HOME);
  await expect(page).toHaveURL(NURSE_PATH.HOME);
  await expect(page.getByText("Test Setup Nurse")).toBeVisible();
  await expect(page.getByText("· Nurse")).toBeVisible();
});

test("a signed-out token reads no staff data", async ({ page }) => {
  await passwordStep(page.request, "setup");
  const client = dataClient(await page.context().cookies());
  expect((await client.from("rpm_patients").select("code")).data!.length).toBeGreaterThan(0);
  expect((await page.request.post(STAFF_API.SIGN_OUT)).status()).toBe(200);
  expect((await client.from("rpm_patients").select("code")).data).toEqual([]);
});

test("the sign-in fields are empty after a reload, with no sign-up link", async ({ page }) => {
  await page.goto(PUBLIC_PATH.STAFF_LOGIN);
  await expect(page.getByRole("link", { name: "Create an account" })).toHaveCount(0);
  const email = page.getByLabel("Work email");
  const password = page.getByLabel("Password", { exact: true });
  await expect(email).toHaveAttribute("autocomplete", "off");
  await expect(password).toHaveAttribute("autocomplete", "new-password");
  await page.waitForLoadState("networkidle");
  await email.fill(staffEmail("form"));
  await password.fill("typed-before-the-reload");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(email).toHaveValue("");
  await expect(password).toHaveValue("");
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
  await page.getByRole("link", { name: "Patients", exact: true }).first().click();
  await expect(page).toHaveURL(NURSE_PATH.PATIENTS);
  await page.waitForLoadState("networkidle");
  await page.clock.fastForward("31:00");
  await expect(page).toHaveURL(`${PUBLIC_PATH.STAFF_LOGIN}?session=idle`, { timeout: 30_000 });
  await expect(page.getByText("You were signed out after 30 minutes without activity.")).toBeVisible();
  expect((await page.request.get(STAFF_API.SESSION)).status()).toBe(401);

  // Back does not bring the signed-in pages back.
  await page.goBack();
  await expect(page).toHaveURL(/\/staff\/sign-in\?redirect=/);
  await expect(page.getByText("Test Idle Nurse")).toHaveCount(0);
});
