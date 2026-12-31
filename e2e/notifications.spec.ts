import { expect, test, type Page } from "@playwright/test";
import { CLINIC_ADMIN_PATH, NOTIFICATION_API, NURSE_PATH, PATIENT_PATH, PLATFORM_ADMIN_PATH } from "../src/utils/constant";
import type { NotificationData } from "../src/types/notification-type";
import { dataClient, PATIENT, savedStaff, signIn, signInStaff, withDatabase } from "./auth";
import { addPatient } from "./scenario";

/** The bell and its list, for every role. Records made here are removed again. */
const bell = (page: Page) => page.getByRole("button", { name: /^Notifications/ });
const panel = (page: Page) => page.getByRole("dialog", { name: "Notifications" });
const row = (page: Page, text: string) => panel(page).getByRole("listitem").filter({ hasText: text });

async function list(page: Page) {
  const res = await page.request.get(NOTIFICATION_API.LIST);
  expect(res.status()).toBe(200);
  return (await res.json()).data as NotificationData;
}

const tempPatient = () =>
  withDatabase(async (sql) => {
    const id = await addPatient(sql);
    const [found] = await sql`SELECT code FROM rpm_patients WHERE id = ${id}`;
    return { id, code: found.code as string };
  });
const removePatient = (id: string) => withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ${id}`);

test("a nurse sees a care team task, and reading it is theirs alone", async ({ page }) => {
  const patient = await tempPatient();
  try {
    const [task] = await withDatabase(
      (sql) => sql`INSERT INTO rpm_tasks (patient_id, kind, since) VALUES (${patient.id}, 'data_gap', current_date)
        RETURNING id`,
    );
    const key = `task:${task.id}`;
    await signInStaff(page, "nurse");
    await page.goto(NURSE_PATH.PATIENTS);
    await bell(page).click();
    const item = row(page, patient.code);
    await expect(item).toContainText("No watch data for 24 hours");
    await item.getByRole("button", { name: "Mark as read" }).click();
    await expect(item.getByRole("button", { name: "Mark as read" })).toBeHidden();
    expect((await list(page)).items.find((notice) => notice.id === key)?.isRead).toBe(true);

    // Row-level security: nobody else reads the mark, or adds one in another's name.
    const reads = async (name: string) =>
      (await dataClient(savedStaff(name).cookies).from("rpm_notice_reads").select("user_id").eq("key", key)).data;
    const mine = await reads("nurse");
    expect(mine).toHaveLength(1);
    expect(await reads("nurse-b")).toEqual([]);
    const other = dataClient(savedStaff("nurse-b").cookies);
    const forged = await other.from("rpm_notice_reads").insert({ user_id: mine![0].user_id, key: "task:forged" });
    expect(forged.error).not.toBeNull();

    // It opens the patient's page.
    await item.getByRole("link", { name: "Open" }).click();
    await expect(page).toHaveURL(`${NURSE_PATH.PATIENTS}/${patient.id}`);
    await expect(panel(page)).toBeHidden();
  } finally {
    await removePatient(patient.id);
  }
});

test("mark all as read, and ids that are not one's own are ignored", async ({ page }) => {
  await signInStaff(page, "doctor");
  const bad = await page.request.post(NOTIFICATION_API.READ, { data: { ids: ["x"] } });
  expect(bad.status()).toBe(400);
  const foreign = await page.request.post(NOTIFICATION_API.READ, { data: { ids: ["task:not-mine"] } });
  expect(foreign.status()).toBe(200);
  const all = await page.request.post(NOTIFICATION_API.READ, { data: { all: true } });
  expect(all.status()).toBe(200);
  const data = (await all.json()).data as NotificationData;
  expect(data.items.every((notice) => notice.isRead)).toBe(true);
});

test("a patient is told a check-in arrived, in plain words", async ({ page }) => {
  await signIn(page.request);
  const [checkin] = await withDatabase(
    (sql) => sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
      SELECT id, 'same', false, false, false FROM rpm_patients WHERE email = ${PATIENT.email} RETURNING id`,
  );
  try {
    await page.goto(PATIENT_PATH.HOME);
    await bell(page).click();
    await expect(row(page, "Your check-in was received.").first()).toBeVisible();
    const data = await list(page);
    expect(data.items.map((notice) => notice.id)).toContain(`checkin:${checkin.id}`);
    for (const notice of data.items) {
      expect(notice.text).not.toMatch(/alert|urgent|abnormal|diagnos|risk|SpO2/i);
      expect(notice.href).toMatch(/^\/patient\//);
    }
  } finally {
    await withDatabase((sql) => sql`DELETE FROM rpm_checkins WHERE id = ${checkin.id}`);
  }
});

test("a clinic admin is told of a care team patients cannot write to, and no patient", async ({ page }) => {
  const name = `No email ${Date.now()}`;
  const [team] = await withDatabase(
    (sql) => sql`INSERT INTO rpm_care_teams (name, is_demo) VALUES (${name}, false) RETURNING id`,
  );
  try {
    await signInStaff(page, "clinic-admin");
    await page.goto(CLINIC_ADMIN_PATH.ACCESS);
    await bell(page).click();
    await expect(row(page, name)).toContainText("has no clinic email");
    const data = await list(page);
    expect(data.items.every((notice) => /^(on-call|clinic-email):/.test(notice.id))).toBe(true);
  } finally {
    await withDatabase((sql) => sql`DELETE FROM rpm_care_teams WHERE id = ${team.id}`);
  }
});

test("a platform admin is told of a failed message by patient code", async ({ page }) => {
  const patient = await tempPatient();
  try {
    await withDatabase(
      (sql) => sql`INSERT INTO rpm_outbox (patient_id, patient_code, channel, kind, body, status)
        VALUES (${patient.id}, ${patient.code}, 'email', 'sync_nudge', 'test', 'failed')`,
    );
    await signInStaff(page, "platform-admin");
    await page.goto(PLATFORM_ADMIN_PATH.TESTS);
    await bell(page).click();
    await expect(row(page, patient.code)).toContainText("failed");
    const data = await list(page);
    expect(data.items.every((notice) => /^(message|alarm):/.test(notice.id))).toBe(true);
  } finally {
    await removePatient(patient.id);
  }
});

test("with nothing to show, the panel says so, and it fits a small phone", async ({ page }) => {
  await signInStaff(page, "nurse-b");
  await page.route(`**${NOTIFICATION_API.LIST}`, (route) =>
    route.fulfill({ json: { success: true, message: "", data: { items: [], unread: 0, fetchedAt: Date.now() } } }),
  );
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(NURSE_PATH.PATIENTS);
  await bell(page).click();
  await expect(panel(page).getByText("No data found")).toBeVisible();
  const box = (await panel(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
});
