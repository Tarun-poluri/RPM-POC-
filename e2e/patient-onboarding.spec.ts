import { createServerClient } from "@supabase/ssr";
import { expect, test, type APIResponse, type BrowserContext } from "@playwright/test";
import { DOCTOR_PATH, PATIENT_API, PATIENT_PATH, PUBLIC_PATH, STAFF_PATIENT_API } from "../src/utils/constant";
import { adminClient, anonClient, dataClient, savedStaff, signInStaff, withDatabase } from "./auth";

test.describe.configure({ mode: "serial" });

/** Invented numbers and a code, new each run. No message is ever sent to them. */
const STAMP = String(Date.now());
const DIGITS = `7${STAMP.slice(-9)}`;
const OTHER_DIGITS = `8${STAMP.slice(-9)}`;
const CODE = `P-${STAMP.slice(-6)}`;
const NAME = "Test Signup Patient";
let accountId = "";

const message = async (res: APIResponse) => [res.status(), (await res.json()).message];

// Only what this run made. The audit log keeps its entries under the code.
test.afterAll(async () => {
  await withDatabase(
    (sql) => sql`DELETE FROM rpm_patients WHERE full_name = ${NAME}
      AND phone = ANY(${[`91${DIGITS}`, `91${OTHER_DIGITS}`]})`,
  );
  if (accountId) {
    await adminClient().auth.admin.deleteUser(accountId);
  }
});

/**
 * Stands in for the login code, which only reaches Supabase's test numbers: makes a confirmed phone
 * account, signs it in, joins it to the record as `verifyCode` does, and puts the session in the browser.
 */
async function signUpByPhone(context: BrowserContext, phone: string) {
  const password = `Test-${crypto.randomUUID()}`;
  const made = await adminClient().auth.admin.createUser({ phone, password, phone_confirm: true });
  expect(made.error).toBeNull();
  accountId = made.data.user!.id;

  const jar = new Map<string, string>();
  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (all) => all.forEach(({ name, value }) => jar.set(name, value)),
      },
    },
  );
  expect((await client.auth.signInWithPassword({ phone, password })).error).toBeNull();
  const linked = await client.rpc("rpm_link_patient");
  expect(linked.error).toBeNull();
  await expect.poll(() => jar.size).toBeGreaterThan(0);
  await context.addCookies([...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/" })));
  return linked.data as string;
}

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
    mobile: `+91${OTHER_DIGITS}`,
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
  await page.getByLabel("Mobile number").fill(DIGITS);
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
    const [row] = await sql`SELECT code FROM rpm_patients WHERE phone = ${`91${DIGITS}`}`;
    expect(row.code).toBe(CODE);
    const actions = await sql`SELECT 1 FROM rpm_audit_log WHERE patient_code = ${CODE} AND action = 'Added patient'`;
    expect(actions).toHaveLength(1);
  });
  // The database refuses free text from a direct call too.
  const direct = await dataClient(savedStaff("doctor").cookies).rpc("rpm_add_patient", {
    p_full_name: NAME,
    p_phone: `91${DIGITS}`,
    p_date_of_birth: input.dateOfBirth,
    p_reminder_time: input.reminderTime,
    p_doctor_id: input.doctorId,
    p_watch_loan: null,
    p_patient_code: "Asha",
  });
  expect(direct.error!.code).toBe("RP451");
});

test("the added patient signs up with that number, and gives consent themselves first", async ({ page }) => {
  test.setTimeout(150_000);
  const isSignedUp = async () => (await anonClient().rpc("rpm_is_signed_up", { p_phone: `+91${DIGITS}` })).data;
  const consents = () =>
    withDatabase(async (sql) => {
      const rows = await sql`SELECT c.kind FROM rpm_consents c JOIN rpm_patients p ON p.id = c.patient_id
        WHERE p.phone = ${`91${DIGITS}`}`;
      return rows.length;
    });
  expect(await isSignedUp()).toBe(false);
  expect(await consents()).toBe(0);

  // Staff cannot consent for them.
  const doctor = dataClient(savedStaff("doctor").cookies);
  const id = await withDatabase(async (sql) => {
    const [row] = await sql`SELECT id FROM rpm_patients WHERE phone = ${`91${DIGITS}`}`;
    return row.id as string;
  });
  const forged = await doctor.from("rpm_consents").insert({ patient_id: id, kind: "monitoring", notice_version: "x" });
  expect(forged.error).not.toBeNull();

  expect(await signUpByPhone(page.context(), `91${DIGITS}`)).toBe(id);
  expect(await isSignedUp()).toBe(true);
  const again = await page.request.post(PATIENT_API.SEND_CODE, {
    data: { mobile: `+91${DIGITS}`, mode: "signup" },
  });
  expect(again.status()).toBe(409);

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
  await page.getByRole("button", { name: "Connect Garmin", exact: true }).click();
  await expect(page.getByText("Watch linked.")).toBeVisible();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(PATIENT_PATH.HOME, { timeout: 30_000 });
  expect(page.url()).not.toContain(PUBLIC_PATH.LOGIN);
});
