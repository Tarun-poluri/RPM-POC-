import { expect, test } from "@playwright/test";
import { CLINIC_ADMIN_PATH, PATIENT_API, PATIENT_DATA_API, PATIENT_PATH } from "../src/utils/constant";
import { adminClient, anonClient, dataClient, savedStaff, signInStaff, withDatabase } from "./auth";
import { dayBefore, scenario, watch } from "./scenario";

/** Screens and the engine take readings, usual ranges and clinic settings from database rows only. */
const STAMP = String(Date.now());
const EMAIL = `data-${STAMP}@patients.example`;

test.describe("a patient", () => {
  test.afterAll(async () => {
    const rows = await withDatabase(
      (sql) => sql`DELETE FROM rpm_patients WHERE email = ${EMAIL} RETURNING auth_user_id`,
    );
    for (const row of rows) {
      if (row.auth_user_id) {
        await adminClient().auth.admin.deleteUser(row.auth_user_id);
      }
    }
  });

  test("with no readings sees No data found, then only the stored values and usual range", async ({ page }) => {
    test.setTimeout(120_000);
    // Not onboarded, so the engine leaves the rows made here alone.
    const [{ id }] = await withDatabase(
      (sql) => sql`INSERT INTO rpm_patients (care_team_id, code, email, full_name, setup_completed_at)
        SELECT care_team_id, ${`T-${STAMP}`}, ${EMAIL}, 'Test Data Patient', now()
        FROM rpm_staff WHERE email = 'e2e-nurse@clinic.example' RETURNING id`,
    );
    const signUp = await page.request.post(PATIENT_API.SIGN_UP, {
      data: { email: EMAIL, password: `Test-1-${STAMP}` },
    });
    expect(signUp.status()).toBe(201);

    const trend = (label: string) => page.getByText(label, { exact: true }).locator("xpath=ancestor::div[2]");
    await page.goto(PATIENT_PATH.PROGRESS);
    await expect(page.getByRole("img", { name: /last \d+ days/ })).toHaveCount(0);
    await expect(trend("Overnight SpO2")).toContainText("No data found");
    await page.goto(PATIENT_PATH.HOME);
    await expect(page.getByRole("listitem").filter({ hasText: "Watch worn at night" })).toContainText("No data found");
    await expect(page.getByRole("listitem").filter({ hasText: "Your readings" })).toContainText("No data found");

    // Readings alone give no usual range: it is never worked out on the screen's side.
    await withDatabase((sql) => watch(sql, id, "resting_hr", 75, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
    await page.goto(PATIENT_PATH.PROGRESS);
    await expect(page.getByRole("img", { name: /^Resting heart rate, last 12 days/ })).toBeVisible();
    await expect(page.getByText("Usual range: No data found")).toBeVisible();
    await expect(page.getByText(/^Usual \d/)).toHaveCount(0);

    await withDatabase(
      (sql) => sql`INSERT INTO rpm_baselines
          (patient_id, measure, median, spread, low, high, source_days, threshold_version)
        SELECT ${id}, 'resting_hr', 66, 2, 60, 72, ARRAY[${dayBefore(1)}]::date[], max(version)
        FROM rpm_threshold_versions`,
    );
    await page.reload();
    await expect(page.getByText("Usual 60 to 72 beats a minute")).toBeVisible();
    await expect(page.getByText("Higher than usual")).toBeVisible();

    // Row-level security: their own baseline and no one else's, and the settings are read only.
    const client = dataClient(await page.context().cookies());
    const baselines = await client.from("rpm_baselines").select("patient_id");
    expect(baselines.data?.map((row) => row.patient_id)).toEqual([id]);
    const written = await client.from("rpm_lookup_options").update({ label: "x" }).eq("list", "gender").select();
    expect(written.error).not.toBeNull();
    // The check-in form offers what the lookup table holds.
    const profile = (await (await page.request.get(PATIENT_DATA_API.PROFILE)).json()).data;
    expect(profile.options.breathing.map((option: { label: string }) => option.label)).toEqual([
      "Same as usual",
      "Worse than usual",
      "Much worse",
    ]);
    expect(profile.redFlags).toEqual(["much_worse"]);
  });
});

test("the engine takes the escalation timings from the clinic settings", async () => {
  await scenario(async (sql, id) => {
    const steps = async () => {
      const rows = await sql`SELECT details ->> 'step' AS step FROM rpm_alert_events
        WHERE patient_id = ${id} AND kind = 'notified'`;
      return rows.map((row) => row.step as string).sort();
    };
    const escalateAfter = (seconds: number) =>
      sql`SELECT private.escalate(id, urgent_at + make_interval(secs => ${seconds}))
        FROM rpm_alerts WHERE patient_id = ${id}`;
    // Rolled back with the rest of the scenario.
    await sql`UPDATE rpm_clinic_settings SET demo_urgent_doctor_minutes = 2`;
    await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
      VALUES (${id}, 'much_worse', false, false, false)`;
    await escalateAfter(119);
    expect(await steps()).toEqual(["urgent_nurse"]);
    await escalateAfter(120);
    expect(await steps()).toEqual(["urgent_doctor", "urgent_nurse"]);
  });
});

test("the on-call screen shows the timings and hours the engine uses", async ({ page }) => {
  const [settings] = await withDatabase(
    (sql) => sql`SELECT urgent_doctor_minutes AS doctor, urgent_on_call_minutes AS on_call,
        demo_urgent_doctor_minutes AS demo FROM rpm_clinic_settings`,
  );
  await signInStaff(page, "clinic-admin");
  await page.goto(CLINIC_ADMIN_PATH.ON_CALL);
  await expect(page.getByText(`${settings.doctor} min`, { exact: true })).toBeVisible();
  await expect(page.getByText(`${settings.on_call} min`, { exact: true })).toBeVisible();
  await expect(page.getByText(`(demo teams: ${settings.demo} min)`)).toBeVisible();
  await expect(page.getByText("Monday to Friday, 9:00 to 18:00.")).toBeVisible();
});

test("the clinic's settings and choices are read only, and closed to visitors", async () => {
  const nurse = dataClient(savedStaff("nurse").cookies);
  expect((await nurse.from("rpm_lookup_options").select("value").eq("list", "alert_outcome")).data).toHaveLength(6);
  const written = await nurse.from("rpm_clinic_settings").update({ urgent_doctor_minutes: 1 }).eq("id", true).select();
  expect(written.error).not.toBeNull();
  for (const table of ["rpm_clinic_settings", "rpm_lookup_options"]) {
    expect((await anonClient().from(table).select("*")).error).not.toBeNull();
  }
});
