import "server-only";
import { requireClinician } from "@/server/staff/context";
import type { BaselineMeasure, ExclusionInput, PatientBaseline } from "@/types/staff-patient-type";
import { readCareRules } from "@/server/clinic/settings";
import { daysAgo } from "@/server/patient/dates";
import { BASELINE, BASELINE_MEASURES } from "@/utils/constant";
import { formatDuration } from "@/utils/format";
import { careData, dayLabel, patientId, validDays, type DayRow } from "./context";

type Client = Awaited<ReturnType<typeof requireClinician>>["supabase"];
type Measure = (typeof BASELINE_MEASURES)[number];
type BaselineRow = {
  measure: string;
  median: number;
  low: number;
  high: number;
  source_days: string[];
  frozen_since: string | null;
};

const format = (measure: Measure, value: number) =>
  measure.key === "sleep_minutes" ? formatDuration(value) : `${value}${measure.unit}`;

/** The last days of one measurement, drawn over its usual range when it has one. */
function toChart(measure: Measure, rows: DayRow[], baseline?: BaselineRow): BaselineMeasure["chart"] {
  const values = rows.flatMap((row) => (row[measure.key] === null ? [] : [row[measure.key]!]));
  if (!values.length) {
    return null;
  }
  // A value below nought is not a reading, however wide the spread is.
  const range = baseline ? { low: Math.max(baseline.low, 0), high: baseline.high } : null;
  const bounds = [...values, ...(range ? [range.low, range.high] : [])];
  const min = Math.min(...bounds);
  const span = Math.max(...bounds) - min || 1;
  const toY = (value: number) => Math.round(52 - ((value - min) / span) * 44);
  return {
    points: values.map((value, i) => `${Math.round((i * 300) / Math.max(values.length - 1, 1))},${toY(value)}`).join(" "),
    band: range ? { y: toY(range.high), height: Math.max(toY(range.low) - toY(range.high), 2) } : { y: 0, height: 0 },
    description: `${measure.label}, last ${values.length} days with data: ${values
      .map((value) => format(measure, value))
      .join(", ")}.`,
  };
}

/** The baselines the database has worked out, and the days left out of them. Row-level security applies. */
export async function readBaseline(supabase: Client, id: string): Promise<PatientBaseline> {
  const rules = await readCareRules(supabase);
  const [days, baselines, excluded] = await Promise.all([
    supabase
      .from("rpm_watch_daily")
      .select("day, resting_hr, spo2_overnight, breathing_rate, sleep_minutes")
      .eq("patient_id", id)
      .gte("day", daysAgo(rules.windowDays))
      .order("day"),
    supabase.from("rpm_baselines").select("measure, median, low, high, source_days, frozen_since").eq("patient_id", id),
    supabase
      .from("rpm_baseline_exclusions")
      .select("day, reason")
      .eq("patient_id", id)
      .order("day", { ascending: false })
      .limit(BASELINE.EXCLUDED_LIST_LIMIT),
  ]);
  const rows = careData(days) as DayRow[];
  const stored = careData(baselines) as BaselineRow[];

  return {
    patientId: id,
    fetchedAt: Date.now(),
    today: daysAgo(0),
    isActive: stored.length > 0,
    validDays: validDays(rows, rules.windowDays),
    windowDays: rules.windowDays,
    minDays: rules.minDays,
    measures: BASELINE_MEASURES.map((measure) => {
      const baseline = stored.find((row) => row.measure === measure.key);
      return {
        key: measure.key,
        label: measure.label,
        isActive: !!baseline,
        validDays: validDays(
          rows.map((row) => ({ ...blank(row.day), [measure.key]: row[measure.key] })),
          rules.windowDays,
        ),
        windowDays: rules.windowDays,
        usual: baseline
          ? `Usual ${format(measure, Math.max(baseline.low, 0))} to ${format(measure, baseline.high)}, middle ${format(measure, baseline.median)}${baseline.source_days.length ? "" : " · from a doctor's starting value"}`
          : "",
        frozenSince: baseline?.frozen_since ? dayLabel(baseline.frozen_since) : null,
        chart: toChart(measure, rows, baseline),
      };
    }),
    excluded: (careData(excluded) as { day: string; reason: string }[]).map((row) => ({
      label: dayLabel(row.day),
      value: row.reason,
    })),
  };
}

const blank = (day: string): DayRow => ({
  day,
  resting_hr: null,
  spo2_overnight: null,
  breathing_rate: null,
  sleep_minutes: null,
});

/** The database checks the care team, records who did it and works the baselines out again. */
export async function excludeBaselineDays(rawId: string, input: ExclusionInput): Promise<PatientBaseline> {
  const id = patientId(rawId);
  const { supabase } = await requireClinician();
  careData(
    await supabase.rpc("rpm_exclude_baseline_days", {
      p_patient_id: id,
      p_from: input.from,
      p_to: input.to,
      p_reason: input.reason,
    }),
  );
  return readBaseline(supabase, id);
}
