import { expect, test } from "@playwright/test";
import { NURSE_PATH, STAFF_PATIENT_API, patientPath } from "../src/utils/constant";
import { dataClient, savedStaff, signInStaff, withDatabase } from "./auth";
import { addPatient, alerts, dayBefore, scenario, watch, type Sql } from "./scenario";

/** The personal baseline, against the database's own functions and the patient page. */

/** The days from `first` to `last` days before today. */
const span = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
/** A steady resting heart rate of 70 and 72, median 71, on those days. */
async function steady(sql: Parameters<typeof watch>[0], id: string, days: number[]) {
  await watch(sql, id, "resting_hr", 70, days.filter((day) => day % 2 === 0));
  await watch(sql, id, "resting_hr", 72, days.filter((day) => day % 2 === 1));
}

const evaluate = async (sql: Sql, id: string) => {
  await sql`SELECT private.evaluate_baseline(${id})`;
  await sql`SELECT private.refresh_baselines(${id})`;
};

async function baseline(sql: Sql, id: string) {
  const [row] = await sql`SELECT median::float, spread::float, low::float, high::float,
      source_days::text[] AS days, frozen_since::text AS frozen
    FROM rpm_baselines WHERE patient_id = ${id} AND measure = 'resting_hr'`;
  return row;
}

test("BR-23, BR-24: no baseline before 14 days of history, or with fewer than 10 valid days", async () => {
  await scenario(async (sql, id) => {
    await steady(sql, id, span(1, 13));
    await evaluate(sql, id);
    expect(await baseline(sql, id)).toBeUndefined();
    await steady(sql, id, [14]);
    await evaluate(sql, id);
    expect(await baseline(sql, id)).toBeDefined();
    // 9 of the last 14.
    await sql`DELETE FROM rpm_watch_daily WHERE patient_id = ${id} AND day IN ${sql(span(1, 5).map(dayBefore))}`;
    await evaluate(sql, id);
    expect(await baseline(sql, id)).toBeUndefined();
  });
});

test("BR-25, BR-30: the median of the last 14 valid days, with the days it came from", async () => {
  await scenario(async (sql, id) => {
    await steady(sql, id, span(1, 20));
    await evaluate(sql, id);
    const row = await baseline(sql, id);
    expect(row).toMatchObject({ median: 71, spread: 3, low: 62, high: 80, frozen: null });
    expect(row.days).toEqual(span(1, 14).reverse().map(dayBefore));
  });
});

test("BR-11, BR-12: far from the usual for 2 days in a row is a Review alert, one day is not", async () => {
  await scenario(async (sql, id) => {
    await steady(sql, id, span(2, 20));
    await watch(sql, id, "resting_hr", 95, [1]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual([]);
    await watch(sql, id, "resting_hr", 95, [0]);
    await evaluate(sql, id);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual(["baseline_resting_hr review open"]);
    const [alert] = await sql`SELECT details FROM rpm_alerts WHERE patient_id = ${id}`;
    expect(alert.details).toMatchObject({ median: 71, limit: 80 });
    expect(alert.details.baselineDays.length).toBe(14);
  });
});

test("FEAT-03 5: a naturally variable patient does not alert on the same values", async () => {
  await scenario(async (sql, id) => {
    await watch(sql, id, "resting_hr", 60, span(2, 20).filter((day) => day % 2 === 0));
    await watch(sql, id, "resting_hr", 80, span(2, 20).filter((day) => day % 2 === 1));
    await watch(sql, id, "resting_hr", 95, [0, 1]);
    await evaluate(sql, id);
    expect(await alerts(sql, id)).toEqual([]);
  });
});

test("BR-26, BR-28: an open alert freezes the baseline, and only a false alarm lets its days back", async () => {
  await scenario(async (sql, id) => {
    await steady(sql, id, span(3, 20));
    await watch(sql, id, "resting_hr", 95, [1, 2]);
    await evaluate(sql, id);
    const frozen = await baseline(sql, id);
    expect(frozen.frozen).toBe(dayBefore(2));
    expect(frozen.days.at(-1)).toBe(dayBefore(3));

    await watch(sql, id, "resting_hr", 95, [0]);
    await evaluate(sql, id);
    expect(await baseline(sql, id)).toEqual(frozen);

    await sql`UPDATE rpm_alerts SET status = 'resolved' WHERE patient_id = ${id}`;
    await evaluate(sql, id);
    let row = await baseline(sql, id);
    expect(row.frozen).toBeNull();
    expect(row.days).not.toContain(dayBefore(1));

    await sql`UPDATE rpm_alerts SET outcome = 'false_alarm' WHERE patient_id = ${id}`;
    await evaluate(sql, id);
    row = await baseline(sql, id);
    expect(row.days).toContain(dayBefore(1));
  });
});

test("BR-27: excluded days are left out", async () => {
  await scenario(async (sql, id) => {
    await steady(sql, id, span(1, 20));
    await sql`INSERT INTO rpm_baseline_exclusions (patient_id, day, reason, excluded_by)
      SELECT ${id}, ${dayBefore(1)}, 'test', id FROM rpm_staff LIMIT 1`;
    await evaluate(sql, id);
    const row = await baseline(sql, id);
    expect(row.days).not.toContain(dayBefore(1));
    expect(row.days.length).toBe(14);
  });
});

test("a nurse sees the baseline and leaves days out; others cannot", async ({ page }) => {
  const id = await withDatabase(async (sql) => {
    const added = await addPatient(sql);
    await steady(sql, added, span(1, 20));
    await sql`SELECT private.refresh_baselines(${added})`;
    return added;
  });
  try {
    await signInStaff(page, "nurse");
    await page.goto(patientPath(NURSE_PATH.PATIENTS, id));
    await expect(page.getByText("Baseline active: 14 of 14")).toBeVisible();
    const heart = page.getByRole("group", { name: "Resting heart rate" });
    await expect(heart.getByText("Usual 62 to 80, middle 71")).toBeVisible();
    await expect(heart.getByRole("img")).toBeVisible();
    await expect(page.getByRole("group", { name: "Sleep" }).getByText("Usual range: No data found · 0 of 14 days with data")).toBeVisible();

    const send = page.getByRole("button", { name: "Exclude days" });
    await send.click();
    await expect(page.getByText("First day is required")).toBeVisible();
    await expect(page.getByText("Reason is required")).toBeVisible();
    await page.getByLabel("First day").fill(dayBefore(2));
    await page.getByLabel("Last day").fill(dayBefore(10));
    await page.getByLabel("Reason").fill("Hospital stay (invented)");
    await expect(page.getByText("Last day can't be before the first day")).toBeVisible();
    await page.getByLabel("First day").fill(dayBefore(10));
    await page.getByLabel("Last day").fill(dayBefore(2));
    // Fields that are left show their messages, which must not come back after saving.
    await page.getByLabel("Reason").blur();
    await send.click();
    await page.getByRole("dialog", { name: "Exclude these days?" }).getByRole("button", { name: "Yes, exclude" }).click();
    await expect(page.getByText("Days left out of the baseline.")).toBeVisible();
    await expect(page.getByLabel("First day")).toHaveValue("");
    await expect(page.getByRole("main").getByRole("alert").filter({ hasText: "is required" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Days left out" })).toBeVisible();
    // 9 days out leaves 11 of the 20, still enough for a baseline.
    await expect(page.getByLabel("Reason")).toHaveValue("");
    await expect(page.getByText("Baseline active: 14 of 14")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Hospital stay (invented)").first()).toBeVisible();

    const url = STAFF_PATIENT_API.baselineExclusions(id);
    const post = (data: object) => page.request.post(url, { data });
    const good = { from: dayBefore(3), to: dayBefore(3), reason: "test" };
    for (const data of [{}, { ...good, from: "2026-02-30" }, { ...good, to: dayBefore(-1) }, { ...good, reason: " " }]) {
      expect((await post(data)).status()).toBe(400);
    }
    // Two more weeks out leaves too few days, and the baseline goes back to building.
    const res = await post({ from: dayBefore(19), to: dayBefore(11), reason: "test" });
    expect(res.status()).toBe(201);
    expect((await res.json()).data.isActive).toBe(false);

    await page.context().clearCookies();
    await signInStaff(page, "nurse-b");
    expect((await post(good)).status()).toBe(404);
    await page.context().clearCookies();
    await signInStaff(page, "clinic-admin");
    expect((await post(good)).status()).toBe(403);

    const other = dataClient(savedStaff("nurse-b").cookies);
    expect((await other.from("rpm_baseline_exclusions").select("day").eq("patient_id", id)).data).toEqual([]);
    const nurse = dataClient(savedStaff("nurse").cookies);
    expect((await nurse.from("rpm_baseline_exclusions").delete().eq("patient_id", id)).error).not.toBeNull();
    expect((await nurse.from("rpm_baselines").update({ median: 1 }).eq("patient_id", id)).error).not.toBeNull();
  } finally {
    await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ${id}`);
  }
});
