import { expect, request, test } from "@playwright/test";
import { CLINIC_ADMIN_PATH, ON_CALL_API } from "../src/utils/constant";
import type { OnCallData } from "../src/types/on-call-type";
import { coveredUntil, uncovered } from "../src/utils/on-call-cover";
import { dataClient, savedStaff, signInStaff, staffEmail, withDatabase } from "./auth";

test.describe.configure({ mode: "serial" });

/** Far enough ahead that nothing here meets a real holiday or another test's. */
const HOLIDAY = "2032-03-17";
const HOLIDAY_NAME = "Test rota holiday";

/** `datetime-local` text in India time, a number of hours from now. */
const inHours = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000)
    .toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" })
    .slice(0, 16)
    .replace(" ", "T");

/** The test doctor's shifts and the test holiday. The seeded shift of the demo account is left alone. */
const clear = () =>
  withDatabase(async (sql) => {
    await sql`DELETE FROM rpm_on_call_shifts WHERE staff_id IN
      (SELECT id FROM rpm_staff WHERE email = ${staffEmail("doctor")})`;
    await sql`DELETE FROM rpm_public_holidays WHERE day = ${HOLIDAY}`;
  });

const testDoctor = () =>
  withDatabase(async (sql) => {
    const [row] = await sql`SELECT id, full_name FROM rpm_staff WHERE email = ${staffEmail("doctor")}`;
    return { id: row.id as string, name: row.full_name as string };
  });

test.beforeAll(clear);
test.afterAll(clear);

test("FEAT-14 5: the parts of a day with nobody on call are found", () => {
  expect(uncovered([], 0, 10)).toEqual([{ start: 0, end: 10 }]);
  expect(uncovered([{ start: -5, end: 20 }], 0, 10)).toEqual([]);
  const spans = [
    { start: 6, end: 8 },
    { start: 2, end: 4 },
    { start: 3, end: 5 },
  ];
  expect(uncovered(spans, 0, 10)).toEqual([
    { start: 0, end: 2 },
    { start: 5, end: 6 },
    { start: 8, end: 10 },
  ]);
  expect(coveredUntil(spans, 2)).toBe(5);
  expect(coveredUntil([{ start: 0, end: 4 }, { start: 4, end: 9 }], 1)).toBe(9);
});

test("the clinic admin adds and removes a shift, and sees who is on call now", async ({ page }) => {
  const doctor = await testDoctor();
  await signInStaff(page, "clinic-admin");
  await page.goto(CLINIC_ADMIN_PATH.ON_CALL);
  await expect(page.getByText("Sample data")).toHaveCount(0);

  const add = page.getByRole("button", { name: "Add shift" });
  await add.click();
  await expect(page.getByText("Nurse or doctor is required")).toBeVisible();
  await expect(page.getByText("Start is required")).toBeVisible();
  const person = page.getByLabel("Nurse or doctor");
  const label = (await person.locator("option").allTextContents()).find((text) => text.startsWith(doctor.name))!;
  await person.selectOption(label);
  await page.getByLabel("Starts (India time)").fill(inHours(5));
  await page.getByLabel("Ends (India time)").fill(inHours(4));
  await add.click();
  await expect(page.getByText("End must be after the start")).toBeVisible();

  await page.getByLabel("Starts (India time)").fill(inHours(-1));
  await page.getByLabel("Ends (India time)").fill(inHours(3));
  await add.click();
  await expect(page.getByText("Shift added to the rota.")).toBeVisible();
  await expect(page.getByLabel("Starts (India time)")).toHaveValue("");
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  const banner = page.getByRole("region", { name: "On call now" });
  await expect(banner).toContainText(doctor.name);

  const remove = page.getByRole("button", { name: `Remove shift of ${doctor.name} from` });
  await remove.click();
  await page.getByRole("button", { name: "Yes, remove" }).click();
  await expect(page.getByText("Shift removed.")).toBeVisible();
  await expect(remove).toHaveCount(0);

  const actions = await withDatabase(
    (sql) => sql`SELECT action FROM rpm_audit_log WHERE action LIKE '%on-call shift (staff ' || ${doctor.id} || ',%'`,
  );
  expect(actions.length).toBeGreaterThanOrEqual(2);
});

test("the clinic admin keeps the holiday list", async ({ page }) => {
  await signInStaff(page, "clinic-admin");
  await page.goto(CLINIC_ADMIN_PATH.ON_CALL);
  const add = page.getByRole("button", { name: "Add holiday" });
  await add.click();
  await expect(page.getByText("Date is required")).toBeVisible();
  await page.getByLabel("Holiday date").fill(HOLIDAY);
  await page.getByLabel("Holiday name").fill(HOLIDAY_NAME);
  await add.click();
  const list = page.getByRole("list", { name: "Public holidays" });
  await expect(list).toContainText(HOLIDAY_NAME);
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);

  const working = () =>
    withDatabase(async (sql) => (await sql`SELECT private.is_working_day(${HOLIDAY}) AS yes`)[0].yes as boolean);
  expect(await working()).toBe(false);

  await page.getByRole("button", { name: `Remove holiday ${HOLIDAY_NAME}` }).click();
  await page.getByRole("button", { name: "Yes, remove" }).click();
  await expect(list).not.toContainText(HOLIDAY_NAME);
  expect(await working()).toBe(true);
});

test("the server checks what is sent, and only a clinic admin may send it", async ({ baseURL, request: anonymous }) => {
  // About thirty calls to the remote database: over 30 s when the machine is busy.
  test.setTimeout(90_000);
  const { id } = await testDoctor();
  const shift = { staffId: id, startsAt: "2032-01-01T09:00", endsAt: "2032-01-02T09:00" };
  const holiday = { day: HOLIDAY, name: HOLIDAY_NAME };
  const signedIn = (name: string) =>
    request.newContext({ baseURL, storageState: { cookies: savedStaff(name).cookies, origins: [] } });
  const admin = await signedIn("clinic-admin");
  const nurse = await signedIn("nurse");

  for (const [api, status] of [
    [anonymous, 401],
    [nurse, 403],
  ] as const) {
    expect((await api.get(ON_CALL_API.DATA)).status()).toBe(status);
    expect((await api.post(ON_CALL_API.SHIFTS, { data: shift })).status()).toBe(status);
    expect((await api.delete(ON_CALL_API.shift(id))).status()).toBe(status);
    expect((await api.post(ON_CALL_API.HOLIDAYS, { data: holiday })).status()).toBe(status);
    expect((await api.delete(ON_CALL_API.holiday(HOLIDAY))).status()).toBe(status);
  }

  const data = (await (await admin.get(ON_CALL_API.DATA)).json()).data as OnCallData;
  expect(data.days).toHaveLength(14);
  const adminId = await withDatabase(
    async (sql) => (await sql`SELECT id FROM rpm_staff WHERE email = ${staffEmail("clinic-admin")}`)[0].id as string,
  );
  for (const bad of [
    { ...shift, staffId: adminId },
    { ...shift, staffId: "nobody" },
    { ...shift, startsAt: "2032-02-30T09:00" },
    { ...shift, endsAt: shift.startsAt },
    { ...shift, endsAt: "2034-01-01T09:00" },
    { ...shift, startsAt: "2020-01-01T09:00", endsAt: "2020-01-02T09:00" },
  ]) {
    expect((await admin.post(ON_CALL_API.SHIFTS, { data: bad })).status()).toBe(400);
  }
  expect((await admin.post(ON_CALL_API.SHIFTS, { data: shift })).status()).toBe(201);
  expect((await admin.post(ON_CALL_API.SHIFTS, { data: shift })).status()).toBe(409);
  for (const bad of [{ ...holiday, day: "2020-01-01" }, { ...holiday, day: "soon" }, { ...holiday, name: " " }]) {
    expect((await admin.post(ON_CALL_API.HOLIDAYS, { data: bad })).status()).toBe(400);
  }
  expect((await admin.post(ON_CALL_API.HOLIDAYS, { data: holiday })).status()).toBe(201);
  expect((await admin.post(ON_CALL_API.HOLIDAYS, { data: holiday })).status()).toBe(409);
  expect((await admin.delete(ON_CALL_API.shift("nothing"))).status()).toBe(404);

  // Straight to the database: a nurse adds and removes nothing.
  const direct = dataClient(savedStaff("nurse").cookies);
  const insert = await direct
    .from("rpm_on_call_shifts")
    .insert({ staff_id: id, starts_at: "2033-01-01T00:00:00Z", ends_at: "2033-01-02T00:00:00Z" });
  expect(insert.error).not.toBeNull();
  expect((await direct.from("rpm_public_holidays").insert({ day: "2033-01-05", name: "No" })).error).not.toBeNull();
await direct.from("rpm_public_holidays").delete().eq("day", HOLIDAY);
  await direct.from("rpm_on_call_shifts").delete().eq("staff_id", id);
  const rota = await withDatabase((sql) => sql`SELECT 1 FROM rpm_on_call_shifts WHERE staff_id = ${id}`);
  expect(rota).toHaveLength(1);
  const kept = await withDatabase((sql) => sql`SELECT 1 FROM rpm_public_holidays WHERE day = ${HOLIDAY}`);
  expect(kept).toHaveLength(1);
  await Promise.all([admin.dispose(), nurse.dispose()]);
});
