import { expect, test } from "@playwright/test";
import { NOTIFICATION_API, NURSE_PATH } from "../src/utils/constant";
import { dataClient, savedStaff, signInStaff, staffEmail, withDatabase } from "./auth";
import { addPatient, scenario, type Sql } from "./scenario";

/** Escalation and notifications, against the database's own functions. Nothing is ever sent. */
type Level = "urgent" | "review";

const checkin = (sql: Sql, id: string, breathing = "much_worse") =>
  sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
    VALUES (${id}, ${breathing}, false, false, false)`;

/** An open alert that opened at a chosen time, with no step taken yet. */
async function openedAt(sql: Sql, id: string, level: Level, at: string) {
  const [alert] = await sql`INSERT INTO rpm_alerts
      (patient_id, rule, level, status, threshold_version, threshold_source, details, window_start, window_end)
    SELECT ${id}, 'watch_resting_hr', ${level}, 'acknowledged', max(version), 'clinic', '{}', now(), now()
    FROM rpm_threshold_versions RETURNING id`;
  await sql`UPDATE rpm_alerts SET status = 'open', opened_at = ${at} WHERE id = ${alert.id}`;
  return alert.id as string;
}

const alertId = async (sql: Sql, id: string) =>
  (await sql`SELECT id FROM rpm_alerts WHERE patient_id = ${id}`)[0].id as string;

const steps = async (sql: Sql, id: string) => {
  const rows = await sql`SELECT details ->> 'step' AS step FROM rpm_alert_events
    WHERE patient_id = ${id} AND kind = 'notified'`;
  return rows.map((row) => row.step as string).sort();
};

/** Runs the escalation as if it were `at`, and returns the steps taken so far. */
async function stepsAt(sql: Sql, id: string, alert: string, at: string) {
  await sql`SELECT private.escalate(${alert}, ${at})`;
  return steps(sql, id);
}

/** The same, a number of seconds after the alert became Urgent. */
async function stepsAfter(sql: Sql, id: string, alert: string, seconds: number) {
  await sql`SELECT private.escalate(id, urgent_at + make_interval(secs => ${seconds}))
    FROM rpm_alerts WHERE id = ${alert}`;
  return steps(sql, id);
}

const recipients = async (sql: Sql, id: string, step: string) => {
  const rows = await sql`SELECT s.email FROM rpm_notifications n JOIN rpm_staff s ON s.id = n.staff_id
    WHERE n.patient_id = ${id} AND n.step = ${step}`;
  return rows.map((row) => row.email as string);
};

/** A care team that is not a demo, with a nurse, a doctor and an on-call person. */
async function realTeam(sql: Sql, id: string) {
  const tag = `real-${Date.now()}`;
  const [team] = await sql`INSERT INTO rpm_care_teams (name, is_demo) VALUES (${tag}, false) RETURNING id`;
  const add = async (role: string, teamId: string | null) => {
    const email = `${tag}-${role}-${teamId ? "team" : "call"}@clinic.example`;
    const [row] = await sql`INSERT INTO rpm_staff (role, care_team_id, full_name, email, status)
      VALUES (${role}, ${teamId}, 'Test Person', ${email}, 'active') RETURNING id`;
    return { id: row.id as string, email };
  };
  const nurse = await add("nurse", team.id);
  const doctor = await add("doctor", team.id);
  const onCall = await add("nurse", null);
  await sql`INSERT INTO rpm_on_call_shifts (staff_id, starts_at, ends_at)
    VALUES (${onCall.id}, now() - interval '1 hour', now() + interval '1 day')`;
  await sql`UPDATE rpm_patients SET care_team_id = ${team.id} WHERE id = ${id}`;
  return { nurse, doctor, onCall };
}

test("BR-31, BR-43: a real team's Urgent alert reaches the nurse, doctor and on-call at 0, 10, 30", async () => {
  await scenario(async (sql, id) => {
    const team = await realTeam(sql, id);
    await checkin(sql, id);
    const alert = await alertId(sql, id);
    expect(await steps(sql, id)).toEqual(["urgent_nurse"]);
    expect(await recipients(sql, id, "urgent_nurse")).toEqual([team.nurse.email]);
    // The demo team's short steps do not apply.
    expect(await stepsAfter(sql, id, alert, 9 * 60)).toEqual(["urgent_nurse"]);
    expect(await stepsAfter(sql, id, alert, 10 * 60)).toEqual(["urgent_doctor", "urgent_nurse"]);
    expect(await recipients(sql, id, "urgent_doctor")).toEqual([team.doctor.email]);
    expect(await stepsAfter(sql, id, alert, 29 * 60)).toHaveLength(2);
    expect(await stepsAfter(sql, id, alert, 30 * 60)).toEqual(["urgent_doctor", "urgent_nurse", "urgent_on_call"]);
    expect(await recipients(sql, id, "urgent_on_call")).toContain(team.onCall.email);
    // Run again, nothing is sent twice.
    const count = async () => (await sql`SELECT 1 FROM rpm_outbox WHERE patient_id = ${id}`).length;
    const before = await count();
    expect(await stepsAfter(sql, id, alert, 60 * 60)).toHaveLength(3);
    expect(await count()).toBe(before);
  });
});

test("BR-43: the demo team steps at 0, 1 and 3 minutes", async () => {
  await scenario(async (sql, id) => {
    await checkin(sql, id);
    const alert = await alertId(sql, id);
    expect(await stepsAfter(sql, id, alert, 59)).toEqual(["urgent_nurse"]);
    expect(await stepsAfter(sql, id, alert, 60)).toEqual(["urgent_doctor", "urgent_nurse"]);
    expect(await stepsAfter(sql, id, alert, 179)).toHaveLength(2);
    expect(await stepsAfter(sql, id, alert, 180)).toContain("urgent_on_call");
    expect(await recipients(sql, id, "urgent_nurse")).toContain(staffEmail("nurse"));
    expect(await recipients(sql, id, "urgent_nurse")).not.toContain(staffEmail("nurse-b"));
    expect(await recipients(sql, id, "urgent_on_call")).toContain("doctor@clinic.example");
  });
});

test("BR-32, BR-37, BR-40: every channel is queued as test mode, by patient code only", async () => {
  await scenario(async (sql, id) => {
    const team = await realTeam(sql, id);
    await checkin(sql, id);
    const [{ code }] = await sql`SELECT code FROM rpm_patients WHERE id = ${id}`;
    const rows = await sql`SELECT channel, status, body, recipient_staff_id FROM rpm_outbox
      WHERE patient_id = ${id} ORDER BY channel`;
    const text = `RPM: Urgent alert for patient code ${code}.`;
    const [alert] = await sql`SELECT id FROM rpm_alerts WHERE patient_id = ${id}`;
    const link = `${text} Open: /nurse/alert/${alert.id}`;
    expect(rows.map((row) => [row.channel, row.status, row.body])).toEqual([
      ["email", "test_mode", link],
    ]);
    expect(rows.every((row) => row.recipient_staff_id === team.nurse.id)).toBe(true);
  });
});

test("BR-45: an acknowledged or resolved alert goes no further", async () => {
  await scenario(async (sql, id) => {
    await checkin(sql, id);
    const alert = await alertId(sql, id);
    for (const status of ["acknowledged", "resolved"]) {
      await sql`UPDATE rpm_alerts SET status = ${status} WHERE id = ${alert}`;
      expect(await stepsAfter(sql, id, alert, 60 * 60)).toEqual(["urgent_nurse"]);
    }
  });
});

// 3 January 2031 is a Friday.
const IST = (day: number, time: string) => `2031-01-${String(day).padStart(2, "0")}T${time}:00+05:30`;

test("BR-33-36: a Friday evening Review alert waits for Monday 9 am, and reaches the doctor at 11", async () => {
  await scenario(async (sql, id) => {
    const alert = await openedAt(sql, id, "review", IST(3, "20:00"));
    expect(await stepsAt(sql, id, alert, IST(3, "20:00"))).toEqual([]);
    expect(await stepsAt(sql, id, alert, IST(4, "11:00"))).toEqual([]);
    expect(await stepsAt(sql, id, alert, IST(6, "08:59"))).toEqual([]);
    expect(await stepsAt(sql, id, alert, IST(6, "09:00"))).toEqual(["review_nurse"]);
    expect(await stepsAt(sql, id, alert, IST(6, "10:59"))).toEqual(["review_nurse"]);
    expect(await stepsAt(sql, id, alert, IST(6, "11:00"))).toEqual(["review_doctor", "review_nurse"]);
    // In-app plus email, and nothing else.
    const channels = await sql`SELECT DISTINCT channel FROM rpm_outbox WHERE patient_id = ${id}`;
    expect(channels.map((row) => row.channel)).toEqual(["email"]);
  });
});

test("BR-34: a public holiday is not a working day", async () => {
  await scenario(async (sql, id) => {
    await sql`INSERT INTO rpm_public_holidays (day, name) VALUES ('2031-01-06', 'Test holiday')`;
    const alert = await openedAt(sql, id, "review", IST(3, "18:00"));
    expect(await stepsAt(sql, id, alert, IST(6, "11:00"))).toEqual([]);
    expect(await stepsAt(sql, id, alert, IST(7, "09:00"))).toEqual(["review_nurse"]);
  });
});

test("BR-36: in working hours the nurse hears at once, and the doctor at the next 11 am", async () => {
  await scenario(async (sql, id) => {
    const alert = await openedAt(sql, id, "review", IST(6, "11:30"));
    expect(await stepsAt(sql, id, alert, IST(6, "11:30"))).toEqual(["review_nurse"]);
    expect(await stepsAt(sql, id, alert, IST(6, "17:59"))).toEqual(["review_nurse"]);
    expect(await stepsAt(sql, id, alert, IST(7, "11:00"))).toEqual(["review_doctor", "review_nurse"]);
  });
});

test("BR-31: an Urgent alert escalates at night", async () => {
  await scenario(async (sql, id) => {
    const alert = await openedAt(sql, id, "urgent", IST(4, "02:00"));
    await sql`UPDATE rpm_alerts SET urgent_at = ${IST(4, "02:00")} WHERE id = ${alert}`;
    expect(await stepsAt(sql, id, alert, IST(4, "02:30"))).toEqual(["urgent_doctor", "urgent_nurse", "urgent_on_call"]);
  });
});

test("an urgent check-in raises the open Review alert, which then escalates as Urgent", async () => {
  await scenario(async (sql, id) => {
    const alert = await openedAt(sql, id, "review", IST(6, "10:00"));
    await checkin(sql, id);
    const rows = await sql`SELECT id, level::text, urgent_at IS NOT NULL AS timed FROM rpm_alerts
      WHERE patient_id = ${id}`;
    expect(rows).toEqual([{ id: alert, level: "urgent", timed: true }]);
    expect(await steps(sql, id)).toContain("urgent_nurse");
  });
});

test("a failed email is not sent another way: email is the only channel", async () => {
  await scenario(async (sql, id) => {
    await realTeam(sql, id);
    const alert = await openedAt(sql, id, "review", IST(6, "10:00"));
    await stepsAt(sql, id, alert, IST(6, "10:00"));
    await sql`UPDATE rpm_outbox SET status = 'failed' WHERE patient_id = ${id} AND channel = 'email'`;
    const rows = await sql`SELECT channel, status FROM rpm_outbox WHERE patient_id = ${id}`;
    expect(rows).toEqual([{ channel: "email", status: "failed" }]);
  });
});

test("staff read their own notices on screen, and mark them read", async ({ page }) => {
  test.setTimeout(90_000);
  const added: string[] = [];
  const urgentPatient = () =>
    withDatabase(async (sql) => {
      const id = await addPatient(sql);
      added.push(id);
      await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
        VALUES (${id}, 'much_worse', false, false, false)`;
      const [row] = await sql`SELECT code FROM rpm_patients WHERE id = ${id}`;
      return { id, code: row.code as string };
    });

  try {
    const first = await urgentPatient();
    const rows = async (name: string) => {
      const { data, error } = await dataClient(savedStaff(name).cookies)
        .from("rpm_notifications")
        .select("id")
        .eq("patient_id", first.id);
      expect(error).toBeNull();
      return data!.map((row) => row.id as string);
    };
    const mine = await rows("nurse");
    expect(mine).toHaveLength(1);
    expect(await rows("nurse-b")).toEqual([]);
    expect(await rows("clinic-admin")).toEqual([]);
    const other = dataClient(savedStaff("nurse-b").cookies);
    await other.rpc("rpm_read_notifications", { p_ids: mine });
    expect(await rows("nurse")).toEqual(mine);
    const nurse = dataClient(savedStaff("nurse").cookies);
    expect((await nurse.from("rpm_notifications").delete().eq("patient_id", first.id)).error).not.toBeNull();
    // Nobody changes a shift. Who may add and remove one is checked in on-call.spec.ts.
    const change = nurse.from("rpm_on_call_shifts").update({ ends_at: new Date().toISOString() });
    expect((await change.eq("staff_id", first.id)).error).not.toBeNull();

    await signInStaff(page, "nurse");
    expect((await page.request.post(NOTIFICATION_API.READ, { data: { ids: ["x"] } })).status()).toBe(400);
    await page.goto(NURSE_PATH.PATIENTS);
    await page.getByRole("button", { name: /^Notifications/ }).click();
    const panel = page.getByRole("dialog", { name: "Notifications" });
    await expect(panel.getByText(`Urgent alert: ${first.code}`)).toBeVisible();

    // A new one arrives without a reload.
    const second = await urgentPatient();
    await expect(page.getByRole("region", { name: "Urgent alerts" })).toBeVisible({ timeout: 30_000 });
    await expect(panel.getByText(`Urgent alert: ${second.code}`)).toBeVisible({ timeout: 30_000 });
    const row = panel.getByRole("listitem").filter({ hasText: second.code });
    await panel.getByRole("listitem").filter({ hasText: first.code }).getByRole("button", { name: "Mark as read" }).click();
    await expect(row.getByRole("button", { name: "Mark as read" })).toBeVisible();
    await row.getByRole("button", { name: "Mark as read" }).click();
    await expect(row.getByRole("button", { name: "Mark as read" })).toBeHidden();
    const [notice] = await withDatabase(
      (sql) => sql`SELECT read_at FROM rpm_notifications WHERE id = ${mine[0]}`,
    );
    expect(notice.read_at).not.toBeNull();
  } finally {
    await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ANY(${added})`);
  }
});

test("signed out, the notices endpoint refuses", async ({ request }) => {
  expect((await request.get(NOTIFICATION_API.LIST)).status()).toBe(401);
});
