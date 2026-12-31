import { expect, test, type APIResponse, type BrowserContext } from "@playwright/test";
import { DOCTOR_PATH, NURSE_PATH, STAFF_ALERT_API, alertPath, patientPath } from "../src/utils/constant";
import { dataClient, savedStaff, signInStaff, staffEmail, withDatabase } from "./auth";
import { addPatient, scenario, type Sql } from "./scenario";

/** Acknowledge, hand over and resolve. Invented patients only; nothing is ever sent. */
const added: string[] = [];

test.afterAll(async () => {
  await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ANY(${added})`);
});

const checkin = (sql: Sql, id: string) =>
  sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
    VALUES (${id}, 'much_worse', false, false, false)`;

const staffId = async (sql: Sql, name: string) =>
  (await sql`SELECT id FROM rpm_staff WHERE email = ${staffEmail(name)}`)[0].id as string;

/** A committed patient in the test nurse's team with one open Urgent alert. */
const urgentAlert = () =>
  withDatabase(async (sql) => {
    const patient = await addPatient(sql);
    added.push(patient);
    await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
      VALUES (${patient}, 'much_worse', false, false, false)`;
    const [row] = await sql`SELECT a.id, p.code FROM rpm_alerts a JOIN rpm_patients p ON p.id = a.patient_id
      WHERE a.patient_id = ${patient}`;
    return { patient, id: row.id as string, code: row.code as string };
  });

/** A request context signed in as a test staff member. */
async function as(context: BrowserContext, name: string) {
  await context.clearCookies();
  await context.addCookies(savedStaff(name).cookies);
  return context.request;
}

const reply = async (res: APIResponse) => [res.status(), (await res.json()).message];

test("BR-48: of two acknowledgements at once, the first wins and the other sees the owner", async ({ browser, baseURL }) => {
  const alert = await urgentAlert();
  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })]);
  const [nurse, doctor] = [await as(contexts[0], "nurse"), await as(contexts[1], "doctor")];
  const replies = await Promise.all([
    nurse.post(STAFF_ALERT_API.acknowledge(alert.id)),
    doctor.post(STAFF_ALERT_API.acknowledge(alert.id)),
  ]);
  expect(replies.map((res) => res.status()).sort()).toEqual([200, 409]);
  const winner = replies.findIndex((res) => res.status() === 200);
  const owner = (await replies[winner].json()).data.owner as string;
  expect((await replies[1 - winner].json()).message).toBe(`${owner} already owns this alert.`);
  const events = await withDatabase(
    (sql) => sql`SELECT 1 FROM rpm_alert_events WHERE alert_id = ${alert.id} AND kind = 'acknowledged'`,
  );
  expect(events).toHaveLength(1);
  await Promise.all(contexts.map((context) => context.close()));
});

test("FEAT-05: only the owner hands over and resolves, with one outcome, inside the care team", async ({ context }) => {
  test.setTimeout(90_000);
  const alert = await urgentAlert();
  const [doctorId, otherNurse] = await withDatabase(async (sql) => [
    await staffId(sql as never, "doctor"),
    await staffId(sql as never, "nurse-b"),
  ]);

  let request = await as(context, "nurse-b");
  expect((await request.get(STAFF_ALERT_API.detail(alert.id))).status()).toBe(404);
  expect(await reply(await request.post(STAFF_ALERT_API.acknowledge(alert.id)))).toEqual([404, "Alert not found."]);
  request = await as(context, "clinic-admin");
  expect((await request.get(STAFF_ALERT_API.detail(alert.id))).status()).toBe(403);
  expect((await request.post(STAFF_ALERT_API.acknowledge(alert.id))).status()).toBe(403);

  request = await as(context, "nurse");
  expect(await reply(await request.post(STAFF_ALERT_API.resolve(alert.id), { data: { outcome: "false_alarm" } }))).toEqual([
    409,
    "Acknowledge this alert first.",
  ]);
  expect((await request.post(STAFF_ALERT_API.acknowledge(alert.id))).status()).toBe(200);

  request = await as(context, "doctor");
  expect((await request.post(STAFF_ALERT_API.resolve(alert.id), { data: { outcome: "false_alarm" } })).status()).toBe(403);
  expect((await request.post(STAFF_ALERT_API.handover(alert.id), { data: { staffId: doctorId } })).status()).toBe(403);
  // The database refuses as well, and staff cannot write the table.
  const direct = dataClient(savedStaff("doctor").cookies);
  const refused = await direct.rpc("rpm_resolve_alert", { p_alert_id: alert.id, p_outcome: "false_alarm", p_note: "" });
  expect(refused.error?.code).toBe("RP422");
  expect((await direct.from("rpm_alerts").update({ status: "resolved" }).eq("id", alert.id)).error).not.toBeNull();

  request = await as(context, "nurse");
  expect((await request.post(STAFF_ALERT_API.handover(alert.id), { data: { staffId: otherNurse } })).status()).toBe(400);
  const handed = await request.post(STAFF_ALERT_API.handover(alert.id), { data: { staffId: doctorId } });
  expect(handed.status()).toBe(200);
  expect((await handed.json()).data.isMine).toBe(false);
  expect((await request.post(STAFF_ALERT_API.resolve(alert.id), { data: { outcome: "false_alarm" } })).status()).toBe(403);

  request = await as(context, "doctor");
  for (const data of [{}, { outcome: "cured" }, { outcome: "false_alarm", note: "x".repeat(501) }]) {
    expect((await request.post(STAFF_ALERT_API.resolve(alert.id), { data })).status()).toBe(400);
  }
  const done = await request.post(STAFF_ALERT_API.resolve(alert.id), {
    data: { outcome: "false_alarm", note: " Loose strap. " },
  });
  expect(done.status()).toBe(200);
  const detail = (await done.json()).data;
  expect(detail.status).toBe("resolved");
  expect(detail.resolution).toMatchObject({ outcome: "False alarm or device problem", note: "Loose strap." });
  expect(detail.history.at(-1).text).toContain("Resolved by Test Doctor");
  expect((await request.post(STAFF_ALERT_API.acknowledge(alert.id))).status()).toBe(409);

  await withDatabase(async (sql) => {
    const [row] = await sql`SELECT outcome, status::text, acknowledged_at IS NOT NULL AS timed FROM rpm_alerts
      WHERE id = ${alert.id}`;
    expect(row).toEqual({ outcome: "false_alarm", status: "resolved", timed: true });
    const audit = await sql`SELECT action FROM rpm_audit_log WHERE patient_code = ${alert.code}`;
    const actions = audit.map((entry) => entry.action as string);
    for (const action of ["Acknowledged alert", `Handed over alert to staff ${doctorId}`, "Resolved alert", "Opened alert"]) {
      expect(actions).toContain(action);
    }
    expect(actions.join(" ")).not.toContain("strap");
  });
});

test("an alert whose owner is deactivated can be taken over", async ({ context }) => {
  const alert = await urgentAlert();
  const email = `gone-${Date.now()}@clinic.example`;
  const nurseId = await withDatabase(async (sql) => {
    const [gone] = await sql`INSERT INTO rpm_staff (role, care_team_id, full_name, email, status)
      SELECT 'nurse', care_team_id, 'Test Gone', ${email}, 'deactivated' FROM rpm_patients
      WHERE id = ${alert.patient} RETURNING id`;
    await sql`UPDATE rpm_alerts SET status = 'acknowledged', owner_id = ${gone.id}, acknowledged_at = now()
      WHERE id = ${alert.id}`;
    return staffId(sql as never, "nurse");
  });
  try {
    const request = await as(context, "nurse");
    const res = await request.post(STAFF_ALERT_API.handover(alert.id), { data: { staffId: nurseId } });
    expect(res.status()).toBe(200);
    expect((await res.json()).data.isMine).toBe(true);
  } finally {
    await withDatabase(async (sql) => {
      await sql`DELETE FROM rpm_patients WHERE id = ${alert.patient}`;
      await sql`DELETE FROM rpm_staff WHERE email = ${email}`;
    });
  }
});

/** An alert the test nurse owns, inside a transaction that is rolled back. */
async function owned(sql: Sql, id: string) {
  await checkin(sql, id);
  const owner = await staffId(sql, "nurse");
  const [alert] = await sql`UPDATE rpm_alerts SET status = 'acknowledged', owner_id = ${owner},
    acknowledged_at = now() WHERE patient_id = ${id} RETURNING id`;
  return { id: alert.id as string, owner };
}

const messages = async (sql: Sql, id: string, kind: string) => {
  const rows = await sql`SELECT recipient_staff_id, channel, status FROM rpm_outbox
    WHERE patient_id = ${id} AND kind = ${kind} ORDER BY channel`;
  return rows.map((row) => `${row.recipient_staff_id} ${row.channel} ${row.status}`);
};
const allChannels = (owner: string) => ["email", "sms", "whatsapp"].map((channel) => `${owner} ${channel} test_mode`);

test("a repeat red-flag check-in tells the owner, and leaves the alert acknowledged", async () => {
  await scenario(async (sql, id) => {
    const alert = await owned(sql, id);
    // A later moment than the first check-in: inside one transaction `now()` does not move.
    await sql`UPDATE rpm_alerts SET window_end = window_end - interval '1 hour' WHERE id = ${alert.id}`;
    await checkin(sql, id);
    const rows = await sql`SELECT id, status::text, owner_id FROM rpm_alerts WHERE patient_id = ${id}`;
    expect(rows).toEqual([{ id: alert.id, status: "acknowledged", owner_id: alert.owner }]);
    expect(await messages(sql, id, "urgent_repeat")).toEqual(allChannels(alert.owner));
    const told = await sql`SELECT 1 FROM rpm_alert_events WHERE alert_id = ${alert.id} AND kind = 'owner_told'`;
    expect(told).toHaveLength(1);
    const steps = await sql`SELECT details ->> 'step' AS step FROM rpm_alert_events
      WHERE alert_id = ${alert.id} AND kind = 'notified'`;
    expect(steps.map((row) => row.step)).toEqual(["urgent_nurse"]);
  });
});

test("BR-53: one reminder to the owner only, 60 minutes after acknowledging", async () => {
  await scenario(async (sql, id) => {
    const alert = await owned(sql, id);
    const remind = (minutes: number) =>
      sql`SELECT private.remind_owner(id, acknowledged_at + make_interval(mins => ${minutes}))
        FROM rpm_alerts WHERE id = ${alert.id}`;
    await remind(59);
    expect(await messages(sql, id, "urgent_reminder")).toEqual([]);
    await remind(60);
    await remind(120);
    expect(await messages(sql, id, "urgent_reminder")).toEqual(allChannels(alert.owner));
    const notices = await sql`SELECT staff_id FROM rpm_notifications
      WHERE alert_id = ${alert.id} AND step = 'urgent_reminder'`;
    expect(notices.map((row) => row.staff_id)).toEqual([alert.owner]);
  });
});

test("the engine tick sends the reminder; a Review or resolved alert gets none", async () => {
  await scenario(async (sql, id) => {
    const alert = await owned(sql, id);
    await sql`UPDATE rpm_alerts SET acknowledged_at = now() - interval '61 minutes', level = 'review'
      WHERE id = ${alert.id}`;
    await sql`SELECT private.remind_owner(${alert.id})`;
    await sql`UPDATE rpm_alerts SET level = 'urgent', status = 'resolved' WHERE id = ${alert.id}`;
    await sql`SELECT private.remind_owner(${alert.id})`;
    expect(await messages(sql, id, "urgent_reminder")).toEqual([]);
    await sql`UPDATE rpm_alerts SET status = 'acknowledged' WHERE id = ${alert.id}`;
    // The real tick holds this lock; wait for it rather than skip.
    await sql`SELECT pg_advisory_xact_lock(hashtext('rpm_engine_tick'))`;
    await sql`SELECT public.rpm_engine_tick()`;
    expect(await messages(sql, id, "urgent_reminder")).toEqual(allChannels(alert.owner));
  });
});

test("the nurse acknowledges and resolves on the alert page; the doctor sees the owner", async ({ page }) => {
  test.setTimeout(90_000);
  const alert = await urgentAlert();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await signInStaff(page, "nurse");
  await page.goto(patientPath(NURSE_PATH.PATIENTS, alert.patient));
  await page.getByRole("link", { name: "Open alert" }).click();
  await expect(page).toHaveURL(alertPath(NURSE_PATH.PATIENTS, alert.id));
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Test Alert Patient" })).toBeVisible();
  await expect(page.getByText("Red-flag answer in a check-in")).toBeVisible();
  await expect(page.getByText("Breathing: Much worse", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Resolve alert" })).toHaveCount(0);

  await page.getByRole("button", { name: "Acknowledge" }).click();
  await expect(page.getByText("Owner: you")).toBeVisible();
  await page.getByRole("button", { name: "Hand over" }).click();
  await expect(page.getByText("Staff member is required")).toBeVisible();
  await page.getByRole("button", { name: "Resolve alert" }).click();
  await expect(page.getByText("Outcome is required")).toBeVisible();

  await page.context().clearCookies();
  await signInStaff(page, "doctor");
  await page.goto(alertPath(DOCTOR_PATH.PATIENTS, alert.id));
  await expect(page.getByText("owns this alert.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Resolve alert" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hand over" })).toHaveCount(0);

  await page.context().clearCookies();
  await signInStaff(page, "nurse");
  await page.goto(alertPath(NURSE_PATH.PATIENTS, alert.id));
  await page.getByLabel("Called patient, no action needed").check();
  await page.getByLabel("Note (optional)").fill("Settled after resting.");
  // There is no reopening, so it asks first. Cancelling leaves the alert open.
  await page.getByRole("button", { name: "Resolve alert" }).click();
  const popup = page.getByRole("dialog", { name: "Resolve this alert?" });
  await popup.getByRole("button", { name: "Cancel" }).click();
  await expect(popup).toBeHidden();
  await expect(page.getByText("Note: Settled after resting.")).toHaveCount(0);
  await page.getByRole("button", { name: "Resolve alert" }).click();
  await popup.getByRole("button", { name: "Yes, resolve" }).click();
  await expect(page.getByText("Note: Settled after resting.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Resolve alert" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("signed out, the alert endpoints refuse", async ({ request }) => {
  const id = "00000000-0000-0000-0000-000000000000";
  expect((await request.get(STAFF_ALERT_API.detail(id))).status()).toBe(401);
  expect((await request.post(STAFF_ALERT_API.acknowledge(id))).status()).toBe(401);
});
