import { expect, request, test, type APIRequestContext } from "@playwright/test";
import {
  CLINIC_ADMIN_PATH,
  PUBLIC_PATH,
  SIGNUP_ATTEMPTS,
  STAFF_API,
  STAFF_PATIENT_API,
  TEAM_API,
} from "../src/utils/constant";
import type { TeamData, TeamMember } from "../src/types/team-type";
import { adminClient, dataClient, passwordStep, savedStaff, signInStaff, totp, withDatabase } from "./auth";

test.describe.configure({ mode: "serial" });

/** Accounts made here, all removed or deactivated at the end. The demo accounts are not touched. */
const PREFIX = `e2e-made-${Date.now()}`;
const madeEmail = (name: string) => `${PREFIX}-${name}@clinic.example`;
const PASSWORD = `Pw1-${Math.random().toString(36).slice(2)}`;
const account = (name: string) => ({ name: "Made By Test", email: madeEmail(name), mobile: "+919812345678", password: PASSWORD });
const setupCode = () => {
  const code = process.env.ADMIN_SIGNUP_CODE;
  if (!code) {
    throw new Error("Set ADMIN_SIGNUP_CODE in .env.local to run the sign-up tests.");
  }
  return code;
};
const madeStaff = () =>
  withDatabase((sql) => sql`SELECT email, role, status, care_team_id FROM rpm_staff WHERE email LIKE ${`${PREFIX}%`}`);

let member: APIRequestContext;

const readTeam = async (api: APIRequestContext) =>
  (await (await api.get(TEAM_API.LIST)).json()).data as TeamData;
const findMember = (team: TeamData, email: string) => team.members.find((item) => item.email === email) as TeamMember;

test.afterAll(async () => {
  await member?.dispose();
  const ids = await withDatabase(
    (sql) => sql`UPDATE rpm_staff SET status = 'deactivated' WHERE email LIKE ${`${PREFIX}%`} RETURNING auth_user_id`,
  );
  // Their audit records are append-only, so the staff rows stay, deactivated and with no sign-in.
  for (const { auth_user_id: id } of ids) {
    const { error } = await adminClient().auth.admin.deleteUser(id);
    expect(error).toBeNull();
  }
});

test("an admin signs up with the setup code, and only an admin", async ({ page }) => {
  await page.goto(PUBLIC_PATH.STAFF_LOGIN);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(PUBLIC_PATH.STAFF_SIGNUP);
  const submit = page.getByRole("button", { name: "Create account" });
  await submit.click();
  await expect(page.getByText("Full name is required")).toBeVisible();
  await expect(page.getByText("Setup code is required")).toBeVisible();

  await page.getByLabel("Full name").fill("Made By Test");
  await page.getByLabel("Work email").fill(madeEmail("admin"));
  await page.getByLabel("Mobile number").fill("9812345678");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await expect(page.getByText("Password must be at least 8 characters, with a letter and a number")).toBeVisible();
  await expect(page.getByText("Confirm password must match the password")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Role").selectOption("Clinic admin");
  // The real code is put into the request here, so no test log ever holds it.
  await page.getByLabel("Setup code").fill("filled-in-by-the-test");
  await page.route(`**${STAFF_API.SIGN_UP}`, (route) =>
    route.continue({ postData: JSON.stringify({ ...route.request().postDataJSON(), setupCode: setupCode() }) }),
  );
  await submit.click();
  await expect(page.getByText("Account created. Please sign in.")).toBeVisible();
  await expect(page).toHaveURL(PUBLIC_PATH.STAFF_LOGIN);

  const made = await madeStaff();
  expect(made).toHaveLength(1);
  expect(made[0]).toMatchObject({ role: "clinic_admin", status: "active", care_team_id: null });
});

test("sign-up refuses a missing or wrong code, other roles, weak passwords and a used email", async ({ request }) => {
  const post = (data: object) => request.post(STAFF_API.SIGN_UP, { data });
  const good = { ...account("refused"), role: "platform_admin", setupCode: setupCode() };

  expect((await post({ ...good, setupCode: undefined })).status()).toBe(403);
  expect((await post({ ...good, setupCode: "not-the-code" })).status()).toBe(403);
  for (const role of ["nurse", "doctor", "patient", "", ["clinic_admin"]]) {
    expect((await post({ ...good, role, app_metadata: { role: "clinic_admin" } })).status()).toBe(400);
  }
  expect((await post({ ...good, password: "lettersonly" })).status()).toBe(400);
  const used = await post({ ...good, email: madeEmail("admin") });
  expect(used.status()).toBe(409);
  expect(await used.text()).not.toContain(PASSWORD);
  expect(await madeStaff()).toHaveLength(1);
});

test("only a verified clinic admin reaches the team endpoint", async ({ baseURL, request: anonymous }) => {
  const body = { ...account("intruder"), role: "nurse" };
  expect((await anonymous.get(TEAM_API.LIST)).status()).toBe(401);
  expect((await anonymous.post(TEAM_API.LIST, { data: body })).status()).toBe(401);

  const nurse = await request.newContext({ baseURL, storageState: { cookies: savedStaff("nurse").cookies, origins: [] } });
  const half = await request.newContext({ baseURL });
  await passwordStep(half, "clinic-admin");
  const clinicAdmin = await request.newContext({
    baseURL,
    storageState: { cookies: savedStaff("clinic-admin").cookies, origins: [] },
  });
  const { members, careTeams } = await readTeam(clinicAdmin);
  const demoNurse = findMember({ members, careTeams, fetchedAt: 0 }, "e2e-nurse@clinic.example");
  for (const api of [nurse, half]) {
    expect((await api.get(TEAM_API.LIST)).status()).toBe(403);
    expect((await api.post(TEAM_API.LIST, { data: { ...body, careTeamId: careTeams[0].id } })).status()).toBe(403);
    expect((await api.patch(TEAM_API.member(demoNurse.id))).status()).toBe(403);
  }

  // The clinic admin can create no admin, and deactivate neither themselves nor another admin.
  for (const role of ["clinic_admin", "platform_admin", "patient"]) {
    const res = await clinicAdmin.post(TEAM_API.LIST, { data: { ...body, role, careTeamId: careTeams[0].id } });
    expect(res.status()).toBe(400);
  }
  expect((await clinicAdmin.post(TEAM_API.LIST, { data: body })).status()).toBe(400);
  for (const email of ["e2e-clinic-admin@clinic.example", "e2e-platform-admin@clinic.example"]) {
    const { id } = findMember({ members, careTeams, fetchedAt: 0 }, email);
    expect((await clinicAdmin.patch(TEAM_API.member(id))).status()).toBe(403);
  }
  expect((await clinicAdmin.patch(TEAM_API.member("nothing"))).status()).toBe(404);
  const taken = { ...body, email: "e2e-nurse@clinic.example", careTeamId: careTeams[0].id };
  expect((await clinicAdmin.post(TEAM_API.LIST, { data: taken })).status()).toBe(409);
  expect(await madeStaff()).toHaveLength(1);
  await Promise.all([nurse.dispose(), half.dispose(), clinicAdmin.dispose()]);
});

test("the clinic admin adds a nurse, who sets up a code at first sign-in", async ({ page, baseURL }) => {
  await signInStaff(page, "clinic-admin");
  await page.goto(CLINIC_ADMIN_PATH.HOME);
  const submit = page.getByRole("button", { name: "Create account" });
  await submit.click();
  await expect(page.getByText("Initial password is required")).toBeVisible();
  await page.getByLabel("Full name").fill("Made Nurse");
  await page.getByLabel("Work email").fill(madeEmail("nurse"));
  await page.getByLabel("Mobile number").fill("9812345678");
  await page.getByLabel("Role").selectOption("Nurse");
  await page.getByLabel("Care team").selectOption("Pulmonary A (demo)");
  await page.getByLabel("Initial password").fill(PASSWORD);
  await submit.click();
  const row = page.getByRole("row").filter({ hasText: madeEmail("nurse") });
  await expect(row).toContainText("Active");
  await expect(page.getByLabel("Full name")).toHaveValue("");

  member = await request.newContext({ baseURL });
  const signIn = await member.post(STAFF_API.SIGN_IN, { data: { email: madeEmail("nurse"), password: PASSWORD } });
  expect(signIn.status()).toBe(200);
  const setUp = await member.post(STAFF_API.FACTOR);
  expect(setUp.status()).toBe(201);
  const { secret } = (await setUp.json()).data;
  expect((await member.post(STAFF_API.CODE, { data: { code: totp(secret) } })).status()).toBe(200);
  expect((await member.get(STAFF_PATIENT_API.LIST)).status()).toBe(200);
});

test("a deactivated nurse loses access at once, and the record is kept", async ({ page }) => {
  const { cookies } = await member.storageState();
  const patients = async () => (await dataClient(cookies).from("rpm_patients").select("code")).data!.length;
  expect(await patients()).toBeGreaterThan(0);

  await signInStaff(page, "clinic-admin");
  await page.goto(CLINIC_ADMIN_PATH.HOME);
  await page.getByRole("button", { name: "Deactivate Made Nurse" }).click();
  await page.getByRole("button", { name: "Yes, deactivate" }).click();
  const row = page.getByRole("row").filter({ hasText: madeEmail("nurse") });
  await expect(row).toContainText("Deactivated");
  await expect(row.getByRole("button")).toHaveCount(0);

  expect(await patients()).toBe(0);
  expect([401, 403]).toContain((await member.get(STAFF_PATIENT_API.LIST)).status());
  const again = await member.post(STAFF_API.SIGN_IN, { data: { email: madeEmail("nurse"), password: PASSWORD } });
  expect(again.status()).toBe(403);
  expect((await madeStaff()).find((item) => item.email === madeEmail("nurse"))?.status).toBe("deactivated");

  const actions = await withDatabase(
    (sql) => sql`SELECT a.action FROM rpm_audit_log a, rpm_staff s
      WHERE s.email = ${madeEmail("nurse")} AND a.action LIKE '%' || s.id || '%' ORDER BY a.created_at`,
  );
  expect(actions.map((entry) => entry.action.split(" account")[0])).toEqual(["Created nurse", "Deactivated nurse"]);
});

// Last, because it closes sign-up on this server for 15 minutes.
test("wrong setup codes are limited, after which even the right one is refused", async ({ request }) => {
  const post = (code: string) =>
    request.post(STAFF_API.SIGN_UP, { data: { ...account("limited"), role: "clinic_admin", setupCode: code } });
  const statuses: number[] = [];
  for (let attempt = 0; attempt <= SIGNUP_ATTEMPTS.MAX; attempt += 1) {
    statuses.push((await post("not-the-code")).status());
  }
  expect(statuses[statuses.length - 1]).toBe(429);
  expect((await post(setupCode())).status()).toBe(429);
});
