import { expect, test } from "@playwright/test";
import { DOCTOR_PATH, NURSE_PATH, STAFF_PATIENT_API, patientLimitsPath, patientPath } from "../src/utils/constant";
import { dataClient, savedStaff, signInStaff, withDatabase } from "./auth";
import { addPatient, alerts, scenario, watch, type Sql } from "./scenario";

/** A doctor's limits for one patient and the starting baseline (FEAT-09, BR-29, BR-65, BR-66). */

const override = (sql: Sql, id: string, rule: string, limit: number, days: number | null) =>
  sql`INSERT INTO rpm_patient_thresholds (patient_id, rule, limit_value, days, reason, set_by)
    SELECT ${id}, ${rule}, ${limit}, ${days}, 'test', id FROM rpm_staff LIMIT 1`;

test("BR-65: the engine uses the patient's watch limit and days, and the clinic's otherwise", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "resting_hr", 105, [0, 1]);
    await override(sql, id, "watch_resting_hr", 110, 2);
    await sql`SELECT private.evaluate_watch(${id})`;
    expect(await alerts(sql, id)).toEqual([]);
    await sql`UPDATE rpm_patient_thresholds SET limit_value = 100, days = 3 WHERE patient_id = ${id}`;
    await sql`SELECT private.evaluate_watch(${id})`;
    expect(await alerts(sql, id)).toEqual([]);
    await sql`DELETE FROM rpm_patient_thresholds WHERE patient_id = ${id}`;
    await sql`SELECT private.evaluate_watch(${id})`;
    expect(await alerts(sql, id)).toEqual(["watch_resting_hr review open"]);
  });
});

test("BR-65: a check-in is judged by the patient's own critical SpO2", async () => {
  await scenario(async (sql, id) => {
    await override(sql, id, "critical_spo2", 93, null);
    const [checkin] = await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever, spo2)
      VALUES (${id}, 'same', false, false, false, 91) RETURNING urgent_reasons`;
    expect(checkin.urgent_reasons).toEqual(["critical_spo2"]);
    const [alert] = await sql`SELECT threshold_source, details FROM rpm_alerts WHERE patient_id = ${id}`;
    expect(alert.threshold_source).toBe("patient");
    expect(alert.details.limit).toBe(93);
  });
});

test("BR-65: a limit against the usual is in the measurement's own units", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "resting_hr", 70, Array.from({ length: 19 }, (_, i) => i + 2));
    await watch(sql, id, "resting_hr", 90, [0, 1]);
    await override(sql, id, "baseline_resting_hr", 25, 2);
    await sql`SELECT private.evaluate_baseline(${id})`;
    expect(await alerts(sql, id)).toEqual([]);
    await sql`SELECT private.refresh_baselines(${id})`;
    const [band] = await sql`SELECT low::float, high::float FROM rpm_baselines WHERE patient_id = ${id}`;
    expect(band).toEqual({ low: 45, high: 95 });
    await sql`UPDATE rpm_patient_thresholds SET limit_value = 15 WHERE patient_id = ${id}`;
    await sql`SELECT private.evaluate_baseline(${id})`;
    expect(await alerts(sql, id)).toEqual(["baseline_resting_hr review open"]);
  });
});

test("BR-29: a starting baseline stands in until the patient's own, then stops counting", async () => {
  await scenario(async (sql, id) => {
    const median = async () => {
      await sql`SELECT private.refresh_baselines(${id})`;
      const [row] = await sql`SELECT median::float, cardinality(source_days) AS days FROM rpm_baselines
        WHERE patient_id = ${id} AND measure = 'resting_hr'`;
      return row;
    };
    await sql`INSERT INTO rpm_starting_baselines (patient_id, measure, value, reason, set_by)
      SELECT ${id}, 'resting_hr', 65, 'test', id FROM rpm_staff LIMIT 1`;
    expect(await median()).toEqual({ median: 65, days: 0 });
    await watch(sql, id, "resting_hr", 80, [0, 1]);
    await sql`SELECT private.evaluate_baseline(${id})`;
    expect(await alerts(sql, id)).toEqual(["baseline_resting_hr review open"]);
    await sql`DELETE FROM rpm_alerts WHERE patient_id = ${id}`;
    await watch(sql, id, "resting_hr", 72, Array.from({ length: 19 }, (_, i) => i + 2));
    expect(await median()).toEqual({ median: 72, days: 14 });
  });
});

test("a doctor changes limits and enters a starting baseline; a nurse cannot", async ({ page }) => {
  const { id, code } = await withDatabase(async (sql) => {
    const added = await addPatient(sql);
    const [row] = await sql`SELECT code FROM rpm_patients WHERE id = ${added}`;
    return { id: added, code: row.code as string };
  });
  const url = STAFF_PATIENT_API.limits(id);
  const start = STAFF_PATIENT_API.startingBaseline(id);
  const good = { changes: [{ rule: "watch_spo2", useDefault: false, limit: 88, days: 3 }], reason: "test" };
  const entry = { measure: "resting_hr", value: 66, reason: "test" };
  try {
    await signInStaff(page, "doctor");
    await page.goto(patientPath(DOCTOR_PATH.PATIENTS, id));
    await page.getByRole("link", { name: "Change limits" }).click();
    await expect(page).toHaveURL(patientLimitsPath(id));
    await expect(page.getByText("placeholders, not signed off by a clinician")).toBeVisible();

    const save = page.getByRole("button", { name: "Save limits" });
    await page.getByLabel("Resting heart rate setting", { exact: true }).selectOption("Custom");
    // Number fields take digits only.
    await page.getByLabel("Resting heart rate limit", { exact: true }).fill("5a0b0");
    await save.click();
    await expect(page.getByText("Resting heart rate limit must be a whole number from 50 to 180")).toBeVisible();
    await expect(page.getByText("Reason is required")).toBeVisible();
    await page.getByLabel("Resting heart rate limit", { exact: true }).fill("115");
    await page.getByLabel("Resting heart rate days", { exact: true }).fill("3");
    await page.getByLabel("Reason (required)").fill("Higher resting rate expected (invented)");
    await save.click();
    await expect(page.getByText("Limits saved.")).toBeVisible();
    await expect(page.getByLabel("Reason (required)")).toHaveValue("");
    await expect(page.getByText("Reason is required")).toBeHidden();
    await expect(page.getByText("Resting heart rate: 115 beats a minute for 3 days")).toBeVisible();

    await page.getByLabel("Measurement").selectOption("Resting heart rate");
    await page.getByLabel("Starting value (beats a minute)").fill("66");
    await page.getByLabel("How it was measured").fill("At rest in clinic (invented)");
    await page.getByRole("button", { name: "Save starting baseline" }).click();
    await expect(page.getByText("Starting baseline saved.")).toBeVisible();
    await expect(page.getByText("Starting value 66")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Resting heart rate limit", { exact: true })).toHaveValue("115");

    const audit = await withDatabase(
      (sql) => sql`SELECT action FROM rpm_audit_log WHERE patient_code = ${code} ORDER BY created_at`,
    );
    const actions = audit.map((row) => row.action);
    expect(actions).toContain("Changed alert limit watch_resting_hr (reason recorded)");
    expect(actions).toContain("Entered a starting baseline for resting_hr");
    expect(actions.join()).not.toContain("invented");

    for (const data of [
      {},
      { ...good, reason: " " },
      { ...good, changes: [{ rule: "watch_spo2", useDefault: false, limit: 88, days: 1 }] },
      { ...good, changes: [{ rule: "red_flag", useDefault: false, limit: 88, days: 2 }] },
      // Already the clinic default.
      { ...good, changes: [{ rule: "watch_spo2", useDefault: true }] },
    ]) {
      expect((await page.request.put(url, { data })).status()).toBe(400);
    }
    expect((await page.request.post(start, { data: { ...entry, value: 5 } })).status()).toBe(400);
    const back = { changes: [{ rule: "watch_resting_hr", useDefault: true }], reason: "test" };
    const res = await page.request.put(url, { data: back });
    expect(res.status()).toBe(200);
    expect((await res.json()).data.limits.every((row: { own: unknown }) => row.own === null)).toBe(true);

    await withDatabase((sql) => watch(sql, id, "resting_hr", 70, Array.from({ length: 20 }, (_, i) => i + 1)));
    expect((await page.request.post(start, { data: entry })).status()).toBe(409);

    await page.context().clearCookies();
    await signInStaff(page, "nurse");
    expect((await page.request.put(url, { data: good })).status()).toBe(403);
    expect((await page.request.put(url, { data: {} })).status()).toBe(403);
    expect((await page.request.post(start, { data: entry })).status()).toBe(403);
    await page.goto(patientPath(NURSE_PATH.PATIENTS, id));
    await expect(page.getByRole("link", { name: "Change limits" })).toHaveCount(0);
    await page.goto(patientLimitsPath(id));
    await expect(page).toHaveURL(NURSE_PATH.HOME);

    const nurse = dataClient(savedStaff("nurse").cookies);
    const args = { p_patient_id: id, p_changes: good.changes, p_reason: "test" };
    expect((await nurse.rpc("rpm_set_patient_limits", args)).error?.code).toBe("42501");
    const doctor = dataClient(savedStaff("doctor").cookies);
    const row = { patient_id: id, rule: "watch_spo2", limit_value: 70, days: 2, reason: "x" };
    expect((await doctor.from("rpm_patient_thresholds").insert(row)).error).not.toBeNull();
    expect((await doctor.from("rpm_threshold_changes").delete().eq("patient_id", id)).error).not.toBeNull();
    const other = dataClient(savedStaff("nurse-b").cookies);
    expect((await other.from("rpm_threshold_changes").select("rule").eq("patient_id", id)).data).toEqual([]);

    await page.context().clearCookies();
    await signInStaff(page, "nurse-b");
    expect((await page.request.get(url)).status()).toBe(404);
    await page.context().clearCookies();
    await signInStaff(page, "clinic-admin");
    expect((await page.request.put(url, { data: good })).status()).toBe(403);
  } finally {
    await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ${id}`);
  }
});
