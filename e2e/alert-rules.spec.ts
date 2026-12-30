import { expect, test } from "@playwright/test";
import type postgres from "postgres";
import { NURSE_PATH, PATIENT_DATA_API, PATIENT_PATH, patientPath } from "../src/utils/constant";
import { PATIENT, dataClient, savedStaff, signIn, signInStaff, staffEmail, withDatabase } from "./auth";

/** One test per alert rule, against the database's own rule functions. */
type Sql = postgres.TransactionSql;

const ROLLBACK = new Error("rollback");

/** Adds an invented, set-up patient inside a transaction that is always rolled back. */
async function scenario(run: (sql: Sql, id: string) => Promise<void>) {
  await withDatabase(async (database) => {
    await database
      .begin(async (sql) => {
        await run(sql, await addPatient(sql));
        throw ROLLBACK;
      })
      .catch((error) => {
        if (error !== ROLLBACK) {
          throw error;
        }
      });
  });
}

async function addPatient(sql: postgres.Sql | Sql) {
  const tag = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const [row] = await sql`INSERT INTO rpm_patients (care_team_id, code, phone, full_name, onboarded_at)
    SELECT care_team_id, ${`T-${tag}`}, ${`90${tag.slice(-10)}`}, 'Test Alert Patient', now() - interval '30 days'
    FROM rpm_staff WHERE email = ${staffEmail("nurse")} RETURNING id`;
  return row.id as string;
}

type Answers = { breathing?: string; phlegm?: boolean; spo2?: number; hoursAgo?: number };

async function checkin(sql: postgres.Sql | Sql, id: string, answers: Answers = {}) {
  const [row] = await sql`INSERT INTO rpm_checkins
      (patient_id, breathing, phlegm_changed, inhaler_more, fever, spo2, urgent_reasons, created_at)
    VALUES (${id}, ${answers.breathing ?? "same"}, ${answers.phlegm ?? false}, false, false, ${answers.spo2 ?? null},
      ARRAY['sent by the caller'], now() - make_interval(hours => ${answers.hoursAgo ?? 0}))
    RETURNING urgent_reasons`;
  return row.urgent_reasons as string[];
}

type Column = "spo2_overnight" | "resting_hr" | "breathing_rate";

/** One watch value on each of the days, given as days before today in India. */
async function watch(sql: Sql, id: string, column: Column, value: number, daysBefore: number[]) {
  for (const before of daysBefore) {
    const day = new Date(Date.now() - before * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    await sql`INSERT INTO rpm_watch_daily ${sql({ patient_id: id, day, [column]: value })}
      ON CONFLICT (patient_id, day) DO UPDATE SET ${sql({ [column]: value })}`;
  }
}

const evaluate = (sql: Sql, id: string) => sql`SELECT private.evaluate_watch(${id})`;
const addTasks = (sql: Sql, id: string) => sql`SELECT private.add_tasks(${id})`;

async function alerts(sql: postgres.Sql | Sql, id: string) {
  const rows = await sql`SELECT rule, level::text, status::text, threshold_source FROM rpm_alerts
    WHERE patient_id = ${id} ORDER BY rule, opened_at, status`;
  return rows.map((row) => `${row.rule} ${row.level} ${row.status}`);
}

const events = async (sql: Sql, id: string) => {
  const rows = await sql`SELECT kind FROM rpm_alert_events WHERE patient_id = ${id}`;
  return rows.map((row) => row.kind as string).sort();
};

test("BR-07, BR-61: a red-flag answer opens one Urgent alert, updated by the next", async () => {
  await scenario(async (sql, id) => {
    expect(await checkin(sql, id, { breathing: "worse", phlegm: true, hoursAgo: 3 })).toEqual([]);
    expect(await alerts(sql, id)).toEqual([]);
    expect(await checkin(sql, id, { breathing: "much_worse", hoursAgo: 2 })).toEqual(["red_flag"]);
    expect(await alerts(sql, id)).toEqual(["red_flag urgent open"]);
    await checkin(sql, id, { breathing: "much_worse", hoursAgo: 1 });
    expect(await alerts(sql, id)).toEqual(["red_flag urgent open"]);
    expect(await events(sql, id)).toEqual(["opened", "updated"]);
  });
});

test("BR-08: an entered SpO2 below the critical limit is Urgent, the limit itself is not", async () => {
  await scenario(async (sql, id) => {
    expect(await checkin(sql, id, { spo2: 88, hoursAgo: 1 })).toEqual([]);
    expect(await alerts(sql, id)).toEqual([]);
    expect(await checkin(sql, id, { spo2: 87 })).toEqual(["critical_spo2"]);
    expect(await alerts(sql, id)).toEqual(["critical_spo2 urgent open"]);
  });
});

test("BR-11: a single watch day, or two apart, opens nothing", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "spo2_overnight", 70, [1]);
    await watch(sql, id, "resting_hr", 140, [1, 3]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual([]);
  });
});

test("BR-10, BR-12, BR-16: watch limits kept for 2 days are Review only, and a re-run changes nothing", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "spo2_overnight", 60, [2, 1]);
    await sql`UPDATE rpm_watch_daily SET resting_hr = 150, breathing_rate = 30 WHERE patient_id = ${id}`;
    await evaluate(sql, id);
    const expected = ["watch_breathing_rate review open", "watch_resting_hr review open", "watch_spo2 review open"];
    expect(await alerts(sql, id)).toEqual(expected);
    await evaluate(sql, id);
    expect(await events(sql, id)).toEqual(["opened", "opened", "opened"]);
    await watch(sql, id, "spo2_overnight", 61, [0]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual(expected);
    expect(await events(sql, id)).toEqual(["opened", "opened", "opened", "updated"]);
  });
});

test("BR-09: low watch SpO2 is Urgent only when it lasts and a symptom was reported", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "spo2_overnight", 85, [1]);
    await checkin(sql, id, { phlegm: true, hoursAgo: 1 });
    expect(await alerts(sql, id)).toEqual([]);
    await watch(sql, id, "spo2_overnight", 85, [2]);
    await watch(sql, id, "resting_hr", 120, [4, 3]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toContain("watch_spo2 urgent open");
    // Another measurement stays Review: the rule is for SpO2.
    expect(await alerts(sql, id)).toContain("watch_resting_hr review open");
  });
});

test("BR-09, BR-19: a check-in raises an open Review alert to Urgent", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "spo2_overnight", 85, [2, 1]);
    await watch(sql, id, "resting_hr", 120, [6, 5]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual(["watch_resting_hr review open", "watch_spo2 review open"]);
    await checkin(sql, id, { breathing: "worse", hoursAgo: 2 });
    expect(await alerts(sql, id)).toEqual(["watch_resting_hr review open", "watch_spo2 urgent open"]);
    await checkin(sql, id, { breathing: "much_worse" });
    expect(await alerts(sql, id)).toEqual([
      "red_flag urgent open",
      "watch_resting_hr urgent open",
      "watch_spo2 urgent open",
    ]);
    expect(await events(sql, id)).toEqual(["opened", "opened", "opened", "raised", "raised"]);
  });
});

test("BR-03: late data is judged by the day it was recorded, within the look-back", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "resting_hr", 120, [20, 19]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual([]);
    await watch(sql, id, "resting_hr", 120, [5, 4]);
    await watch(sql, id, "resting_hr", 70, [1, 0]);
    await evaluate(sql, id);
    const [row] = await sql`SELECT (window_end AT TIME ZONE 'Asia/Kolkata')::date =
      (now() AT TIME ZONE 'Asia/Kolkata')::date - 4 AS recorded FROM rpm_alerts WHERE patient_id = ${id}`;
    expect(row.recorded).toBe(true);
  });
});

test("BR-21: nothing closes by itself, and resolved days do not fire again", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "resting_hr", 120, [5, 4]);
    await evaluate(sql, id);
    await watch(sql, id, "resting_hr", 70, [3]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual(["watch_resting_hr review open"]);
    await sql`UPDATE rpm_alerts SET status = 'resolved' WHERE patient_id = ${id}`;
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual(["watch_resting_hr review resolved"]);
    await watch(sql, id, "resting_hr", 120, [1, 0]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual(["watch_resting_hr review open", "watch_resting_hr review resolved"]);
  });
});

test("BR-65: a patient's own limit is used and named on the alert", async () => {
  await scenario(async (sql, id) => {
    await sql`INSERT INTO rpm_patient_thresholds (patient_id, rule, limit_value, days, reason, set_by)
      SELECT ${id}, 'watch_resting_hr', 80, 2, 'test', id FROM rpm_staff WHERE email = ${staffEmail("doctor")}`;
    await watch(sql, id, "resting_hr", 90, [1, 0]);
    await evaluate(sql, id);
    const [row] = await sql`SELECT threshold_source, threshold_version FROM rpm_alerts WHERE patient_id = ${id}`;
    expect(row).toMatchObject({ threshold_source: "patient", threshold_version: 1 });
  });
});

test("BR-14, BR-15: a day without watch data is one task and never an alert", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "resting_hr", 70, [3]);
    await checkin(sql, id);
    await addTasks(sql, id);
    // Not linked is shown as such, not as a gap (BR-04).
    expect((await sql`SELECT 1 FROM rpm_tasks WHERE patient_id = ${id}`).length).toBe(0);
    await sql`INSERT INTO rpm_watch_links (patient_id, linked, linked_at)
      VALUES (${id}, true, now() - interval '10 days')`;
    await addTasks(sql, id);
    await addTasks(sql, id);
    const rows = await sql`SELECT kind FROM rpm_tasks WHERE patient_id = ${id}`;
    expect(rows.map((row) => row.kind)).toEqual(["data_gap"]);
    expect(await alerts(sql, id)).toEqual([]);
  });
});

test("BR-17: two missed check-in days in a row are one task", async () => {
  await scenario(async (sql, id) => {
    // Today is not over, so 47 hours ago leaves at most one whole day missed.
    await checkin(sql, id, { hoursAgo: 47 });
    await addTasks(sql, id);
    expect((await sql`SELECT 1 FROM rpm_tasks WHERE patient_id = ${id}`).length).toBe(0);
    await sql`UPDATE rpm_checkins SET created_at = now() - interval '73 hours' WHERE patient_id = ${id}`;
    await addTasks(sql, id);
    await addTasks(sql, id);
    const rows = await sql`SELECT kind FROM rpm_tasks WHERE patient_id = ${id}`;
    expect(rows.map((row) => row.kind)).toEqual(["missed_checkins"]);
  });
});

test("a patient still being set up has no watch alerts or tasks", async () => {
  await scenario(async (sql, id) => {
    await sql`UPDATE rpm_patients SET onboarded_at = NULL WHERE id = ${id}`;
    await watch(sql, id, "resting_hr", 120, [1, 0]);
    await evaluate(sql, id);
    await addTasks(sql, id);
    expect(await alerts(sql, id)).toEqual([]);
    expect((await sql`SELECT 1 FROM rpm_tasks WHERE patient_id = ${id}`).length).toBe(0);
  });
});

test("the engine is scheduled and records a heartbeat", async () => {
  test.setTimeout(90_000);
  await withDatabase(async (sql) => {
    const [job] = await sql`SELECT schedule, active FROM cron.job WHERE jobname = 'rpm-engine-tick'`;
    expect(job).toMatchObject({ schedule: "30 seconds", active: true });
    await expect
      .poll(
        async () =>
          (await sql`SELECT 1 FROM rpm_heartbeats WHERE ticked_at > now() - interval '1 minute'`).length,
        { timeout: 60_000, intervals: [5000] },
      )
      .toBeGreaterThan(0);
  });
});

test("only the care team reads alerts, and nobody writes them directly", async ({ page }) => {
  const id = await withDatabase(async (sql) => {
    const added = await addPatient(sql);
    await checkin(sql, added, { breathing: "much_worse" });
    return added;
  });
  try {
    const rows = async (name: string) => {
      const client = dataClient(savedStaff(name).cookies);
      const { data, error } = await client.from("rpm_alerts").select("id").eq("patient_id", id);
      expect(error).toBeNull();
      return data!.length;
    };
    expect(await rows("nurse")).toBe(1);
    expect(await rows("nurse-b")).toBe(0);
    expect(await rows("clinic-admin")).toBe(0);
    expect(await rows("platform-admin")).toBe(0);
    const nurse = dataClient(savedStaff("nurse").cookies);
    expect((await nurse.from("rpm_alerts").update({ status: "resolved" }).eq("patient_id", id)).error).not.toBeNull();
    expect((await nurse.from("rpm_alerts").delete().eq("patient_id", id)).error).not.toBeNull();
    expect((await nurse.rpc("rpm_engine_tick")).error).not.toBeNull();

    await signInStaff(page, "nurse");
    await page.goto(patientPath(NURSE_PATH.PATIENTS, id));
    await expect(page.getByText("Red-flag answer in a check-in")).toBeVisible();
    await expect(page.getByText("Urgent", { exact: true })).toBeVisible();
    await expect(page.getByText(/Clinic default limits v1 · placeholders, not signed off/)).toBeVisible();
  } finally {
    await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ${id}`);
  }
});

test("a patient with a low SpO2 is warned, told who to call, and reads no alert", async ({ page }) => {
  test.setTimeout(150_000);
  const [{ start }] = await withDatabase((sql) => sql`SELECT now() AS start`);
  await signIn(page.request);
  try {
    await page.goto(PATIENT_PATH.CHECKIN);
    await page.getByLabel("Same as usual").check();
    for (const no of await page.getByLabel("No", { exact: true }).all()) {
      await no.check();
    }
    await page.getByRole("textbox", { name: /SpO2/ }).fill("84");
    await expect(page.getByText("This is a warning sign.", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Send check-in" }).click();
    await expect(page).toHaveURL(PATIENT_PATH.CALL_NOW, { timeout: 30_000 });
    await expect(page.getByRole("link", { name: "Call 108" })).toBeVisible();

    const patient = dataClient(await page.context().cookies());
    expect((await patient.from("rpm_alerts").select("id")).data).toEqual([]);
    const sent = await page.request.post(PATIENT_DATA_API.CHECKINS, {
      data: { breathing: "same", phlegmChanged: false, inhalerMore: false, fever: false, spo2: 95 },
    });
    expect((await sent.json()).data.urgent).toBe(false);
  } finally {
    await withDatabase(async (sql) => {
      const [{ id }] = await sql`SELECT id FROM rpm_patients WHERE phone = ${PATIENT.mobile.slice(1)}`;
      await sql`DELETE FROM rpm_alerts WHERE patient_id = ${id} AND opened_at >= ${start}`;
      await sql`DELETE FROM rpm_checkins WHERE patient_id = ${id} AND created_at >= ${start}`;
    });
  }
});
