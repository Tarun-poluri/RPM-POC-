import { expect, test, type APIResponse } from "@playwright/test";
import { DOCTOR_PATH, PATIENT_API, PATIENT_PATH, PUBLIC_PATH, STAFF_PATIENT_API } from "../src/utils/constant";
import { adminClient, anonClient, dataClient, savedStaff, signInStaff, withDatabase } from "./auth";

test.describe.configure({ mode: "serial" });

/** Invented addresses and a code, new each run. No message is ever sent to them. */
const STAMP = String(Date.now());
const EMAIL = `signup-${STAMP}@patients.example`;
const OTHER_EMAIL = `signup-other-${STAMP}@patients.example`;
const CODE = `P-${STAMP.slice(-6)}`;
const NAME = "Test Signup Patient";
const PASSWORD = `Test-1-${STAMP}`;
const accounts: string[] = [];

const message = async (res: APIResponse) => [res.status(), (await res.json()).message];
const patientRow = () =>
  withDatabase(async (sql) => {
    const [row] = await sql`SELECT id, code, auth_user_id FROM rpm_patients WHERE email = ${EMAIL}`;
    return row;
  });

// Only what this run made. The audit log keeps its entries under the code.
test.afterAll(async () => {
  const linked = await withDatabase(
    (sql) => sql`DELETE FROM rpm_patients WHERE full_name = ${NAME}
      AND email = ANY(${[EMAIL, OTHER_EMAIL]}) RETURNING auth_user_id`,
  );
  for (const id of [...accounts, ...linked.map((row) => row.auth_user_id).filter(Boolean)]) {
    await adminClient().auth.admin.deleteUser(id);
  }
});

test("a doctor can give the patient code, in the right shape and only once", async ({ page }) => {
  test.setTimeout(90_000);
  await signInStaff(page, "doctor");
  await page.goto(DOCTOR_PATH.ADD_PATIENT);
  const field = page.getByLabel("Patient code (optional)");
  const badShape = page.getByText("Patient code must be P- followed by 4 to 6 digits");
  for (const wrong of ["P-123", "P-1234567", "Asha 4", "SIM-0001"]) {
    await field.fill(wrong);
    await field.blur();
    await expect(badShape).toBeVisible();
  }
  await field.fill(CODE.toLowerCase());
  await expect(badShape).toBeHidden();

  const options = (await (await page.request.get(STAFF_PATIENT_API.OPTIONS)).json()).data;
  const input = {
    name: NAME,
    email: OTHER_EMAIL,
    dateOfBirth: "1960-04-12",
    reminderTime: "09:00",
    doctorId: options.doctors[0].id,
    watchLoan: "",
    hasGarminPhone: true,
  };
  const post = (change: object) => page.request.post(STAFF_PATIENT_API.LIST, { data: { ...input, ...change } });
  expect(await message(await post({ patientCode: "Asha" }))).toEqual([
    400,
    "Patient code must be P- followed by 4 to 6 digits",
  ]);
  expect(await message(await post({ patientCode: "p-0036" }))).toEqual([409, "This patient code is already in use"]);

  await page.getByLabel("Full name").fill(NAME);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Date of birth").fill(input.dateOfBirth);
  await page.getByLabel("Doctor").selectOption(options.doctors[0].name);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Add patient" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Set up ${NAME}`, { timeout: 60_000 });

  expect(await message(await post({ patientCode: CODE }))).toEqual([409, "This patient code is already in use"]);
  // Left blank, the number is still assigned.
  const automatic = await post({ patientCode: "" });
  expect(automatic.status()).toBe(201);
  expect((await automatic.json()).data.code).toMatch(/^P-\d{4,}$/);

  await withDatabase(async (sql) => {
    const [row] = await sql`SELECT code FROM rpm_patients WHERE email = ${EMAIL}`;
    expect(row.code).toBe(CODE);
    const actions = await sql`SELECT 1 FROM rpm_audit_log WHERE patient_code = ${CODE} AND action = 'Added patient'`;
    expect(actions).toHaveLength(1);
  });
  // The database refuses free text from a direct call too.
  const direct = await dataClient(savedStaff("doctor").cookies).rpc("rpm_add_patient", {
    p_full_name: NAME,
    p_email: `direct-${EMAIL}`,
    p_date_of_birth: input.dateOfBirth,
    p_reminder_time: input.reminderTime,
    p_doctor_id: input.doctorId,
    p_watch_loan: null,
    p_patient_code: "Asha",
  });
  expect(direct.error!.code).toBe("RP451");
});

test("the added patient signs up with that email, and gives consent themselves first", async ({ page }) => {
  test.setTimeout(150_000);
  const consents = () =>
    withDatabase(async (sql) => {
      const rows = await sql`SELECT c.kind FROM rpm_consents c JOIN rpm_patients p ON p.id = c.patient_id
        WHERE p.email = ${EMAIL}`;
      return rows.length;
    });
  expect((await patientRow()).auth_user_id).toBeNull();
  expect(await consents()).toBe(0);

  // Staff cannot consent for them.
  const doctor = dataClient(savedStaff("doctor").cookies);
  const { id } = await patientRow();
  const forged = await doctor.from("rpm_consents").insert({ patient_id: id, kind: "monitoring", notice_version: "x" });
  expect(forged.error).not.toBeNull();
  // Sign-up is the server's to do: nobody may ask who has signed up.
  expect((await anonClient().rpc("rpm_patient_signup_state", { p_email: EMAIL })).error).not.toBeNull();

  // A login the app did not make for a patient cannot claim the record.
  const stray = await adminClient().auth.admin.createUser({ email: EMAIL, password: PASSWORD, email_confirm: true });
  expect(stray.error).toBeNull();
  const outsider = anonClient();
  expect((await outsider.auth.signInWithPassword({ email: EMAIL, password: PASSWORD })).error).toBeNull();
  expect((await outsider.rpc("rpm_link_patient")).data).toBeNull();
  expect((await adminClient().auth.admin.deleteUser(stray.data.user!.id)).error).toBeNull();

  await page.goto(PUBLIC_PATH.SIGNUP);
  await page.getByLabel("Email").fill(EMAIL.toUpperCase());
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(PATIENT_PATH.CONSENT, { timeout: 30_000 });
  expect((await patientRow()).auth_user_id).not.toBeNull();

  const again = await page.request.post(PATIENT_API.SIGN_UP, { data: { email: EMAIL, password: PASSWORD } });
  expect(await message(again)).toEqual([409, "This user already exists. Please sign in."]);
  // Once they sign in with it, staff can no longer change it.
  const staffPage = await page.context().browser()!.newContext({ baseURL: new URL(page.url()).origin });
  await staffPage.addCookies(savedStaff("doctor").cookies);
  const changed = await staffPage.request.put(STAFF_PATIENT_API.email(id), { data: { email: OTHER_EMAIL } });
  expect(await message(changed)).toEqual([409, "This patient already signs in with their email."]);
  await staffPage.close();

  await page.goto(PATIENT_PATH.CONSENT);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Before we start");
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page.getByText("Consent to monitoring is required")).toBeVisible();
  await page.getByLabel("I agree to monitoring").check();
  await page.getByLabel("I agree to share with my care team").check();
  await page.getByRole("button", { name: "Agree and continue" }).click();

  await expect(page).toHaveURL(PATIENT_PATH.DETAILS, { timeout: 30_000 });
  expect(await consents()).toBe(2);
  await page.getByLabel("Gender").selectOption("Female");
  await page.getByLabel("City or town").fill("Chennai");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page).toHaveURL(PATIENT_PATH.HEALTH, { timeout: 30_000 });
  await page.getByLabel("I walk slower than people my age").check();
  await page.getByLabel("None of these").check();
  await page.getByRole("group", { name: "Oxygen at home?" }).getByLabel("No").check();
  await page.getByLabel("Never").check();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page).toHaveURL(PATIENT_PATH.WATCH, { timeout: 30_000 });
  await page.getByRole("button", { name: "Connect fitness watch", exact: true }).click();
  await expect(page.getByText("Watch linked.")).toBeVisible();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(PATIENT_PATH.HOME, { timeout: 30_000 });
  expect(page.url()).not.toContain(PUBLIC_PATH.LOGIN);
});
