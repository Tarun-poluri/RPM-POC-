import { readToday } from "../src/server/watch/rook-today";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { createHmac, randomUUID } from "node:crypto";
import { NURSE_PATH, ROOK_HASH_HEADER, ROOK_SIGNATURE_HEADER, WEBHOOK_API, patientPath } from "../src/utils/constant";
import { adminClient, anonClient, dataClient, savedStaff, signInStaff, withDatabase } from "./auth";
import { addPatient, dayBefore, scenario, type Sql } from "./scenario";

/** The watch data webhook. Invented patients and readings only; nothing is ever sent. */
const added: string[] = [];

test.afterAll(async () => {
  await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ANY(${added})`);
});

const newPatient = (linked: boolean) =>
  withDatabase(async (sql) => {
    const id = await addPatient(sql);
    added.push(id);
    await sql`INSERT INTO rpm_watch_links (patient_id, linked, linked_at)
      VALUES (${id}, ${linked}, now() - interval '10 days')`;
    const [row] = await sql`SELECT code FROM rpm_patients WHERE id = ${id}`;
    return { id, code: row.code as string };
  });

const sign = (body: string) => createHmac("sha256", process.env.ROOK_WEBHOOK_SECRET!).update(body).digest("hex");

/** Midnight in India at the start of a day, a number of days before today. */
const startOf = (daysBefore: number) => `${dayBefore(daysBefore)}T00:00:00+05:30`;

const summary = (code: string, daysBefore: number, data: object, source = "garmin") => ({
  event_id: randomUUID(),
  type: "daily_summary",
  user_id: code,
  data_source: source,
  recorded_at: startOf(daysBefore),
  data,
});

/** Sends an event as the provider would, with no session. */
async function send(request: APIRequestContext, event: object, signature?: string) {
  const body = JSON.stringify(event);
  return request.post(WEBHOOK_API.ROOK, {
    headers: { "content-type": "application/json", [ROOK_SIGNATURE_HEADER]: signature ?? sign(body) },
    data: body,
  });
}

const result = async (request: APIRequestContext, event: object) => {
  const res = await send(request, event);
  expect(res.status()).toBe(200);
  return (await res.json()).data.result as string;
};

const days = (id: string) =>
  withDatabase(
    (sql) => sql`SELECT to_char(day, 'YYYY-MM-DD') AS day, resting_hr, spo2_overnight, steps
      FROM rpm_watch_daily WHERE patient_id = ${id} ORDER BY day`,
  );

test("BR-01: a bad or missing signature is refused with 401 and nothing is stored", async ({ request }) => {
  const patient = await newPatient(true);
  const event = summary(patient.code, 1, { resting_hr: 70 });
  expect((await request.post(WEBHOOK_API.ROOK, { data: event })).status()).toBe(401);
  expect((await send(request, event, "0".repeat(64))).status()).toBe(401);
  expect((await send(request, event, sign(`${JSON.stringify(event)} `))).status()).toBe(401);
  expect(await days(patient.id)).toHaveLength(0);
});

test("a signed event that can't be read is refused with 400", async ({ request }) => {
  const patient = await newPatient(true);
  for (const event of [
    { ...summary(patient.code, 1, { resting_hr: 70 }), event_id: "" },
    summary(patient.code, 1, { resting_hr: 9000 }),
    summary(patient.code, -3, { resting_hr: 70 }),
  ]) {
    expect((await send(request, event)).status()).toBe(400);
  }
  expect(await days(patient.id)).toHaveLength(0);
});

test("BR-02, BR-03: a repeated event counts once and late data lands on its own day", async ({ request }) => {
  const patient = await newPatient(true);
  const today = summary(patient.code, 1, { resting_hr: 72, steps: 900 });
  expect(await result(request, today)).toBe("stored");
  expect(await result(request, today)).toBe("duplicate");
  expect(await result(request, { ...today, data: { resting_hr: 99 } })).toBe("duplicate");
  expect(await result(request, summary(patient.code, 3, { resting_hr: 68 }))).toBe("stored");
  // Recorded earlier in the same day, arriving later: it only fills what is empty.
  const earlier = summary(patient.code, 1, { resting_hr: 60, spo2_overnight: 95 });
  earlier.recorded_at = new Date(Date.parse(startOf(1)) + 1000).toISOString();
  const newest = { ...summary(patient.code, 1, { resting_hr: 74 }) };
  newest.recorded_at = new Date(Date.parse(startOf(1)) + 60_000).toISOString();
  expect(await result(request, newest)).toBe("stored");
  expect(await result(request, earlier)).toBe("stored");
  expect(await days(patient.id)).toEqual([
    { day: dayBefore(3), resting_hr: 68, spo2_overnight: null, steps: null },
    { day: dayBefore(1), resting_hr: 74, spo2_overnight: 95, steps: 900 },
  ]);
  const [{ count }] = await withDatabase(
    (sql) => sql`SELECT count(*)::int AS count FROM rpm_inbound_events WHERE sender_event_id = ${today.event_id}`,
  );
  expect(count).toBe(1);
});

test("BR-05: another brand gives steps only", async ({ request }) => {
  const patient = await newPatient(true);
  const event = summary(patient.code, 1, { resting_hr: 130, spo2_overnight: 80, steps: 1200 }, "noise");
  expect(await result(request, event)).toBe("stored");
  expect(await days(patient.id)).toEqual([
    { day: dayBefore(1), resting_hr: null, spo2_overnight: null, steps: 1200 },
  ]);
});

/** A sleep summary in ROOK's shape, as a Noise watch would reach it through Health Connect. */
const rookSleep = (code: string, endsAt: string) => ({
  data_structure: "sleep_summary",
  client_uuid: process.env.ROOK_CLIENT_UUID ?? "e2e-client",
  user_id: code,
  document_version: 1,
  sleep_health: {
    summary: {
      sleep_summary: {
        duration: { sleep_duration_seconds_int: 20160 },
        heart_rate: { hr_resting_bpm_int: 56, hr_granular_data_array: [{ value: 60 }] },
        breathing: { breaths_avg_per_min_int: 15, saturation_avg_percentage_int: 98 },
        metadata: { datetime_string: endsAt, sources_of_data_array: ["Health Connect - Third Party"] },
      },
    },
  },
});

test("a ROOK document is checked by its own signature, and another brand's sleep is kept but not used", async ({
  request,
}) => {
  test.skip(!process.env.ROOK_SIGNING_KEY, "Needs ROOK_SIGNING_KEY for both the app and the tests.");
  const patient = await newPatient(true);
  const endsAt = `${dayBefore(1)}T06:30:00.000000+05:30`;
  // As ROOK sends it: the user id is the patient's record id.
  const document = rookSleep(patient.id, endsAt);
  const hash = createHmac("sha256", process.env.ROOK_SIGNING_KEY!)
    .update(`${document.client_uuid}${patient.id}${endsAt}`)
    .digest("hex");
  const post = (value: string) =>
    request.post(WEBHOOK_API.ROOK, { headers: { [ROOK_HASH_HEADER]: value }, data: document });

  expect((await post("0".repeat(64))).status()).toBe(401);
  expect((await (await post(hash)).json()).data.result).toBe("stored");
  expect((await (await post(hash)).json()).data.result).toBe("duplicate");
  // Steps only for now (BR-05): the sleep values are stored with the message, not as readings.
  expect(await days(patient.id)).toHaveLength(0);
  const [row] = await withDatabase(
    (sql) => sql`SELECT payload::text AS payload FROM rpm_inbound_events WHERE patient_id = ${patient.id}`,
  );
  expect(row.payload).toContain("saturation_avg_percentage_int");
  expect(row.payload).not.toContain("granular");
});

test("BR-103: nothing is taken for a watch that is not linked, or an unknown patient", async ({ request }) => {
  const patient = await newPatient(false);
  const event = summary(patient.code, 1, { resting_hr: 70 });
  expect(await result(request, event)).toBe("ignored");
  const unknown = summary("P-none", 1, { resting_hr: 70 });
  expect(await result(request, unknown)).toBe("ignored");
  // No patient owns this row, so deleting the test patients would leave it.
  await withDatabase((sql) => sql`DELETE FROM rpm_inbound_events WHERE sender_event_id = ${unknown.event_id}`);
  expect(await days(patient.id)).toHaveLength(0);
  const [row] = await withDatabase(
    (sql) => sql`SELECT payload FROM rpm_inbound_events WHERE sender_event_id = ${event.event_id}`,
  );
  expect(row.payload).toBeNull();
});

test("BR-04: a revoked link shows as Not linked on the dashboard", async ({ page, request }) => {
  const patient = await newPatient(true);
  const revoked = () => ({
    event_id: randomUUID(),
    type: "connection_revoked",
    user_id: patient.code,
    recorded_at: new Date().toISOString(),
  });
  // A late notice from before the current link changes nothing.
  expect(await result(request, { ...revoked(), recorded_at: startOf(20) })).toBe("ignored");
  expect(await result(request, revoked())).toBe("revoked");

  await signInStaff(page, "nurse");
  await page.goto(NURSE_PATH.HOME);
  await expect(page.getByRole("region", { name: "Watch not linked" }).getByText(patient.code)).toBeVisible();
  await page.goto(patientPath(NURSE_PATH.PATIENTS, patient.id));
  await expect(page.getByText("Not linked", { exact: true })).toBeVisible();
  await expect(page.getByText("Last watch data: No data found")).toBeVisible();
});

test("no signed-in or anonymous client can reach the events or the write function", async () => {
  const call = {
    p_event_id: randomUUID(),
    p_type: "daily_summary",
    p_user: "P-none",
    p_source: "garmin",
    p_recorded_at: startOf(1),
    p_values: {},
    p_payload: {},
  };
  for (const client of [anonClient(), dataClient(savedStaff("nurse").cookies)]) {
    expect((await client.rpc("rpm_ingest_watch_event", call)).error).not.toBeNull();
    expect((await client.from("rpm_inbound_events").select("id")).error).not.toBeNull();
  }
  expect((await adminClient().rpc("rpm_ingest_watch_event", call)).data).toBe("ignored");
  await withDatabase((sql) => sql`DELETE FROM rpm_inbound_events WHERE sender_event_id = ${call.p_event_id}`);
});

const tick = (sql: Sql, id: string) => sql`SELECT private.add_tasks(${id})`;

test("BR-13, BR-14: one sync nudge after 12 hours, a task after 24, both ending when data arrives", async () => {
  await scenario(async (sql, id) => {
    const nudges = () => sql`SELECT channel, status, body FROM rpm_outbox
      WHERE patient_id = ${id} AND kind = 'sync_nudge'`;
    const gaps = () => sql`SELECT 1 FROM rpm_tasks
      WHERE patient_id = ${id} AND kind = 'data_gap' AND closed_at IS NULL`;
    const lastData = (hours: number) => sql`UPDATE rpm_watch_links
      SET last_synced_at = now() - make_interval(hours => ${hours}) WHERE patient_id = ${id}`;
    await sql`INSERT INTO rpm_watch_links (patient_id, linked, linked_at)
      VALUES (${id}, true, now() - interval '5 days')`;

    await lastData(11);
    await tick(sql, id);
    expect(await nudges()).toHaveLength(0);

    await lastData(13);
    await tick(sql, id);
    await tick(sql, id);
    const [{ code }] = await sql`SELECT code FROM rpm_patients WHERE id = ${id}`;
    expect(await nudges()).toEqual([
      {
        channel: "email",
        status: "test_mode",
        body: `RPM: please open your fitness watch app to sync your watch. Patient code ${code}.`,
      },
    ]);
    expect(await gaps()).toHaveLength(0);

    await lastData(25);
    await tick(sql, id);
    expect(await gaps()).toHaveLength(1);
    expect(await sql`SELECT 1 FROM rpm_alerts WHERE patient_id = ${id}`).toHaveLength(0);

    await sql`UPDATE rpm_watch_links SET linked = false WHERE patient_id = ${id}`;
    await tick(sql, id);
    expect(await gaps()).toHaveLength(0);
  });
});

test("today's card takes the newest reading and leaves what wasn't measured empty", () => {
  const beat = (time: string, bpm: number | null) => ({
    metadata: { datetime_string: time },
    heart_rate: { hr_avg_bpm_int: bpm },
  });
  const heartRate = {
    body_health: {
      events: {
        heart_rate_event: [
          {
            ...beat("2027-01-01T14:00:00+05:30", 86),
            heart_rate: {
              hr_avg_bpm_int: 86,
              hr_granular_data_array: [
                { hr_bpm_int: 85, datetime_string: "2027-01-01T14:30:00+05:30" },
                { hr_bpm_int: 87, datetime_string: "2027-01-01T14:00:00+05:30" },
              ],
            },
          },
          beat("2027-01-01T13:00:00+05:30", 91),
          beat("2027-01-01T15:00:00+05:30", null),
        ],
      },
    },
  };
  const yesterday = {
    physical_health: {
      summary: {
        physical_summary: {
          distance: { steps_int: 10221, traveled_distance_meters_float: 8536 },
          calories: { calories_net_active_kcal_float: 658 },
        },
      },
    },
  };
  const sleep = {
    sleep_health: {
      summary: {
        sleep_summary: { duration: { sleep_duration_seconds_int: 19080, time_in_bed_seconds_int: 20280 } },
      },
    },
  };
  expect(readToday({ heartRate, oxygen: {}, physical: null, sleep, yesterday })).toEqual({
    heartRate: { value: 85, at: "2027-01-01T14:30:00+05:30" },
    heartRange: null,
    spo2: null,
    sleep: { asleep: 318, inBed: 338, deep: null, light: null, rem: null },
    today: { steps: null, distanceKm: null, activeCalories: null },
    yesterday: { steps: 10221, distanceKm: 8.5, activeCalories: 658 },
  });
});
