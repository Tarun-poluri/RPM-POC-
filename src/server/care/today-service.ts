import "server-only";
import { readLookups } from "@/server/clinic/lookups";
import { readCareRules, readSettings, shortTime, workingDaysText } from "@/server/clinic/settings";
import { formatDate, dayKey } from "@/server/patient/dates";
import { requireClinician } from "@/server/staff/context";
import type { TodayData, TodayMetrics } from "@/types/today-type";
import { ALERT_RULES } from "@/utils/constant";
import { toAlert, toTask, type AlertRow, type TaskRow } from "./alerts";
import { ageOn, careData, formatWhen, one } from "./context";

type PatientRow = { code: string; full_name: string; date_of_birth: string | null; email: string | null };
type OpenAlert = AlertRow & { owner_id: string | null; rpm_patients: PatientRow };
type OpenTask = TaskRow & { patient_id: string; rpm_patients: PatientRow };
type Link = { linked: boolean; last_synced_at: string | null };
type MonitoredRow = PatientRow & { id: string; rpm_watch_links: Link | Link[] | null };

const PATIENT = "rpm_patients(code, full_name, date_of_birth, email)";
const LEVEL_ORDER = { urgent: 0, review: 1 };

const meta = (patient: PatientRow) => {
  const age = ageOn(patient.date_of_birth);
  return age === null ? patient.code : `${patient.code} · ${age} y`;
};

/** The care team's open work and response figures. Row-level security picks the rows. */
export async function getToday(): Promise<TodayData> {
  const { supabase, member, careTeamId } = await requireClinician();
  const [lookups, rules, settings] = await Promise.all([
    readLookups(supabase),
    readCareRules(supabase),
    readSettings(supabase),
  ]);
  const [team, alerts, tasks, monitored, resolved, metrics] = await Promise.all([
    supabase.from("rpm_care_teams").select("name").eq("id", careTeamId).single(),
    supabase
      .from("rpm_alerts")
      .select(
        `id, rule, level, status, threshold_version, threshold_source, details, window_start, window_end,
         opened_at, outcome, owner_id, owner:rpm_staff!owner_id(full_name), rpm_threshold_versions(is_signed_off),
         rpm_alert_events(kind, created_at), ${PATIENT}`,
      )
      .neq("status", "resolved")
      // "urgent" sorts after "review" in the database's enum, so this puts Urgent first.
      .order("level", { ascending: false })
      .order("opened_at"),
    supabase.from("rpm_tasks").select(`id, kind, since, patient_id, ${PATIENT}`).is("closed_at", null).order("since"),
    supabase
      .from("rpm_patients")
      .select("id, code, full_name, date_of_birth, email, rpm_watch_links(linked, last_synced_at)")
      .not("onboarded_at", "is", null)
      .order("code"),
    supabase
      .from("rpm_alerts")
      .select("id", { count: "exact", head: true })
      .eq("status", "resolved")
      .gte("resolved_at", `${dayKey(new Date())}T00:00:00+05:30`),
    supabase.rpc("rpm_team_metrics"),
  ]);
  const patients = careData(monitored) as unknown as MonitoredRow[];
  careData(resolved);
  const figures = careData(metrics) as TodayMetrics;
  const now = new Date();

  return {
    fetchedAt: now.getTime(),
    updatedAt: formatWhen(now.toISOString()),
    date: formatDate(now, { weekday: "long", day: "numeric", month: "long" }),
    teamName: careData(team)!.name,
    workingHours: `working hours ${shortTime(settings.workingStarts)}–${shortTime(settings.workingEnds)}, ${workingDaysText(settings.workingDays)}`,
    alerts: (careData(alerts) as unknown as OpenAlert[])
      .map((row) => {
        const alert = toAlert(row, lookups);
        return {
          id: alert.id,
          level: alert.level,
          status: alert.status as "open" | "acknowledged",
          name: row.rpm_patients.full_name,
          meta: meta(row.rpm_patients),
          rule: alert.rule,
          values: alert.values,
          openedAt: alert.openedAt,
          raisedAt: alert.raisedAt,
          owner: alert.owner,
          isMine: row.owner_id === member.id,
        };
      })
      // Stable, so the oldest stays first within a level and status.
      .sort(
        (a, b) =>
          LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] ||
          Number(a.status === "acknowledged") - Number(b.status === "acknowledged"),
      ),
    tasks: (careData(tasks) as unknown as OpenTask[]).map((row) => {
      const task = toTask(row, rules);
      return {
        id: task.id,
        patientId: row.patient_id,
        name: row.rpm_patients.full_name,
        meta: meta(row.rpm_patients),
        email: row.rpm_patients.email ?? "",
        label: task.label,
        since: task.since,
      };
    }),
    unlinked: patients.flatMap((row) => {
      const link = one(row.rpm_watch_links);
      if (link?.linked) {
        return [];
      }
      return [
        {
          patientId: row.id,
          name: row.full_name,
          meta: meta(row),
          email: row.email ?? "",
          lastWatchData: link?.last_synced_at ? formatWhen(link.last_synced_at) : null,
        },
      ];
    }),
    monitored: patients.length,
    resolvedToday: resolved.count ?? 0,
    metrics: {
      ...figures,
      rules: figures.rules.map((row) => ({ ...row, label: ALERT_RULES[row.rule] ?? row.rule })),
      targets: {
        ackMinutes: settings.ackTargetMinutes,
        ackPercent: settings.ackTargetPercent,
        falseAlarmPercent: settings.falseAlarmTargetPercent,
      },
    },
  };
}
