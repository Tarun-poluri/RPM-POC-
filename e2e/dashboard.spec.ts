import { expect, test } from "@playwright/test";
import { DOCTOR_PATH, NURSE_PATH, STAFF_API, alertPath, patientPath } from "../src/utils/constant";
import { savedStaff, signInStaff, withDatabase } from "./auth";
import { addPatient, dayBefore, scenario, type Sql } from "./scenario";

/** Nurse and doctor Today. Invented patients only; nothing is ever sent. */
const added: string[] = [];

test.afterAll(async () => {
  await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ANY(${added})`);
});

const newPatient = () =>
  withDatabase(async (sql) => {
    const id = await addPatient(sql);
    added.push(id);
    const [row] = await sql`SELECT code FROM rpm_patients WHERE id = ${id}`;
    return { id, code: row.code as string };
  });

const redFlag = (id: string) =>
  withDatabase(async (sql) => {
    await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
      VALUES (${id}, 'much_worse', false, false, false)`;
    const [alert] = await sql`SELECT id FROM rpm_alerts WHERE patient_id = ${id}`;
    return alert.id as string;
  });

test("a new Urgent alert appears with a banner without reloading", async ({ page }) => {
  test.setTimeout(90_000);
  const patient = await newPatient();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await signInStaff(page, "nurse");
  await page.goto(NURSE_PATH.HOME);
  const urgent = page.getByRole("region", { name: "Urgent alerts" });
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
  await expect(urgent.getByText(patient.code)).toHaveCount(0);
  await expect(page.getByText("Sample data")).toHaveCount(0);
  await expect(page.getByText("RPM flags readings for clinician review", { exact: false })).toBeVisible();

  const alertId = await redFlag(patient.id);
  const banner = page.getByRole("alert").filter({ hasText: "New Urgent alert" });
  await expect(banner).toContainText(patient.code, { timeout: 30_000 });
  await expect(urgent.getByText(patient.code)).toBeVisible();
  await expect(banner.getByRole("link", { name: "Open" })).toHaveAttribute(
    "href",
    alertPath(NURSE_PATH.PATIENTS, alertId),
  );
  await banner.getByRole("button", { name: "Dismiss" }).click();
  await expect(banner).toHaveCount(0);
  await expect(urgent.getByText(patient.code)).toBeVisible();
  expect(errors).toEqual([]);
});

test("Today is sorted by level, lists tasks, and keeps to the care team", async ({ page, context }) => {
  const [urgent, review] = [await newPatient(), await newPatient()];
  await withDatabase(async (sql) => {
    await sql`INSERT INTO rpm_alerts (patient_id, rule, level, threshold_version, threshold_source, details,
        window_start, window_end, opened_at)
      SELECT ${review.id}, 'watch_resting_hr', 'review', max(version), 'clinic',
        ${sql.json({ limit: 100, direction: "above", days: 2, readings: [{ day: dayBefore(1), value: 110 }] })},
        now(), now(), now() - interval '1 day' FROM rpm_threshold_versions`;
    // A data gap belongs to a linked watch: without one the engine closes the task.
    await sql`INSERT INTO rpm_watch_links (patient_id, linked, linked_at, last_synced_at)
      VALUES (${review.id}, true, now() - interval '3 days', now() - interval '2 days')`;
    await sql`INSERT INTO rpm_tasks (patient_id, kind, since) VALUES (${review.id}, 'data_gap', ${dayBefore(2)})`;
  });
  await redFlag(urgent.id);

  await context.addCookies(savedStaff("doctor").cookies);
  const data = (await (await context.request.get(STAFF_API.TODAY)).json()).data;
  const levels = data.alerts.map((alert: { level: string }) => alert.level);
  expect(levels).toEqual([...levels].sort().reverse());
  const tasks = data.tasks.filter((task: { patientId: string }) => task.patientId === review.id);
  expect(tasks).toHaveLength(1);

  await page.goto(DOCTOR_PATH.HOME);
  await expect(page.getByRole("region", { name: "Urgent alerts" }).getByText(urgent.code)).toBeVisible();
  await expect(page.getByRole("region", { name: "Review alerts" }).getByText(review.code)).toBeVisible();
  await expect(page.getByRole("region", { name: "Tasks" }).getByText(review.code)).toBeVisible();
  await expect(page.getByRole("region", { name: "Response figures" })).toBeVisible();
  await page.goto(patientPath(DOCTOR_PATH.PATIENTS, review.id));
  await expect(page.getByText("Clinic default limits", { exact: true })).toBeVisible();

  await context.clearCookies();
  await context.addCookies(savedStaff("nurse-b").cookies);
  const other = await (await context.request.get(STAFF_API.TODAY)).text();
  expect(other).not.toContain(urgent.code);
  expect(other).not.toContain(review.code);
  for (const name of ["clinic-admin", "platform-admin"]) {
    await context.clearCookies();
    await context.addCookies(savedStaff(name).cookies);
    expect((await context.request.get(STAFF_API.TODAY)).status()).toBe(403);
  }
  await context.clearCookies();
  expect((await context.request.get(STAFF_API.TODAY)).status()).toBe(401);
});

/** The figures of the test nurse's team, as row-level security shows them to that nurse. */
async function figures(sql: Sql) {
  const [{ auth_user_id: userId }] = await sql`SELECT auth_user_id FROM rpm_staff
    WHERE email = 'e2e-nurse@clinic.example'`;
  const claims = JSON.stringify({
    sub: userId,
    role: "authenticated",
    session_id: (await sql`SELECT session_id FROM rpm_staff_sessions s JOIN rpm_staff m ON m.id = s.staff_id
      WHERE m.auth_user_id = ${userId} ORDER BY last_seen_at DESC LIMIT 1`)[0].session_id,
    app_metadata: { role: "nurse" },
  });
  await sql`SELECT set_config('request.jwt.claims', ${claims}, true)`;
  await sql`SET LOCAL ROLE authenticated`;
  const [{ m }] = await sql`SELECT public.rpm_team_metrics() AS m`;
  await sql`RESET ROLE`;
  return m;
}

test("BR-54, BR-55: response figures leave out simulated patients", async () => {
  await scenario(async (sql, id) => {
    const before = await figures(sql);
    await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
      VALUES (${id}, 'much_worse', false, false, false)`;
    await sql`UPDATE rpm_alerts SET status = 'resolved', outcome = 'false_alarm', resolved_at = now(),
      acknowledged_at = opened_at + interval '5 minutes' WHERE patient_id = ${id}`;
    const real = await figures(sql);
    const rule = (value: typeof real) =>
      value.rules.find((row: { rule: string }) => row.rule === "red_flag") ?? { resolved: 0, falseAlarms: 0 };
    expect(real.acknowledged).toBe(before.acknowledged + 1);
    expect(real.urgentInTime).toBe(before.urgentInTime + 1);
    expect(real.urgentDue).toBe(before.urgentDue + 1);
    expect(rule(real).resolved).toBe(rule(before).resolved + 1);
    expect(rule(real).falseAlarms).toBe(rule(before).falseAlarms + 1);

    await sql`UPDATE rpm_patients SET is_simulated = true WHERE id = ${id}`;
    expect(await figures(sql)).toEqual(before);
  });
});

test("a task closes itself once watch data or a check-in arrives", async () => {
  await scenario(async (sql, id) => {
    const open = async () =>
      (await sql`SELECT kind FROM rpm_tasks WHERE patient_id = ${id} AND closed_at IS NULL ORDER BY kind`).map(
        (row) => row.kind,
      );
    await sql`INSERT INTO rpm_watch_links (patient_id, linked, linked_at, last_synced_at)
      VALUES (${id}, true, now() - interval '3 days', now() - interval '3 days')`;
    await sql`SELECT private.add_tasks(${id})`;
    expect(await open()).toEqual(["data_gap", "missed_checkins"]);
    await sql`UPDATE rpm_watch_links SET last_synced_at = now() WHERE patient_id = ${id}`;
    await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
      VALUES (${id}, 'same', false, false, false)`;
    await sql`SELECT private.add_tasks(${id})`;
    expect(await open()).toEqual([]);
  });
});
