import { request } from "@playwright/test";
import { dailySummary, linkRevoked, timeOn, type WatchEvent, type WatchValues } from "../src/simulator/events";
import { STAFF_ALERT_API } from "../src/utils/constant";
import { savedStaff, staffEmail, withDatabase } from "./auth";
import { addPatient, alerts, scenario as rolledBack, type Sql } from "./scenario";

/**
 * Each scenario states what must happen (FEAT-15 6). Most run in a transaction that is rolled back, so nothing
 * stays and the engine's own tick never sees them; the rules and escalation are called here as the tick calls
 * them. The two that need two people at once use a committed patient and remove it.
 */
type Outcome = Record<string, unknown>;

export type Scenario = {
  key: string;
  name: string;
  requirements: string[];
  /** The alert rules it tests (BR-95). */
  rules: string[];
  /** The expected result in words, for the results screen. */
  summary: string;
  expected: Outcome;
  run: (baseURL: string) => Promise<Outcome>;
};

const inRollback = async (run: (sql: Sql, id: string) => Promise<Outcome>) => {
  let outcome: Outcome = {};
  await rolledBack(async (sql, id) => {
    await sql`UPDATE rpm_patients SET is_simulated = true WHERE id = ${id}`;
    await sql`INSERT INTO rpm_watch_links (patient_id, linked, linked_at)
      VALUES (${id}, true, now() - interval '40 days')`;
    outcome = await run(sql, id);
  });
  return outcome;
};

const codeOf = async (sql: Sql, id: string) =>
  (await sql`SELECT code FROM rpm_patients WHERE id = ${id}`)[0].code as string;

/** Hands events to the one function the webhook stores them with, in the order given. */
async function deliver(sql: Sql, events: WatchEvent[]) {
  const rows = await sql`SELECT public.rpm_ingest_watch_event(e ->> 'event_id', e ->> 'type', e ->> 'user_id',
      e ->> 'data_source', (e ->> 'recorded_at')::timestamptz, coalesce(e -> 'data', '{}'::jsonb), e) AS result
    FROM jsonb_array_elements(${sql.json(events)}) e`;
  return rows.map((row) => row.result as string);
}

const USUAL = { resting_hr: 74, spo2_overnight: 95, breathing_rate: 15, sleep_minutes: 420 };

/** Daily events from `days` days ago to yesterday, the newest `changed` days with other values. */
const history = (code: string, days = 30, changed = 0, values: WatchValues = {}) =>
  Array.from({ length: days }, (_, index) => {
    const before = days - index;
    return dailySummary(code, before, before <= changed ? { ...USUAL, ...values } : USUAL);
  });

/** What the engine tick does for one patient. */
async function tick(sql: Sql, id: string) {
  await sql`SELECT private.evaluate_watch(${id})`;
  await sql`SELECT private.evaluate_baseline(${id})`;
  await sql`SELECT private.refresh_baselines(${id})`;
  await sql`SELECT private.add_tasks(${id})`;
}

const checkin = (sql: Sql, id: string, answers: { breathing?: string; fever?: boolean; spo2?: number } = {}) =>
  sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever, spo2)
    VALUES (${id}, ${answers.breathing ?? "same"}, false, false, ${answers.fever ?? false}, ${answers.spo2 ?? null})`;

const steps = async (sql: Sql, id: string) => {
  const rows = await sql`SELECT details ->> 'step' AS step FROM rpm_alert_events
    WHERE patient_id = ${id} AND kind = 'notified'`;
  return rows.map((row) => row.step as string);
};

/** Who is told, in order: each step with the first time it had been taken. */
async function inOrder(sql: Sql, id: string, times: [string, () => Promise<unknown>][]) {
  const told: string[] = [];
  for (const [label, run] of times) {
    await run();
    const fresh = (await steps(sql, id)).filter((step) => !told.some((entry) => entry.startsWith(`${step} `)));
    told.push(...fresh.sort().map((step) => `${step} at ${label}`));
  }
  return told;
}

/** The demo team's short steps, counted from when the alert became Urgent (BR-31, FEAT-04 14). */
const urgentSteps = (sql: Sql, id: string) =>
  inOrder(
    sql,
    id,
    [0, 59, 60, 179, 180].map((seconds) => [
      `${seconds}s`,
      () => sql`SELECT private.escalate(id, urgent_at + make_interval(secs => ${seconds}))
        FROM rpm_alerts WHERE patient_id = ${id} AND level = 'urgent'`,
    ]),
  );

/** A Review alert replayed as if it opened early on a Monday, so the result does not depend on today. */
async function reviewSteps(sql: Sql, id: string) {
  await sql`DELETE FROM rpm_alert_events WHERE patient_id = ${id} AND kind = 'notified'`;
  await sql`DELETE FROM rpm_notifications WHERE patient_id = ${id}`;
  await sql`UPDATE rpm_alerts SET opened_at = '2031-01-06T07:00:00+05:30' WHERE patient_id = ${id}`;
  return inOrder(
    sql,
    id,
    ["07:00", "09:00", "10:59", "11:00"].map((time) => [
      time,
      () => sql`SELECT private.escalate(id, ${`2031-01-06T${time}:00+05:30`}) FROM rpm_alerts WHERE patient_id = ${id}`,
    ]),
  );
}

const tasks = async (sql: Sql, id: string) =>
  (await sql`SELECT kind FROM rpm_tasks WHERE patient_id = ${id} AND closed_at IS NULL ORDER BY kind`).map(
    (row) => row.kind as string,
  );

const URGENT = ["urgent_nurse at 0s", "urgent_doctor at 60s", "urgent_on_call at 180s"];
const URGENT_WORDS = "nurse at once, doctor at 1 minute, on call at 3 minutes (demo team)";
const REVIEW = ["review_nurse at 09:00", "review_doctor at 11:00"];
const REVIEW_WORDS = "nurse in working hours, doctor at 11 am";

/** A watch rule on its own: the changed days arrive and the alert waits for working hours. */
const reviewScenario = (
  key: string,
  name: string,
  rule: string,
  requirements: string[],
  days: number,
  values: WatchValues,
): Scenario => ({
  key,
  name,
  requirements,
  rules: [rule],
  summary: `Review alert ${rule}; ${REVIEW_WORDS}.`,
  expected: { alerts: [`${rule} review open`], told: REVIEW },
  run: () =>
    inRollback(async (sql, id) => {
      await deliver(sql, history(await codeOf(sql, id), days, 2, values));
      await tick(sql, id);
      return { alerts: await alerts(sql, id), told: await reviewSteps(sql, id) };
    }),
});

/** A committed patient with one open Urgent alert, and two signed-in staff to act on it. */
async function twoStaff(
  baseURL: string,
  run: (alertId: string, post: (name: "nurse" | "doctor", path: string, data?: object) => Promise<number>) => Promise<Outcome>,
) {
  const patient = await withDatabase(async (sql) => {
    const id = await addPatient(sql);
    await sql`UPDATE rpm_patients SET is_simulated = true WHERE id = ${id}`;
    return id;
  });
  const contexts = await Promise.all(
    (["nurse", "doctor"] as const).map((name) =>
      request.newContext({ baseURL, storageState: { cookies: savedStaff(name).cookies, origins: [] } }),
    ),
  );
  try {
    const alertId = await withDatabase(async (sql) => {
      await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever)
        VALUES (${patient}, 'much_worse', false, false, false)`;
      return (await sql`SELECT id FROM rpm_alerts WHERE patient_id = ${patient}`)[0].id as string;
    });
    return await run(alertId, async (name, path, data) => {
      const context = contexts[name === "nurse" ? 0 : 1];
      return (await context.post(path, { data })).status();
    });
  } finally {
    await Promise.all(contexts.map((context) => context.dispose()));
    await withDatabase((sql) => sql`DELETE FROM rpm_patients WHERE id = ${patient}`);
  }
}

export const SCENARIOS: Scenario[] = [
  {
    key: "stable",
    name: "A stable patient",
    requirements: ["FEAT-15", "BR-11"],
    rules: [],
    summary: "No alert, no task, nobody told.",
    expected: { alerts: [], tasks: [], told: [] },
    run: () =>
      inRollback(async (sql, id) => {
        await deliver(sql, history(await codeOf(sql, id)));
        await checkin(sql, id);
        await tick(sql, id);
        return { alerts: await alerts(sql, id), tasks: await tasks(sql, id), told: await steps(sql, id) };
      }),
  },
  {
    key: "slow_flare_up",
    name: "A slow flare-up: Review, then Urgent after a much worse check-in",
    requirements: ["BR-07", "BR-19", "BR-24"],
    rules: ["baseline_resting_hr", "red_flag"],
    summary: `Review alert baseline_resting_hr, raised to Urgent by the check-in with no second alert; ${URGENT_WORDS}.`,
    expected: {
      before: ["baseline_resting_hr review open"],
      after: ["baseline_resting_hr urgent open"],
      told: URGENT,
    },
    run: () =>
      inRollback(async (sql, id) => {
        await deliver(sql, history(await codeOf(sql, id), 30, 3, { resting_hr: 92 }));
        await tick(sql, id);
        const before = await alerts(sql, id);
        // Whatever the Review alert has already sent today is not part of the Urgent order.
        await sql`DELETE FROM rpm_alert_events WHERE patient_id = ${id} AND kind = 'notified'`;
        await checkin(sql, id, { breathing: "much_worse" });
        return { before, after: await alerts(sql, id), told: await urgentSteps(sql, id) };
      }),
  },
  {
    key: "sudden_red_flag",
    name: "A sudden red flag",
    requirements: ["BR-07", "BR-31", "BR-61"],
    rules: ["red_flag"],
    summary: `Urgent alert red_flag; ${URGENT_WORDS}.`,
    expected: { alerts: ["red_flag urgent open"], told: URGENT },
    run: () =>
      inRollback(async (sql, id) => {
        await checkin(sql, id, { breathing: "much_worse" });
        return { alerts: await alerts(sql, id), told: await urgentSteps(sql, id) };
      }),
  },
  {
    key: "critical_spo2",
    name: "A critical SpO2 entered by the patient",
    requirements: ["BR-08"],
    rules: ["critical_spo2"],
    summary: `Urgent alert critical_spo2; ${URGENT_WORDS}.`,
    expected: { alerts: ["critical_spo2 urgent open"], told: URGENT },
    run: () =>
      inRollback(async (sql, id) => {
        await checkin(sql, id, { spo2: 85 });
        return { alerts: await alerts(sql, id), told: await urgentSteps(sql, id) };
      }),
  },
  {
    key: "one_bad_spo2_night",
    name: "One low SpO2 night does not alert",
    requirements: ["BR-11", "BR-12"],
    rules: ["watch_spo2", "baseline_spo2"],
    summary: "No alert.",
    expected: { alerts: [] },
    run: () =>
      inRollback(async (sql, id) => {
        await deliver(sql, history(await codeOf(sql, id), 30, 1, { spo2_overnight: 84 }));
        await tick(sql, id);
        return { alerts: await alerts(sql, id) };
      }),
  },
  reviewScenario("low_spo2", "Low overnight SpO2 two nights in a row", "watch_spo2", ["BR-10", "BR-35", "BR-36"], 5, {
    spo2_overnight: 86,
  }),
  {
    key: "low_spo2_with_symptom",
    name: "Low overnight SpO2 with a reported symptom",
    requirements: ["BR-09"],
    rules: ["watch_spo2", "baseline_spo2"],
    summary: `Urgent alert watch_spo2 and Review alert baseline_spo2; ${URGENT_WORDS}.`,
    expected: { alerts: ["baseline_spo2 review open", "watch_spo2 urgent open"], told: URGENT },
    run: () =>
      inRollback(async (sql, id) => {
        await checkin(sql, id, { fever: true });
        await deliver(sql, history(await codeOf(sql, id), 30, 2, { spo2_overnight: 86 }));
        await tick(sql, id);
        await sql`DELETE FROM rpm_alert_events WHERE patient_id = ${id} AND kind = 'notified' AND level = 'review'`;
        const told = (await urgentSteps(sql, id)).filter((step) => step.startsWith("urgent_"));
        return { alerts: await alerts(sql, id), told };
      }),
  },
  reviewScenario("high_resting_hr", "Resting heart rate above the limit", "watch_resting_hr", ["BR-10", "BR-12"], 5, {
    resting_hr: 108,
  }),
  reviewScenario("high_breathing_rate", "Breathing rate above the limit", "watch_breathing_rate", ["BR-10", "BR-12"], 5, {
    breathing_rate: 25,
  }),
  reviewScenario("spo2_below_usual", "SpO2 far below the patient's usual", "baseline_spo2", ["BR-25"], 30, {
    spo2_overnight: 91,
  }),
  reviewScenario("breathing_above_usual", "Breathing rate far above usual", "baseline_breathing_rate", ["BR-25"], 30, {
    breathing_rate: 20,
  }),
  reviewScenario("sleep_below_usual", "Sleep far shorter than usual", "baseline_sleep", ["BR-25"], 30, {
    sleep_minutes: 280,
  }),
  {
    key: "baseline_building",
    name: "A baseline still building",
    requirements: ["BR-23", "BR-24"],
    rules: ["baseline_resting_hr"],
    summary: "Eight days of history: no baseline and no baseline alert.",
    expected: { baselines: 0, alerts: [] },
    run: () =>
      inRollback(async (sql, id) => {
        await deliver(sql, history(await codeOf(sql, id), 8, 2, { resting_hr: 95 }));
        await tick(sql, id);
        const rows = await sql`SELECT 1 FROM rpm_baselines WHERE patient_id = ${id}`;
        return { baselines: rows.length, alerts: await alerts(sql, id) };
      }),
  },
  {
    key: "dead_battery",
    name: "A dead battery: nudge at 12 hours, task at 24 hours",
    requirements: ["BR-13", "BR-14", "BR-15"],
    rules: [],
    summary: "Nothing at 11 hours, one sync nudge at 13, a data-gap task at 25; no alert.",
    expected: { at11: [0, []], at13: [1, []], at25: [1, ["data_gap"]], alerts: [] },
    run: () =>
      inRollback(async (sql, id) => {
        await checkin(sql, id);
        const after = async (hours: number) => {
          await sql`UPDATE rpm_watch_links SET last_synced_at = now() - make_interval(hours => ${hours})
            WHERE patient_id = ${id}`;
          await tick(sql, id);
          const nudges = await sql`SELECT 1 FROM rpm_outbox WHERE patient_id = ${id} AND kind = 'sync_nudge'`;
          return [nudges.length, await tasks(sql, id)];
        };
        return { at11: await after(11), at13: await after(13), at25: await after(25), alerts: await alerts(sql, id) };
      }),
  },
  {
    key: "missed_checkins",
    name: "Missed check-ins",
    requirements: ["BR-17"],
    rules: [],
    summary: "A missed check-ins task, which closes at the next check-in; no alert.",
    expected: { missed: ["missed_checkins"], after: [], alerts: [] },
    run: () =>
      inRollback(async (sql, id) => {
        await deliver(sql, history(await codeOf(sql, id), 5));
        await sql`INSERT INTO rpm_checkins (patient_id, breathing, phlegm_changed, inhaler_more, fever, created_at)
          VALUES (${id}, 'same', false, false, false, ${timeOn(4, "09:00")})`;
        await tick(sql, id);
        const missed = await tasks(sql, id);
        await checkin(sql, id);
        await tick(sql, id);
        return { missed, after: await tasks(sql, id), alerts: await alerts(sql, id) };
      }),
  },
  {
    key: "duplicate_messages",
    name: "Duplicate messages count once",
    requirements: ["BR-02"],
    rules: [],
    summary: "The second copy of every message is refused as a duplicate.",
    expected: { first: ["stored"], second: ["duplicate"], days: 5 },
    run: () =>
      inRollback(async (sql, id) => {
        const events = history(await codeOf(sql, id), 5);
        const first = await deliver(sql, events);
        const second = await deliver(sql, events);
        const rows = await sql`SELECT 1 FROM rpm_watch_daily WHERE patient_id = ${id}`;
        return { first: [...new Set(first)], second: [...new Set(second)], days: rows.length };
      }),
  },
  {
    key: "late_data",
    name: "Late and out-of-order data lands on the day it was recorded",
    requirements: ["BR-03", "BR-97"],
    rules: ["watch_resting_hr"],
    summary: "Days sent newest first give the same Review alert, dated to when the readings were recorded.",
    expected: { alerts: ["watch_resting_hr review open"], window: [timeOn(3), timeOn(2)].map(Date.parse) },
    run: () =>
      inRollback(async (sql, id) => {
        const code = await codeOf(sql, id);
        for (const before of [1, 2, 3]) {
          const values = before === 1 ? USUAL : { ...USUAL, resting_hr: 110 };
          await deliver(sql, [dailySummary(code, before, values)]);
        }
        await tick(sql, id);
        const [row] = await sql`SELECT window_start, window_end FROM rpm_alerts WHERE patient_id = ${id}`;
        return {
          alerts: await alerts(sql, id),
          window: [row.window_start, row.window_end].map((time) => (time as Date).getTime()),
        };
      }),
  },
  {
    key: "revoked_link",
    name: "A revoked Garmin link shows Not linked",
    requirements: ["BR-04", "BR-103"],
    rules: [],
    summary: "The link is off, later data is ignored, and there is no data-gap task.",
    expected: { revoked: ["revoked"], later: ["ignored"], linked: false, tasks: [] },
    run: () =>
      inRollback(async (sql, id) => {
        const code = await codeOf(sql, id);
        await checkin(sql, id);
        const revoked = await deliver(sql, [linkRevoked(code, 1)]);
        const later = await deliver(sql, [dailySummary(code, 1, USUAL)]);
        await tick(sql, id);
        const [link] = await sql`SELECT linked FROM rpm_watch_links WHERE patient_id = ${id}`;
        return { revoked, later, linked: link.linked, tasks: await tasks(sql, id) };
      }),
  },
  {
    key: "two_acknowledgements",
    name: "Two acknowledgements at once",
    requirements: ["BR-48", "BR-49"],
    rules: ["red_flag"],
    summary: "One succeeds and owns the alert, the other is refused; one acknowledgement is recorded.",
    expected: { replies: [200, 409], recorded: 1 },
    run: (baseURL) =>
      twoStaff(baseURL, async (alertId, post) => {
        const replies = await Promise.all(
          (["nurse", "doctor"] as const).map((name) => post(name, STAFF_ALERT_API.acknowledge(alertId))),
        );
        const events = await withDatabase(
          (sql) => sql`SELECT 1 FROM rpm_alert_events WHERE alert_id = ${alertId} AND kind = 'acknowledged'`,
        );
        return { replies: replies.sort(), recorded: events.length };
      }),
  },
  {
    key: "handover",
    name: "A handover from the nurse to the doctor",
    requirements: ["BR-50", "BR-51"],
    rules: ["red_flag"],
    summary: "After the handover only the doctor can resolve.",
    expected: { replies: [200, 200, 403, 200], owner: staffEmail("doctor"), status: "resolved" },
    run: (baseURL) =>
      twoStaff(baseURL, async (alertId, post) => {
        const [doctor] = await withDatabase(
          (sql) => sql`SELECT id FROM rpm_staff WHERE email = ${staffEmail("doctor")}`,
        );
        const outcome = { outcome: "called_no_action" };
        const replies = [
          await post("nurse", STAFF_ALERT_API.acknowledge(alertId)),
          await post("nurse", STAFF_ALERT_API.handover(alertId), { staffId: doctor.id }),
          await post("nurse", STAFF_ALERT_API.resolve(alertId), outcome),
          await post("doctor", STAFF_ALERT_API.resolve(alertId), outcome),
        ];
        const [row] = await withDatabase(
          (sql) => sql`SELECT s.email, a.status::text FROM rpm_alerts a JOIN rpm_staff s ON s.id = a.owner_id
            WHERE a.id = ${alertId}`,
        );
        return { replies, owner: row.email, status: row.status };
      }),
  },
  {
    key: "night_on_call",
    name: "Escalation to on call at night",
    requirements: ["BR-31", "BR-41"],
    rules: ["red_flag"],
    summary: "An Urgent alert at 2 am on a Sunday reaches the doctor at 1 minute and on call at 3 minutes.",
    expected: { told: URGENT, onCall: true },
    run: () =>
      inRollback(async (sql, id) => {
        await checkin(sql, id, { breathing: "much_worse" });
        await sql`UPDATE rpm_alerts SET urgent_at = '2031-01-05T02:00:00+05:30' WHERE patient_id = ${id}`;
        const told = await urgentSteps(sql, id);
        const rows = await sql`SELECT 1 FROM rpm_notifications n JOIN rpm_on_call_shifts o ON o.staff_id = n.staff_id
          WHERE n.patient_id = ${id} AND n.step = 'urgent_on_call'`;
        return { told, onCall: rows.length > 0 };
      }),
  },
  {
    key: "real_team_timings",
    name: "A real care team never gets the short demo steps",
    requirements: ["BR-43", "BR-87"],
    rules: ["red_flag"],
    summary: "Doctor at 10 minutes, not 1; a simulated patient cannot be put in a real team.",
    expected: { simulatedRefused: true, told: ["urgent_nurse at 3m", "urgent_doctor at 10m"] },
    run: () =>
      inRollback(async (sql, id) => {
        const [team] = await sql`INSERT INTO rpm_care_teams (name) VALUES (${`real-${Date.now()}`}) RETURNING id`;
        for (const role of ["nurse", "doctor"]) {
          await sql`INSERT INTO rpm_staff (role, care_team_id, full_name, email, status)
            VALUES (${role}, ${team.id}, 'Test Person', ${`real-${Date.now()}-${role}@clinic.example`}, 'active')`;
        }
        const simulatedRefused = await sql
          .savepoint((save) => save`UPDATE rpm_patients SET care_team_id = ${team.id} WHERE id = ${id}`)
          .then(
            () => false,
            () => true,
          );
        await sql`UPDATE rpm_patients SET is_simulated = false, care_team_id = ${team.id} WHERE id = ${id}`;
        await checkin(sql, id, { breathing: "much_worse" });
        const told = await inOrder(
          sql,
          id,
          [3, 10].map((minutes) => [
            `${minutes}m`,
            () => sql`SELECT private.escalate(id, urgent_at + make_interval(mins => ${minutes}))
              FROM rpm_alerts WHERE patient_id = ${id}`,
          ]),
        );
        return { simulatedRefused, told };
      }),
  },
  {
    key: "simulated_left_out_of_metrics",
    name: "Simulated patients are left out of the response figures",
    requirements: ["BR-56"],
    rules: ["red_flag"],
    summary: "Resolving a simulated patient's alert changes no figure.",
    expected: { resolved: ["red_flag urgent resolved"], unchanged: true },
    run: () =>
      inRollback(async (sql, id) => {
        const figures = async () =>
          (await sql`SELECT public.rpm_team_metrics() AS metrics`)[0].metrics as Record<string, unknown>;
        const before = await figures();
        await checkin(sql, id, { breathing: "much_worse" });
        await sql`UPDATE rpm_alerts SET status = 'resolved', outcome = 'false_alarm', acknowledged_at = now(),
          resolved_at = now() WHERE patient_id = ${id}`;
        const after = await figures();
        return { resolved: await alerts(sql, id), unchanged: JSON.stringify(before) === JSON.stringify(after) };
      }),
  },
];
