import "server-only";
import type { StaffAlert, StaffTask } from "@/types/staff-patient-type";
import { labelOf } from "@/server/clinic/lookups";
import { taskText } from "@/server/clinic/settings";
import type { CareRules, Lookups } from "@/types/clinic-type";
import { ALERT_RULES, NO_DATA } from "@/utils/constant";
import { formatDuration } from "@/utils/format";
import { dayLabel, formatWhen } from "./context";

/** What the database stored as the reason: a check-in's answers, or a run of watch days. */
type Details = {
  limit: number;
  breathing?: string;
  phlegmChanged?: boolean;
  inhalerMore?: boolean;
  fever?: boolean;
  spo2?: number | null;
  byFamily?: boolean;
  direction?: "above" | "below";
  days?: number;
  readings?: { day: string; value: number }[];
  symptomAt?: string | null;
  /** Set only for a "far from baseline" alert. */
  median?: number;
  baselineDays?: string[];
};

export type AlertRow = {
  id: string;
  rule: string;
  level: StaffAlert["level"];
  status: StaffAlert["status"];
  threshold_version: number;
  threshold_source: "clinic" | "patient";
  details: Details;
  window_start: string;
  window_end: string;
  opened_at: string;
  outcome: string | null;
  owner: { full_name: string } | null;
  rpm_threshold_versions: { is_signed_off: boolean } | null;
  rpm_alert_events: { kind: string; created_at: string }[];
};

export type TaskRow = { id: string; kind: string; since: string };

const yesNo = (value?: boolean) => (value ? "yes" : "no");
const istDay = (value: string) => new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function checkinValues(details: Details, lookups: Lookups) {
  const breathing = labelOf(lookups.breathing, details.breathing, NO_DATA);
  return [
    `Breathing: ${breathing}`,
    `phlegm changed: ${yesNo(details.phlegmChanged)}`,
    `rescue inhaler more: ${yesNo(details.inhalerMore)}`,
    `fever: ${yesNo(details.fever)}`,
    details.spo2 ? `SpO2 ${details.spo2}% (critical below ${details.limit}%)` : "",
    details.byFamily ? "filled in by family member" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** What "their usual" was: worked out from their own days, or a doctor's starting value. */
function usualText(details: Details, show: (value: number) => string) {
  if (details.median === undefined) {
    return "";
  }
  return details.baselineDays!.length
    ? `usual ${show(details.median)} over ${details.baselineDays!.length} days`
    : `usual ${show(details.median)}, a doctor's starting value`;
}

function watchValues(rule: string, details: Details) {
  const unit = rule.endsWith("_spo2") ? "%" : "";
  const show = (value: number) => (rule === "baseline_sleep" ? formatDuration(value) : `${value}${unit}`);
  const readings = details.readings!.map((item) => `${dayLabel(item.day)}: ${show(item.value)}`).join(", ");
  return [
    `${details.direction === "below" ? "Below" : "Above"} ${show(details.limit)} for ${details.days} days or more`,
    usualText(details, show),
    readings,
    details.symptomAt ? "a symptom was also reported in a check-in" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function toAlert(row: AlertRow, lookups: Lookups): StaffAlert {
  const isWatch = !!row.details.readings;
  let source = row.threshold_source === "patient" ? "Limits set for this patient" : "Clinic default limits";
  if (row.details.median !== undefined) {
    source = `Patient's own baseline, ${row.threshold_source === "patient" ? "limits set for this patient" : "clinic default rule"}`;
  }
  const unsigned = row.rpm_threshold_versions?.is_signed_off ? "" : " · placeholders, not signed off";
  const raised = row.rpm_alert_events.filter((event) => event.kind === "raised").map((event) => event.created_at);
  return {
    id: row.id,
    level: row.level,
    status: row.status,
    rule: ALERT_RULES[row.rule] ?? row.rule,
    values: isWatch ? watchValues(row.rule, row.details) : checkinValues(row.details, lookups),
    window: isWatch
      ? `${dayLabel(istDay(row.window_start))} to ${dayLabel(istDay(row.window_end))}`
      : formatWhen(row.window_end),
    limits: `${source} v${row.threshold_version}${unsigned}`,
    openedAt: formatWhen(row.opened_at),
    raisedAt: raised.length ? formatWhen(raised.sort().at(-1)!) : null,
    owner: row.owner?.full_name ?? null,
    outcome: row.outcome ? labelOf(lookups.alert_outcome, row.outcome, row.outcome) : null,
  };
}

export const toTask = (row: TaskRow, rules: CareRules): StaffTask => ({
  id: row.id,
  label: taskText(row.kind, rules),
  since: dayLabel(row.since),
});
