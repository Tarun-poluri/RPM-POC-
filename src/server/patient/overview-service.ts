import "server-only";
import type { CheckinDay, PatientHome, PatientProgress, PatientTrend, ReadingStatus } from "@/types/patient-type";
import { requirePatient, unwrap, type PatientContext } from "./context";
import { NO_DATA } from "@/utils/constant";
import { formatDuration } from "@/utils/format";
import { dayKey, daysAgo, formatDate, greeting } from "./dates";
import { getWatch } from "./profile-service";
import { compare, getBaselines, getReadings, type Baseline, type DailyReading, type Measure } from "./readings";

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
  const [checkins, readings, baselines, watch] = await Promise.all([
    checkinsByDay(context, 7),
    getReadings(context, PERIOD),
    getBaselines(context),
    getWatch(context),
  ]);
  const statuses = MEASURES.map((measure) => compare(readings, measure, baselines).status);
  const week = readings.filter((row) => row.day >= daysAgo(7));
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
    // Null with no watch data at all: that is not the same as nights without the watch.
    nightsWorn: week.length ? week.filter((row) => row.sleep_minutes !== null).length : null,
    readings: overall,
    clinicEmail: context.patient.rpm_care_teams?.clinic_email ?? "",
    watch,
  };
}

const FORMATS: Record<Measure, { label: string; value: (v: number) => string; unit: string; low: string; high: string }> = {
  spo2_overnight: { label: "Overnight SpO2", value: (v) => `${v}%`, unit: "", low: "Lower than usual", high: "Higher than usual" },
  resting_hr: { label: "Resting heart rate", value: String, unit: " beats a minute", low: "Lower than usual", high: "Higher than usual" },
  breathing_rate: { label: "Breathing rate", value: String, unit: " breaths a minute", low: "Lower than usual", high: "Higher than usual" },
  sleep_minutes: { label: "Sleep last night", value: formatDuration, unit: "", low: "Shorter than usual", high: "Longer than usual" },
};

/** Turns one measure into the sparkline and plain words shown to the patient. */
function toTrend(readings: DailyReading[], measure: Measure, baselines: Baseline[]): PatientTrend {
  const { values, latest, range, status } = compare(readings, measure, baselines);
  const format = FORMATS[measure];
  if (latest === null) {
    return { label: format.label, value: NO_DATA, usual: "", chart: null, status, statusLabel: "" };
  }
  const shown = values.slice(-PERIOD);
  const bounds = [...shown, ...(range ? [range.low, range.high] : [])];
  const min = Math.min(...bounds);
  const span = Math.max(...bounds) - min || 1;
  const toY = (value: number) => Math.round(52 - ((value - min) / span) * 44);
  const statusLabel =
    status === "within" ? "Within your usual range"
    : status === "unknown" ? NO_DATA
    : latest < range!.low ? format.low : format.high;

  return {
    label: format.label,
    value: format.value(latest),
    usual: range
      ? `Usual ${format.value(range.low)} to ${format.value(range.high)}${format.unit}`
      : `Usual range: ${NO_DATA}`,
    chart: {
      points: shown.map((value, i) => `${Math.round((i * 300) / Math.max(shown.length - 1, 1))},${toY(value)}`).join(" "),
      band: range ? { y: toY(range.high), height: Math.max(toY(range.low) - toY(range.high), 2) } : { y: 0, height: 0 },
      description: `${format.label}, last ${shown.length} days with data.${range ? ` ${statusLabel}.` : ""}`,
    },
    status,
    statusLabel,
  };
}

const average = (values: number[]) =>
  values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;

export async function getProgress(): Promise<PatientProgress> {
  const context = await requirePatient();
  const [checkins, readings, baselines] = await Promise.all([
    checkinsByDay(context, PERIOD),
    getReadings(context, PERIOD * 2),
    getBaselines(context),
  ]);
  const days: CheckinDay[] = Array.from({ length: PERIOD }, (_, index) => {
    const date = daysAgo(PERIOD - 1 - index);
    return { date, day: Number(date.slice(-2)), status: checkins.get(date) ?? "missed" };
  });
  const steps = (rows: DailyReading[]) => average(rows.flatMap((row) => (row.steps === null ? [] : [row.steps])));
  const recent = readings.filter((row) => row.day >= daysAgo(PERIOD));
  const current = steps(recent);
  const label = (key: string) => formatDate(new Date(`${key}T12:00:00+05:30`), { day: "numeric", month: "long" });

  return {
    fetchedAt: Date.now(),
    period: `${label(days[0].date)} to ${label(days[PERIOD - 1].date)}`,
    days,
    trends: MEASURES.map((measure) => toTrend(recent, measure, baselines)),
    steps: current === null ? null : { average: current, previous: steps(readings.filter((row) => row.day < daysAgo(PERIOD))) },
  };
}
