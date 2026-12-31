import { expect, request, test } from "@playwright/test";
import { PLATFORM_ADMIN_API, PLATFORM_ADMIN_PATH } from "../src/utils/constant";
import { anonClient, dataClient, savedStaff, signInStaff, withDatabase } from "./auth";
import { addPatient } from "./scenario";

/** Made here and removed at the end. */
const SECRET_BODY = "Urgent alert text that no admin may see";
let patient = "";
let code = "";
let messageId = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await withDatabase(async (sql) => {
    patient = await addPatient(sql);
    [{ code }] = await sql`SELECT code FROM rpm_patients WHERE id = ${patient}`;
    [{ id: messageId }] = await sql`INSERT INTO rpm_outbox
        (patient_id, patient_code, channel, kind, body, status, attempts)
      VALUES (${patient}, ${code}, 'email', 'urgent_nurse', ${SECRET_BODY}, 'failed', 3) RETURNING id`;
  });
});

test.afterAll(async () => {
  await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ${patient}`);
});

test("only a platform admin reaches the system endpoints and functions", async ({ baseURL, request: anonymous }) => {
  const calls = [
    ["get", PLATFORM_ADMIN_API.STATUS],
    ["get", PLATFORM_ADMIN_API.TESTS],
    ["post", PLATFORM_ADMIN_API.retry(messageId)],
  ] as const;
  for (const [method, url] of calls) {
    expect((await anonymous[method](url)).status()).toBe(401);
  }
  for (const name of ["nurse", "doctor", "clinic-admin"]) {
    const { cookies } = savedStaff(name);
    const api = await request.newContext({ baseURL, storageState: { cookies, origins: [] } });
    for (const [method, url] of calls) {
      expect((await api[method](url)).status()).toBe(403);
    }
    await api.dispose();
    const client = dataClient(cookies);
    for (const fn of ["rpm_platform_status", "rpm_failed_messages"]) {
      expect((await client.rpc(fn)).error?.code).toBe("42501");
    }
    expect((await client.rpc("rpm_retry_message", { p_id: messageId })).error?.code).toBe("42501");
    expect((await client.from("rpm_engine_alarms").select("id")).data).toEqual([]);
  }
  expect((await anonClient().rpc("rpm_platform_status")).error).not.toBeNull();

  // The platform admin reads no clinical row behind the screen.
  const admin = dataClient(savedStaff("platform-admin").cookies);
  for (const table of ["rpm_outbox", "rpm_patients", "rpm_alerts", "rpm_watch_links", "rpm_inbound_events"]) {
    expect((await admin.from(table).select("*").limit(1)).data ?? []).toEqual([]);
  }
  expect((await admin.from("rpm_engine_alarms").insert({ status: "sent" })).error).not.toBeNull();
});

test("the status screen lists a failed message by code only, and retries it", async ({ page }) => {
  await signInStaff(page, "platform-admin");
  const reply = await (await page.request.get(PLATFORM_ADMIN_API.STATUS)).text();
  expect(reply).toContain(code);
  for (const hidden of [SECRET_BODY, "urgent_nurse", "Test Alert Patient", patient]) {
    expect(reply).not.toContain(hidden);
  }

  await page.goto(PLATFORM_ADMIN_PATH.HOME);
  const services = [
    "Garmin data (ROOK)",
    "Alert engine",
    "Email",
    "Message queue",
    "Database and sign-in",
  ];
  for (const name of services) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }
  await expect(page.getByRole("region", { name: "Alert engine" })).toContainText("Working");
  await expect(page.getByRole("region", { name: "Garmin data (ROOK)" })).toContainText("Test mode");
  await expect(page.getByRole("region", { name: "Email" })).toContainText("nothing is sent");
  await expect(page.getByRole("region", { name: "Email" })).toContainText("failed");
  await expect(page.getByRole("main")).not.toContainText(/WhatsApp|SMS/);
  await expect(page.getByText("Sample data")).toHaveCount(0);

  const row = page.getByRole("row").filter({ hasText: code });
  await expect(row).toContainText("Email");
  await row.getByRole("button", { name: `Retry Email message for ${code}` }).click();
  await expect(page.getByText("Recorded again in test mode. Nothing was sent.")).toBeVisible();
  await expect(row).toHaveCount(0);

  await withDatabase(async (sql) => {
    const [message] = await sql`SELECT status, attempts FROM rpm_outbox WHERE id = ${messageId}`;
    expect(message).toMatchObject({ status: "test_mode", attempts: 4 });
    const audit = await sql`SELECT staff_role::text FROM rpm_audit_log WHERE patient_code = ${code}`;
    expect(audit.map((entry) => entry.staff_role)).toEqual(["platform_admin"]);
  });
  expect((await page.request.post(PLATFORM_ADMIN_API.retry(messageId))).status()).toBe(409);
  expect((await page.request.post(PLATFORM_ADMIN_API.retry("nothing"))).status()).toBe(404);
});

test("a 2 minute gap in the heartbeat is recorded once, as test mode", async () => {
  const ROLLBACK = new Error("rollback");
  await withDatabase(async (sql) => {
    const [job] = await sql`SELECT schedule, active FROM cron.job WHERE jobname = 'rpm-heartbeat-watch'`;
    expect(job).toMatchObject({ schedule: "* * * * *", active: true });
    // Nothing is kept: a real alarm on the screen would be a false one.
    await sql
      .begin(async (transaction) => {
        const count = async () =>
          (await transaction`SELECT count(*)::int AS count FROM rpm_engine_alarms`)[0].count as number;
        const before = await count();
        await transaction`INSERT INTO rpm_heartbeats DEFAULT VALUES`;
        await transaction`SELECT private.check_heartbeat()`;
        expect(await count()).toBe(before);
        await transaction`SELECT private.check_heartbeat(now() + interval '3 minutes')`;
        await transaction`SELECT private.check_heartbeat(now() + interval '4 minutes')`;
        expect(await count()).toBe(before + 1);
        const [alarm] = await transaction`SELECT status FROM rpm_engine_alarms ORDER BY raised_at DESC LIMIT 1`;
        expect(alarm.status).toBe("test_mode");
        throw ROLLBACK;
      })
      .catch((error) => {
        if (error !== ROLLBACK) {
          throw error;
        }
      });
  });
});

test("the scenario screen shows the newest stored run", async ({ page }) => {
  const [run] = await withDatabase(
    (sql) => sql`SELECT passed, failed, threshold_version FROM rpm_scenario_runs ORDER BY finished_at DESC LIMIT 1`,
  );
  await signInStaff(page, "platform-admin");
  await page.goto(PLATFORM_ADMIN_PATH.TESTS);
  await expect(page.getByRole("heading", { name: "Scenario tests" })).toBeVisible();
  await expect(page.getByText("Sample data")).toHaveCount(0);
  if (!run) {
    await expect(page.getByText("No run has been stored yet.")).toBeVisible();
    return;
  }
  await expect(page.getByText(`${run.passed} of ${run.passed + run.failed} passed`)).toBeVisible();
  await expect(page.getByText(`thresholds version ${run.threshold_version}`)).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(run.passed + run.failed + 1);
});
