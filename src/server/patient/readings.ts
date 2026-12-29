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

/** Days of earlier readings needed before a usual range is shown. */
const MIN_DAYS = 10;
const WINDOW = 14;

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

/**
 * Compares the latest reading with the lowest and highest of the days before it.
 * A display placeholder only: the clinical baseline rule is still to be signed off (OQ-08).
 */
export function compare(readings: DailyReading[], measure: Measure) {
  const values = readings.map((row) => row[measure]).filter((value): value is number => value !== null);
  const latest = values.at(-1) ?? null;
  const earlier = values.slice(0, -1).slice(-WINDOW);
  if (latest === null || earlier.length < MIN_DAYS) {
    return { values, latest, range: null, status: "unknown" as ReadingStatus };
  }
  const range = { low: Math.min(...earlier), high: Math.max(...earlier) };
  const status: ReadingStatus = latest < range.low || latest > range.high ? "outside" : "within";
  return { values, latest, range, status };
}
