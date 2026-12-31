import { expect, request, test, type APIRequestContext } from "@playwright/test";
import {
  CLINIC_ADMIN_PATH,
  PUBLIC_PATH,
  STAFF_API,
  STAFF_PATIENT_API,
  TEAM_API,
} from "../src/utils/constant";
import type { TeamData, TeamMember } from "../src/types/team-type";
import { adminClient, dataClient, savedStaff, signInStaff, withDatabase } from "./auth";

test.describe.configure({ mode: "serial" });

/** Accounts made here, all removed or deactivated at the end. The demo accounts are not touched. */
const PREFIX = `e2e-made-${Date.now()}`;
const madeEmail = (name: string) => `${PREFIX}-${name}@clinic.example`;
const PASSWORD = `Pw1-${Math.random().toString(36).slice(2)}`;
const account = (name: string) => ({ name: "Made By Test", email: madeEmail(name), password: PASSWORD });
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

test("an admin signs up, and only an admin", async ({ page }) => {
  await page.goto(PUBLIC_PATH.STAFF_SIGNUP);
  const submit = page.getByRole("button", { name: "Create account" });
  await submit.click();
  await expect(page.getByText("Full name is required")).toBeVisible();

  await page.getByLabel("Full name").fill("Made By Test");
  await page.getByLabel("Work email").fill(madeEmail("admin"));
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await expect(page.getByText("Password must be at least 8 characters, with a letter and a number")).toBeVisible();
  await expect(page.getByText("Confirm password must match the password")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Role").selectOption("Clinic admin");
  await submit.click();
  await expect(page.getByText("Account created. Please sign in.")).toBeVisible();
  await expect(page).toHaveURL(PUBLIC_PATH.STAFF_LOGIN);

  const made = await madeStaff();
  expect(made).toHaveLength(1);
  expect(made[0]).toMatchObject({ role: "clinic_admin", status: "active", care_team_id: null });
});

test("sign-up refuses other roles, weak passwords and a used email", async ({ request }) => {
  const post = (data: object) => request.post(STAFF_API.SIGN_UP, { data });
  const good = { ...account("refused"), role: "platform_admin" };

  for (const role of ["nurse", "doctor", "patient", "", ["clinic_admin"]]) {
    expect((await post({ ...good, role, app_metadata: { role: "clinic_admin" } })).status()).toBe(400);
  }
  expect((await post({ ...good, password: "lettersonly" })).status()).toBe(400);
  const used = await post({ ...good, email: madeEmail("admin") });
  expect(used.status()).toBe(409);
  expect(await used.text()).not.toContain(PASSWORD);
  expect(await madeStaff()).toHaveLength(1);
});

test("only a clinic admin reaches the team endpoint", async ({ baseURL, request: anonymous }) => {
  const body = { ...account("intruder"), role: "nurse" };
  expect((await anonymous.get(TEAM_API.LIST)).status()).toBe(401);
  expect((await anonymous.post(TEAM_API.LIST, { data: body })).status()).toBe(401);

  const nurse = await request.newContext({ baseURL, storageState: { cookies: savedStaff("nurse").cookies, origins: [] } });
  const clinicAdmin = await request.newContext({
    baseURL,
    storageState: { cookies: savedStaff("clinic-admin").cookies, origins: [] },
  });
  const { members, careTeams } = await readTeam(clinicAdmin);
  const demoNurse = findMember({ members, careTeams, fetchedAt: 0 }, "e2e-nurse@clinic.example");
  expect((await nurse.get(TEAM_API.LIST)).status()).toBe(403);
  expect((await nurse.post(TEAM_API.LIST, { data: { ...body, careTeamId: careTeams[0].id } })).status()).toBe(403);
  expect((await nurse.patch(TEAM_API.member(demoNurse.id))).status()).toBe(403);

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
  await Promise.all([nurse.dispose(), clinicAdmin.dispose()]);
});

test("the clinic admin adds a nurse, who signs in with the password", async ({ page, baseURL }) => {
  await signInStaff(page, "clinic-admin");
  await page.goto(CLINIC_ADMIN_PATH.HOME);
  const submit = page.getByRole("button", { name: "Create account" });
  await submit.click();
  await expect(page.getByText("Initial password is required")).toBeVisible();
  await page.getByLabel("Full name").fill("Made Nurse");
  await page.getByLabel("Work email").fill(madeEmail("nurse"));
  await page.getByLabel("Role").selectOption("Nurse");
  await page.getByLabel("Care team").selectOption("Pulmonary A (demo)");
  await page.getByLabel("Initial password").fill(PASSWORD);
  await submit.click();
  const row = page.getByRole("row").filter({ hasText: madeEmail("nurse") });
  await expect(row).toContainText("Active");
  // The message no longer promises a login code: that step was removed.
  await expect(page.getByText("Account created.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("");
  // Fields that were left before saving show no leftover messages.
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);

  member = await request.newContext({ baseURL });
  const signIn = await member.post(STAFF_API.SIGN_IN, { data: { email: madeEmail("nurse"), password: PASSWORD } });
  expect(signIn.status()).toBe(200);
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

test("the eye button shows and hides a password, and an empty field says so when left", async ({ page }) => {
  await page.goto(PUBLIC_PATH.STAFF_LOGIN);
  const password = page.getByLabel("Password", { exact: true });
  await password.focus();
  await password.blur();
  await expect(page.getByText("Password is required")).toBeVisible();
  await password.fill("abc12345");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
});

test("the clinic admin keeps the clinic email, and no staff account takes a patient's email", async ({ page }) => {
  await signInStaff(page, "clinic-admin");
  const team = (await readTeam(page.request)).careTeams.find((item) => item.name === "Pulmonary A (demo)")!;
  await page.goto(CLINIC_ADMIN_PATH.HOME);
  const field = page.getByLabel(`Clinic email for ${team.name}`, { exact: true });
  const save = page.getByRole("button", { name: `Save clinic email for ${team.name}` });
  await field.fill("not-an-email");
  await save.click();
  await expect(page.getByText("Clinic email must be a valid email address")).toBeVisible();
  expect((await page.request.put(TEAM_API.careTeam(team.id), { data: { email: "no" } })).status()).toBe(400);

  const changed = `changed-${PREFIX}@clinic.example`;
  await field.fill(changed);
  await save.click();
  await expect(page.getByText("Clinic email saved.")).toBeVisible();
  expect((await readTeam(page.request)).careTeams.find((item) => item.id === team.id)!.clinicEmail).toBe(changed);
  const restored = await page.request.put(TEAM_API.careTeam(team.id), { data: { email: team.clinicEmail } });
  expect(restored.status()).toBe(200);

  const taken = await page.request.post(TEAM_API.LIST, {
    data: { ...account("x"), email: "p-0038@patients.example", role: "nurse", careTeamId: team.id },
  });
  expect(taken.status()).toBe(409);
});
