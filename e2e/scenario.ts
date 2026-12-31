import type postgres from "postgres";
import { staffEmail, withDatabase } from "./auth";

/** Invented patients and readings for the rule tests. */
export type Sql = postgres.TransactionSql;

const ROLLBACK = new Error("rollback");

/** Adds an invented, set-up patient inside a transaction that is always rolled back. */
export async function scenario(run: (sql: Sql, id: string) => Promise<void>) {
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

/** In the test nurse's care team. Outside `scenario`, delete the row when done. */
export async function addPatient(sql: postgres.Sql | Sql) {
  const tag = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const [row] = await sql`INSERT INTO rpm_patients (care_team_id, code, email, full_name, onboarded_at)
    SELECT care_team_id, ${`T-${tag}`}, ${`t-${tag}@patients.example`}, 'Test Alert Patient', now() - interval '30 days'
    FROM rpm_staff WHERE email = ${staffEmail("nurse")} RETURNING id`;
  return row.id as string;
}

type Column = "spo2_overnight" | "resting_hr" | "breathing_rate" | "sleep_minutes";

/** YYYY-MM-DD in India, a number of days before today. */
export const dayBefore = (before: number) =>
  new Date(Date.now() - before * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** One watch value on each of the days, given as days before today in India. */
export async function watch(sql: postgres.Sql | Sql, id: string, column: Column, value: number, daysBefore: number[]) {
  for (const before of daysBefore) {
    await sql`INSERT INTO rpm_watch_daily ${sql({ patient_id: id, day: dayBefore(before), [column]: value })}
      ON CONFLICT (patient_id, day) DO UPDATE SET ${sql({ [column]: value })}`;
  }
}

export async function alerts(sql: postgres.Sql | Sql, id: string) {
  const rows = await sql`SELECT rule, level::text, status::text, threshold_source FROM rpm_alerts
    WHERE patient_id = ${id} ORDER BY rule, opened_at, status`;
  return rows.map((row) => `${row.rule} ${row.level} ${row.status}`);
}
