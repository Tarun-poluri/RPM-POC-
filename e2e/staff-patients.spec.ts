import { expect, test, type APIResponse } from "@playwright/test";
import { DOCTOR_PATH, NURSE_PATH, STAFF_PATIENT_API, patientPath, patientSetupPath } from "../src/utils/constant";
import { dataClient, savedStaff, signInStaff, staffEmail, withDatabase } from "./auth";

test.describe.configure({ mode: "serial" });

/** An invented address, new each run. No message is ever sent to it. */
const EMAIL = `onboarding-${Date.now()}@patients.example`;
const NAME = "Test Onboarding Patient";
/** The patient this run adds, and removes again at the end. */
let added = { id: "", code: "" };

const message = async (res: APIResponse) => [res.status(), (await res.json()).message];

// Only the rows this run made. The audit log keeps its entries under the code.
test.afterAll(async () => {
  await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE email LIKE ${`%${EMAIL}`} AND full_name = ${NAME}`);
});

test("the list shows the care team's patients, with search and filters", async ({ page }) => {
  await signInStaff(page, "nurse");
  await page.goto(NURSE_PATH.PATIENTS);
  const row = page.getByRole("row", { name: /P-0036/ });
  await expect(row).toContainText(/Linked|Not linked/);
  await expect(row).toContainText(/Baseline (building|active): \d+ of 14/);

  await page.getByLabel("Search patients").fill("p-0036");
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByLabel("Search patients").fill("no such person");
  await expect(page.getByText("No data found")).toBeVisible();
  await page.getByLabel("Search patients").fill("");
  await page.getByRole("button", { name: /^Setting up ·/ }).click();
  await expect(page.getByRole("row", { name: /P-0036/ })).toHaveCount(0);
});

test("adding a patient: the same checks on the form and the server, then a code", async ({ page }) => {
  test.setTimeout(90_000);
  await signInStaff(page, "nurse");
  await page.goto(NURSE_PATH.ADD_PATIENT);
  await page.getByRole("button", { name: "Add patient" }).click();
  for (const text of [
    "Full name is required",
    "Email is required",
    "Date of birth is required",
    "Garmin connect check is required",
  ]) {
    await expect(page.getByText(text)).toBeVisible();
  }
  // The messages follow the typing.
  await page.getByLabel("Full name").fill("R2");
  await expect(page.getByText("Full name is required")).toBeHidden();
  await expect(page.getByText("Full name must be at least 2 letters, with no numbers")).toBeVisible();
  await page.getByLabel("Full name").fill(NAME);
  await expect(page.getByText(/^Full name (is|must)/)).toBeHidden();

  const options = (await (await page.request.get(STAFF_PATIENT_API.OPTIONS)).json()).data;
  const input = {
    name: NAME,
    email: EMAIL,
    dateOfBirth: "1960-04-12",
    reminderTime: "09:00",
    doctorId: options.doctors[0].id,
    watchLoan: "Test watch",
    hasGarminPhone: true,
  };
  const post = (change: object) => page.request.post(STAFF_PATIENT_API.LIST, { data: { ...input, ...change } });
  expect(await message(await post({ email: "" }))).toEqual([400, "Email is required"]);
  expect(await message(await post({ email: "asha" }))).toEqual([400, "Email must be a valid email address"]);
  expect(await message(await post({ email: staffEmail("nurse") }))).toEqual([
    409,
    "This email belongs to a staff account.",
  ]);
  expect(await message(await post({ name: "R2" }))).toEqual([
    400,
    "Full name must be at least 2 letters, with no numbers",
  ]);
  expect((await post({ hasGarminPhone: false })).status()).toBe(400);
  expect((await post({ doctorId: "00000000-0000-0000-0000-000000000000" })).status()).toBe(400);
  expect(await message(await post({ email: "P-0036@Patients.example" }))).toEqual([
    409,
    "This email is already used by another patient.",
  ]);

  await page.getByLabel("Full name").fill(NAME);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Date of birth").fill(input.dateOfBirth);
  await page.getByLabel("Doctor").selectOption(options.doctors[0].name);
  await page.getByLabel("Watch on loan (optional)").fill(input.watchLoan);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Add patient" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Set up ${NAME}`, { timeout: 60_000 });
  await expect(page.getByText("No message was sent", { exact: false })).toBeVisible();

  await withDatabase(async (sql) => {
    const [row] = await sql`SELECT id, code, doctor_id, is_simulated FROM rpm_patients WHERE email = ${EMAIL}`;
    added = { id: row.id, code: row.code };
    expect(added.code).toMatch(/^P-\d{4,}$/);
    expect(row.doctor_id).toBe(input.doctorId);
    const [queued] = await sql`SELECT body, status FROM rpm_outbox WHERE patient_id = ${row.id}`;
    expect(queued.status).toBe("test_mode");
    expect(queued.body).toContain(added.code);
    expect(queued.body).not.toContain(NAME);
    expect(queued.body).not.toContain(EMAIL);
  });
});

test("staff correct the email of a patient who has no sign-in yet", async ({ page }) => {
  test.setTimeout(90_000);
  await signInStaff(page, "nurse");
  await page.goto(patientPath(NURSE_PATH.PATIENTS, added.id));
  const field = page.getByLabel("Patient email");
  await expect(field).toHaveValue(EMAIL);
  await field.fill("asha");
  await page.getByRole("button", { name: "Save email" }).click();
  await expect(page.getByText("Patient email must be a valid email address")).toBeVisible();
  await field.fill(`fixed-${EMAIL}`);
  await page.getByRole("button", { name: "Save email" }).click();
  await expect(page.getByText("Email saved.")).toBeVisible();

  const put = (email: string) => page.request.put(STAFF_PATIENT_API.email(added.id), { data: { email } });
  expect(await message(await put("p-0036@patients.example"))).toEqual([
    409,
    "This email is already used by another patient.",
  ]);
  expect((await put(EMAIL)).status()).toBe(200);
  // Another care team cannot.
  const other = await dataClient(savedStaff("nurse-b").cookies).rpc("rpm_set_patient_email", {
    p_patient_id: added.id,
    p_email: `other-${EMAIL}`,
  });
  expect(other.error!.code).toBe("RP404");
  const actions = await withDatabase(
    (sql) => sql`SELECT 1 FROM rpm_audit_log WHERE patient_code = ${added.code} AND action = 'Changed patient email'`,
  );
  expect(actions.length).toBeGreaterThan(0);
});

test("the checklist follows the patient's steps, and finishes only when all are done", async ({ page }) => {
  test.setTimeout(120_000);
  await signInStaff(page, "nurse");
  await page.goto(patientSetupPath(NURSE_PATH.PATIENTS, added.id));
  const finish = page.getByRole("button", { name: "Finish setup" });
  await expect(page.getByText("1 of 11 done")).toBeVisible();
  await expect(finish).toBeDisabled();
  expect((await page.request.post(STAFF_PATIENT_API.finish(added.id))).status()).toBe(409);

  const boxes = page.getByRole("checkbox");
  for (let index = 1; index < 6; index += 1) {
    await boxes.nth(index).click();
    await expect(boxes.nth(index)).toBeChecked();
  }
  await expect(page.getByText("6 of 11 done")).toBeVisible();
  const bad = await page.request.put(STAFF_PATIENT_API.onboarding(added.id), { data: { item: "x", done: true } });
  expect(bad.status()).toBe(400);

  // What the patient does on their own device, and the watch's first day.
  await withDatabase(async (sql) => {
    await sql`UPDATE rpm_patients SET auth_user_id = gen_random_uuid(), city = 'Pune', gender = 'female'
      WHERE id = ${added.id}`;
    await sql`INSERT INTO rpm_consents (patient_id, kind, notice_version)
      VALUES (${added.id}, 'monitoring', 'test'), (${added.id}, 'care_team_sharing', 'test')`;
    await sql`INSERT INTO rpm_health_profiles (patient_id, breathlessness, conditions, oxygen, smoking)
      VALUES (${added.id}, 1, ARRAY['Diabetes'], 'no', 'never')`;
    await sql`INSERT INTO rpm_watch_links (patient_id, linked) VALUES (${added.id}, true)`;
  });
  await expect(page.getByText("10 of 11 done")).toBeVisible({ timeout: 20_000 });
  // No watch data yet, so not complete (BR-69).
  await expect(finish).toBeDisabled();
  expect((await page.request.post(STAFF_PATIENT_API.finish(added.id))).status()).toBe(409);

  await withDatabase(async (sql) => {
    await sql`INSERT INTO rpm_watch_daily (patient_id, day, resting_hr) VALUES (${added.id}, current_date, 77)`;
    await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever, spo2, by_family)
      VALUES (${added.id}, 'worse', false, false, false, 94, true)`;
  });
  await expect(page.getByText("11 of 11 done")).toBeVisible({ timeout: 20_000 });
  // It can't be undone, so it asks first.
  await finish.click();
  const popup = page.getByRole("dialog", { name: "Finish setup?" });
  await popup.getByRole("button", { name: "Cancel" }).click();
  await expect(popup).toBeHidden();
  await expect(page.getByText("Setup is finished.")).toHaveCount(0);
  await finish.click();
  await popup.getByRole("button", { name: "Yes, finish" }).click();
  await expect(page.getByText("Setup is finished.")).toBeVisible();
  const locked = await page.request.put(STAFF_PATIENT_API.onboarding(added.id), {
    data: { item: "habits", done: false },
  });
  expect(locked.status()).toBe(409);
});

test("the patient page shows their record, and each opening is audited", async ({ page }) => {
  const opened = () =>
    withDatabase(async (sql) => {
      const rows = await sql`SELECT 1 FROM rpm_audit_log
        WHERE patient_code = ${added.code} AND action = 'Opened patient page'`;
      return rows.length;
    });
  await signInStaff(page, "doctor");
  const before = await opened();
  await page.goto(patientPath(DOCTOR_PATH.PATIENTS, added.id));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
  await expect(page.getByText("Filled in by family member").first()).toBeVisible();
  await expect(page.getByText("94%")).toBeVisible();
  await expect(page.getByText("Baseline building: 1 of 14")).toBeVisible();
  await expect(page.getByText("Diabetes")).toBeVisible();
  await expect(page.getByText("Test watch")).toBeVisible();
  await expect(page.getByText("flags readings for clinician review", { exact: false })).toBeVisible();
  expect(await opened()).toBe(before + 1);

  await withDatabase(async (sql) => {
    const actions = await sql`SELECT action FROM rpm_audit_log WHERE patient_code = ${added.code}`;
    const written = actions.map((row) => row.action);
    for (const action of ["Added patient", "Opened setup checklist", "Finished patient setup"]) {
      expect(written).toContain(action);
    }
  });

  for (const path of [patientPath(DOCTOR_PATH.PATIENTS, added.id), patientSetupPath(DOCTOR_PATH.PATIENTS, added.id)]) {
    await page.goto(path);
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),
    ).toBe(false);
  }
});

test("another care team gets 404, admins get 403, and nothing can be written directly", async ({ page }) => {
  const endpoints = [
    STAFF_PATIENT_API.detail(added.id),
    STAFF_PATIENT_API.setup(added.id),
    STAFF_PATIENT_API.onboarding(added.id),
  ];
  await signInStaff(page, "nurse-b");
  for (const url of endpoints) {
    expect((await page.request.get(url)).status()).toBe(404);
  }
  const tick = await page.request.put(endpoints[2], { data: { item: "habits", done: true } });
  expect(tick.status()).toBe(404);
  expect((await page.request.post(STAFF_PATIENT_API.finish(added.id))).status()).toBe(404);
  expect((await page.request.get(STAFF_PATIENT_API.detail("not-an-id"))).status()).toBe(404);
  const screen = await page.goto(patientPath(NURSE_PATH.PATIENTS, added.id));
  expect(screen!.status()).toBe(404);
  const list = (await (await page.request.get(STAFF_PATIENT_API.LIST)).json()).data;
  expect(list.patients).toEqual([]);

  await page.context().clearCookies();
  await signInStaff(page, "clinic-admin");
  for (const url of [STAFF_PATIENT_API.LIST, ...endpoints]) {
    expect((await page.request.get(url)).status()).toBe(403);
  }

  const nurse = dataClient(savedStaff("nurse").cookies);
  const row = { patient_id: added.id, patient_code: added.code, channel: "x", kind: "x", body: "x", status: "sent" };
  expect((await nurse.from("rpm_outbox").insert(row)).error).not.toBeNull();
  expect((await nurse.from("rpm_patients").update({ full_name: "Changed" }).eq("id", added.id)).data).toBeNull();
  const own = await nurse.from("rpm_patients").select("full_name").eq("id", added.id).single();
  expect(own.data!.full_name).toBe(NAME);
  // Simulated patients belong only to a demo team (BR-87), and every test team is one.
  await withDatabase(async (sql) => {
    const [team] = await sql`SELECT t.is_demo FROM rpm_care_teams t
      JOIN rpm_staff s ON s.care_team_id = t.id WHERE s.email = ${staffEmail("nurse")}`;
    expect(team.is_demo).toBe(true);
  });
});

test("the patient list is shown a page at a time", async ({ page }) => {
  await signInStaff(page, "nurse");
  await page.goto(NURSE_PATH.PATIENTS);
  const pages = page.getByRole("navigation", { name: "Pages" });
  // Five to a page, so the demo team always has a second page.
  await pages.getByLabel("Rows per page").selectOption("5");
  await expect(pages).toContainText("Page 1 of");
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await expect(pages.getByRole("button", { name: "Previous" })).toBeDisabled();
  await pages.getByRole("button", { name: "Next" }).click();
  await expect(pages).toContainText("Page 2 of");
  // A search starts again from the first page.
  await page.getByLabel("Search patients").fill("p-0036");
  await expect(page.locator("tbody tr")).toHaveCount(1);
});
