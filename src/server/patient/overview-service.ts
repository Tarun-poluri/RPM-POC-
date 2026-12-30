import "server-only";
import type { CheckinDay, PatientHome, PatientProgress, PatientTrend, ReadingStatus } from "@/types/patient-type";
import { requirePatient, unwrap, type PatientContext } from "./context";
import { dayKey, daysAgo, formatDate, greeting } from "./dates";
import { getWatch } from "./profile-service";
import { compare, getReadings, type DailyReading, type Measure } from "./readings";

const PERIOD = 14;
const MEASURES: Measure[] = ["spo2_overnight", "resting_hr", "breathing_rate", "sleep_minutes"];

/** Check-ins grouped by day in India, keeping the worst answer of each day. */
async function checkinsByDay({ supabase, patient }: PatientContext, days: number) {
  const rows = unwrap(
    await supabase
      .from("rpm_checkins")
      .select("breathing, created_at")
      .eq("patient_id", patient.id)
      .gte("created_at", `${daysAgo(days - 1)}T00:00:00+05:30`),
  ) as { breathing: string; created_at: string }[];
  const map = new Map<string, "same" | "worse">();
  for (const row of rows) {
    const key = dayKey(new Date(row.created_at));
    map.set(key, row.breathing !== "same" || map.get(key) === "worse" ? "worse" : "same");
  }
  return map;
}

export async function getHome(): Promise<PatientHome> {
  const context = await requirePatient();
  const [checkins, readings, watch] = await Promise.all([
    checkinsByDay(context, 7),
    getReadings(context, PERIOD + 7),
    getWatch(context),
  ]);
  const statuses = MEASURES.map((measure) => compare(readings, measure).status);
  let overall: ReadingStatus = statuses.includes("outside") ? "outside" : "within";
  if (statuses.every((status) => status === "unknown")) {
    overall = "unknown";
  }

  return {
    fetchedAt: Date.now(),
    firstName: context.patient.full_name.split(" ")[0],
    greeting: greeting(),
    today: formatDate(new Date(), { weekday: "long", day: "numeric", month: "long" }),
    checkedInToday: checkins.has(daysAgo(0)),
    checkinDays: checkins.size,
    nightsWorn: readings.filter((row) => row.day >= daysAgo(7) && row.sleep_minutes !== null).length,
    readings: overall,
    clinicPhone: context.patient.rpm_care_teams?.clinic_phone ?? "",
    watch,
  };
}

const duration = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} m`;

const FORMATS: Record<Measure, { label: string; value: (v: number) => string; unit: string; low: string; high: string }> = {
  spo2_overnight: { label: "Overnight SpO2", value: (v) => `${v}%`, unit: "", low: "Lower than usual", high: "Higher than usual" },
  resting_hr: { label: "Resting heart rate", value: String, unit: " beats a minute", low: "Lower than usual", high: "Higher than usual" },
  breathing_rate: { label: "Breathing rate", value: String, unit: " breaths a minute", low: "Lower than usual", high: "Higher than usual" },
  sleep_minutes: { label: "Sleep last night", value: duration, unit: "", low: "Shorter than usual", high: "Longer than usual" },
};

/** Turns one measure into the sparkline and plain words shown to the patient. */
function toTrend(readings: DailyReading[], measure: Measure): PatientTrend | null {
  const { values, latest, range, status } = compare(readings, measure);
  if (latest === null) {
    return null;
  }
  const format = FORMATS[measure];
  const shown = values.slice(-PERIOD);
  const bounds = [...shown, ...(range ? [range.low, range.high] : [])];
  const min = Math.min(...bounds);
  const span = Math.max(...bounds) - min || 1;
  const toY = (value: number) => Math.round(52 - ((value - min) / span) * 44);
  const statusLabel =
    status === "within" ? "Within your usual range"
    : status === "unknown" ? "Not enough data yet"
    : latest < range!.low ? format.low : format.high;

  return {
    label: format.label,
    value: format.value(latest),
    usual: range ? `Usual ${format.value(range.low)} to ${format.value(range.high)}${format.unit}` : "",
    points: shown.map((value, i) => `${Math.round((i * 300) / Math.max(shown.length - 1, 1))},${toY(value)}`).join(" "),
    band: range ? { y: toY(range.high), height: Math.max(toY(range.low) - toY(range.high), 2) } : { y: 0, height: 0 },
    description: `${format.label}, last ${shown.length} days. ${statusLabel}.`,
    status,
    statusLabel,
  };
}

const average = (values: number[]) =>
  values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;

export async function getProgress(): Promise<PatientProgress> {
  const context = await requirePatient();
  const [checkins, readings] = await Promise.all([
    checkinsByDay(context, PERIOD),
    getReadings(context, PERIOD * 2),
  ]);
  const days: CheckinDay[] = Array.from({ length: PERIOD }, (_, index) => {
    const date = daysAgo(PERIOD - 1 - index);
    return { date, day: Number(date.slice(-2)), status: checkins.get(date) ?? "missed" };
  });
  const steps = (rows: DailyReading[]) => average(rows.flatMap((row) => (row.steps === null ? [] : [row.steps])));
  const current = steps(readings.filter((row) => row.day >= daysAgo(PERIOD)));
  const label = (key: string) => formatDate(new Date(`${key}T12:00:00+05:30`), { day: "numeric", month: "long" });

  return {
    fetchedAt: Date.now(),
    period: `${label(days[0].date)} to ${label(days[PERIOD - 1].date)}`,
    days,
    trends: MEASURES.map((measure) => toTrend(readings, measure)).filter((trend) => trend !== null),
    steps: current === null ? null : { average: current, previous: steps(readings.filter((row) => row.day < daysAgo(PERIOD))) },
  };
}
