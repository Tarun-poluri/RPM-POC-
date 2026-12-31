import "server-only";
import type { ReadingStatus } from "@/types/patient-type";
import { daysAgo } from "./dates";
import { unwrap, type PatientContext } from "./context";

export interface DailyReading {
  day: string;
  resting_hr: number | null;
  spo2_overnight: number | null;
  breathing_rate: number | null;
  sleep_minutes: number | null;
  steps: number | null;
}

export type Measure = "resting_hr" | "spo2_overnight" | "breathing_rate" | "sleep_minutes";

/** A usual range the database has worked out and stored (`rpm_baselines`). */
export type Baseline = { measure: string; low: number; high: number };

/** The last `days` days of readings, oldest first. */
export async function getReadings({ supabase, patient }: PatientContext, days: number) {
  return unwrap(
    await supabase
      .from("rpm_watch_daily")
      .select("day, resting_hr, spo2_overnight, breathing_rate, sleep_minutes, steps")
      .eq("patient_id", patient.id)
      .gte("day", daysAgo(days))
      .order("day"),
  ) as DailyReading[];
}

/** The patient's own baselines, the same rows their care team sees. */
export async function getBaselines({ supabase, patient }: PatientContext) {
  return unwrap(
    await supabase.from("rpm_baselines").select("measure, low, high").eq("patient_id", patient.id),
  ) as Baseline[];
}

/** The latest reading against the stored usual range. With either missing there is nothing to say. */
export function compare(readings: DailyReading[], measure: Measure, baselines: Baseline[]) {
  const values = readings.map((row) => row[measure]).filter((value): value is number => value !== null);
  const latest = values.at(-1) ?? null;
  const stored = baselines.find((row) => row.measure === measure);
  // A value below nought is not a reading, however wide the spread is.
  const range = stored ? { low: Math.max(Number(stored.low), 0), high: Number(stored.high) } : null;
  let status: ReadingStatus = "unknown";
  if (latest !== null && range) {
    status = latest < range.low || latest > range.high ? "outside" : "within";
  }
  return { values, latest, range, status };
}
