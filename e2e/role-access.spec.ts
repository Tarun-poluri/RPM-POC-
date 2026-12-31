import { expect, request, test, type APIRequestContext } from "@playwright/test";
import {
  AUDIT_API,
  NOTIFICATION_API,
  ON_CALL_API,
  PATIENT_API,
  PATIENT_DATA_API,
  PLATFORM_ADMIN_API,
  STAFF_ALERT_API,
  STAFF_API,
  STAFF_PATIENT_API,
  TEAM_API, NURSE_PATH } from "../src/utils/constant";
import { savedStaff, signIn } from "./auth";

/** Every endpoint against every kind of caller. Only refusals and reads are made, so nothing is changed. */
const ID = "00000000-0000-0000-0000-000000000000";
const DAY = "2099-01-01";

type Call = [method: "get" | "post" | "put" | "patch" | "delete", url: string, data?: object];
const gets = (...urls: string[]): Call[] => urls.map((url) => ["get", url]);

const PATIENT_CALLS: Call[] = [
  ...gets(
    PATIENT_DATA_API.PROFILE,
    PATIENT_DATA_API.HOME,
    PATIENT_DATA_API.PROGRESS,
    PATIENT_DATA_API.LATEST_CHECKIN,
  ),
  ["put", PATIENT_DATA_API.DETAILS, {}],
  ["put", PATIENT_DATA_API.REMINDER, {}],
  ["put", PATIENT_DATA_API.HEALTH, {}],
  ["put", PATIENT_DATA_API.WATCH, {}],
  ["post", PATIENT_DATA_API.CONSENTS],
  ["post", PATIENT_DATA_API.MEDICINES, {}],
  ["post", PATIENT_DATA_API.SETUP],
  ["post", PATIENT_DATA_API.CHECKINS, {}],
];

/** Nurses and doctors only. The bodies are well formed, so the answer is about who is asking. */
const CARE_CALLS: Call[] = [
  ...gets(
    STAFF_API.TODAY,
    STAFF_PATIENT_API.LIST,
    STAFF_PATIENT_API.OPTIONS,
    STAFF_PATIENT_API.detail(ID),
    STAFF_PATIENT_API.setup(ID),
    STAFF_PATIENT_API.onboarding(ID),
    STAFF_PATIENT_API.limits(ID),
    STAFF_ALERT_API.detail(ID),
  ),
  ["put", STAFF_PATIENT_API.onboarding(ID), { item: "habits", done: true }],
  ["post", STAFF_PATIENT_API.finish(ID)],
  ["post", STAFF_PATIENT_API.baselineExclusions(ID), { from: "2026-01-01", to: "2026-01-01", reason: "test" }],
  ["put", STAFF_PATIENT_API.limits(ID), {}],
  ["post", STAFF_PATIENT_API.startingBaseline(ID), {}],
  ["put", STAFF_PATIENT_API.email(ID), { email: "nobody@patients.example" }],
  ["post", STAFF_ALERT_API.acknowledge(ID)],
  ["post", STAFF_ALERT_API.handover(ID), { staffId: ID }],
  ["post", STAFF_ALERT_API.resolve(ID), { outcome: "false_alarm" }],
];

const CLINIC_CALLS: Call[] = [
  ...gets(TEAM_API.LIST, ON_CALL_API.DATA, AUDIT_API.LIST),
  ["post", TEAM_API.LIST, {}],
  ["patch", TEAM_API.member(ID)],
  ["put", TEAM_API.careTeam(ID), { email: "nobody@clinic.example" }],
  ["post", ON_CALL_API.SHIFTS, {}],
  ["delete", ON_CALL_API.shift(ID)],
  ["post", ON_CALL_API.HOLIDAYS, {}],
  ["delete", ON_CALL_API.holiday(DAY)],
];

const PLATFORM_CALLS: Call[] = [
  ...gets(PLATFORM_ADMIN_API.STATUS, PLATFORM_ADMIN_API.TESTS),
  ["post", PLATFORM_ADMIN_API.retry(ID)],
];

/** Any staff member. */
const STAFF_CALLS: Call[] = [
  ...gets(STAFF_API.SESSION),
];

/** Any signed-in user, patient or staff: their own notices. */
const OWN_CALLS: Call[] = [...gets(NOTIFICATION_API.LIST), ["post", NOTIFICATION_API.READ, { all: true }]];

async function expectRefused(api: APIRequestContext, calls: Call[], status: number, who: string) {
  const wrong: string[] = [];
  for (const [method, url, data] of calls) {
    const res = await api[method](url, { data });
    const body = await res.json().catch(() => ({}));
    if (res.status() !== status || body.success !== false || body.data !== null) {
      wrong.push(`${who} ${method.toUpperCase()} ${url}: ${res.status()}`);
    }
  }
  expect(wrong).toEqual([]);
}

test("signed out, every endpoint answers 401", async ({ request: anonymous }) => {
  const all = [...PATIENT_CALLS, ...CARE_CALLS, ...CLINIC_CALLS, ...PLATFORM_CALLS, ...STAFF_CALLS, ...OWN_CALLS];
  await expectRefused(anonymous, all, 401, "anonymous");
  expect((await anonymous.get(`${PATIENT_API.REFRESH}-nothing`)).status()).toBe(404);
});

test("a patient gets 403 from every staff and admin endpoint, and is told what is wrong with their own", async ({
  request: patient,
}) => {
  test.setTimeout(120_000);
  await signIn(patient);
  await expectRefused(patient, [...CARE_CALLS, ...CLINIC_CALLS, ...PLATFORM_CALLS, ...STAFF_CALLS], 403, "patient");

  const health = { breathlessness: 1, conditions: ["Diabetes"], oxygen: "no", smoking: "never" };
  const invalid = [{ breathlessness: null }, { breathlessness: "" }, { breathlessness: "1" }, { conditions: [] }];
  for (const change of invalid) {
    const res = await patient.put(PATIENT_DATA_API.HEALTH, { data: { ...health, ...change } });
    expect(res.status()).toBe(400);
  }
});

const STAFF = [
  { name: "nurse", refused: [...CLINIC_CALLS, ...PLATFORM_CALLS, ...PATIENT_CALLS] },
  { name: "doctor", refused: [...CLINIC_CALLS, ...PLATFORM_CALLS, ...PATIENT_CALLS] },
  { name: "clinic-admin", refused: [...CARE_CALLS, ...PLATFORM_CALLS, ...PATIENT_CALLS] },
  { name: "platform-admin", refused: [...CARE_CALLS, ...CLINIC_CALLS, ...PATIENT_CALLS] },
];

for (const { name, refused } of STAFF) {
  test(`${name} gets 403 from the other roles' endpoints`, async ({ baseURL }) => {
    const api = await request.newContext({ baseURL, storageState: { cookies: savedStaff(name).cookies, origins: [] } });
    await expectRefused(api, refused, 403, name);
    await api.dispose();
  });
}

test("another care team reads nothing of a patient or their alert", async ({ baseURL }) => {
  const as = (name: string) =>
    request.newContext({ baseURL, storageState: { cookies: savedStaff(name).cookies, origins: [] } });
  const [nurse, other] = await Promise.all([as("nurse"), as("nurse-b")]);
  const mine = (await (await nurse.get(STAFF_PATIENT_API.LIST)).json()).data.patients as { id: string }[];
  const theirs = (await (await other.get(STAFF_PATIENT_API.LIST)).json()).data.patients as { id: string }[];
  expect(mine.length).toBeGreaterThan(0);
  expect(theirs.map((row) => row.id).filter((id) => mine.some((row) => row.id === id))).toEqual([]);

  const [{ id }] = mine;
  await expectRefused(
    other,
    gets(
      STAFF_PATIENT_API.detail(id),
      STAFF_PATIENT_API.setup(id),
      STAFF_PATIENT_API.onboarding(id),
      STAFF_PATIENT_API.limits(id),
    ),
    404,
    "nurse-b",
  );
  const alerts = (await (await nurse.get(STAFF_API.TODAY)).json()).data.alerts as { id: string }[];
  if (alerts.length) {
    await expectRefused(other, gets(STAFF_ALERT_API.detail(alerts[0].id)), 404, "nurse-b");
  }
  await Promise.all([nurse.dispose(), other.dispose()]);
});

test("a wrong address sends someone signed in to their own home page", async ({ page }) => {
  await page.context().addCookies(savedStaff("nurse").cookies);
  for (const path of ["/nurse/nothing-here", "/nurse/alert/2960c33b-bd82-460e-b34e-ca4557101100/nothing"]) {
    await page.goto(path);
    await expect(page).toHaveURL(NURSE_PATH.HOME);
  }
});
