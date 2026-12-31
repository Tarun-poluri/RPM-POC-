import "server-only";
import { AppError } from "@/server/errors/app-error";
import { activeValues, labelOf, readLookups } from "@/server/clinic/lookups";
import { readCareRules } from "@/server/clinic/settings";
import { writeAudit } from "@/server/staff/audit";
import { requireClinician } from "@/server/staff/context";
import type {
  CreatedPatient,
  NewPatientInput,
  NewPatientOptions,
  PatientDetail,
  PatientList,
} from "@/types/staff-patient-type";
import { ALERT_LIST_LIMIT, ALERT_RULES, NO_DATA } from "@/utils/constant";
import { formatDuration } from "@/utils/format";
import { toAlert, toTask, type AlertRow, type TaskRow } from "./alerts";
import { readBaseline } from "./baseline-service";
import { NOT_FOUND, ageOn, careData, dayLabel, formatWhen, patientId, validDays, one } from "./context";

const DAY_COLUMNS = "day, resting_hr, spo2_overnight, breathing_rate, sleep_minutes, steps";

type LinkRow = { linked: boolean; last_synced_at: string | null };

/** When watch data last arrived. Days stored some other way only have their date. */
const lastData = (link: LinkRow | null, days: WatchRow[]) => {
  if (link?.last_synced_at) {
    return formatWhen(link.last_synced_at);
  }
  return days[0] ? dayLabel(days[0].day) : null;
};

type CheckinRow = {
  id: string;
  created_at: string;
  breathing: string;
  phlegm_changed: boolean;
  inhaler_more: boolean;
  fever: boolean;
  spo2: number | null;
  by_family: boolean;
  note: string | null;
};
type WatchRow = {
  day: string;
  resting_hr: number | null;
  spo2_overnight: number | null;
  breathing_rate: number | null;
  sleep_minutes: number | null;
  steps: number | null;
};

/** The care team's patients, with when each was last heard from. Row-level security picks them. */
export async function listPatients(): Promise<PatientList> {
  const { supabase, careTeamId } = await requireClinician();
  const [lookups, rules] = await Promise.all([readLookups(supabase), readCareRules(supabase)]);
  const [team, patients] = await Promise.all([
    supabase.from("rpm_care_teams").select("name").eq("id", careTeamId).single(),
    supabase
      .from("rpm_patients")
      .select(
        `id, code, full_name, date_of_birth, onboarded_at, rpm_watch_links(linked, last_synced_at),
         rpm_checkins(created_at, breathing), rpm_watch_daily(${DAY_COLUMNS}), rpm_baselines(measure)`,
      )
      .order("code")
      .order("created_at", { referencedTable: "rpm_checkins", ascending: false })
      .limit(1, { referencedTable: "rpm_checkins" })
      .order("day", { referencedTable: "rpm_watch_daily", ascending: false })
      .limit(rules.windowDays, { referencedTable: "rpm_watch_daily" }),
  ]);

  return {
    teamName: careData(team)!.name,
    windowDays: rules.windowDays,
    minDays: rules.minDays,
    patients: careData(patients)!.map((row) => {
      const checkin = row.rpm_checkins[0] as { created_at: string; breathing: string } | undefined;
      const days = row.rpm_watch_daily as WatchRow[];
      const link = one<LinkRow>(row.rpm_watch_links);
      return {
        id: row.id,
        code: row.code,
        name: row.full_name,
        age: ageOn(row.date_of_birth),
        lastCheckin: checkin ? formatWhen(checkin.created_at) : null,
        checkinNote:
          checkin && checkin.breathing !== "same" ? `Breathing: ${labelOf(lookups.breathing, checkin.breathing)}` : "",
        lastWatchData: lastData(link, days),
        isLinked: link?.linked ?? false,
        validDays: validDays(days, rules.windowDays),
        isBaselineActive: row.rpm_baselines.length > 0,
        isSettingUp: !row.onboarded_at,
      };
    }),
  };
}

/** Which limits apply to this patient (BR-65). */
const limitsLabel = (own: { rule: string }[]) =>
  own.length
    ? `Limits set for this patient: ${own.map((item) => ALERT_RULES[item.rule] ?? item.rule).join(", ")}. Clinic defaults for the rest.`
    : "Clinic default limits";

/** Everything the patient page shows. Opening it is recorded (BR-85). */
export async function getPatient(rawId: string): Promise<PatientDetail> {
  const id = patientId(rawId);
  const { supabase } = await requireClinician();
  const [lookups, rules] = await Promise.all([readLookups(supabase), readCareRules(supabase)]);
  const patient = careData(
    await supabase
      .from("rpm_patients")
      .select(
        `id, code, full_name, date_of_birth, gender, city, email, reminder_time, watch_loan, onboarded_at,
         doctor:rpm_staff!doctor_id(full_name), rpm_care_teams(name), rpm_watch_links(linked, last_synced_at),
         rpm_family_members(name, relationship, email),
         rpm_health_profiles(breathlessness, conditions, oxygen, smoking, updated_at),
         rpm_medicines(id, name, schedule, created_at),
         rpm_checkins(id, created_at, breathing, phlegm_changed, inhaler_more, fever, spo2, by_family, note),
         rpm_watch_daily(${DAY_COLUMNS}),
         rpm_alerts(id, rule, level, status, threshold_version, threshold_source, details, window_start, window_end,
           opened_at, outcome, owner:rpm_staff!owner_id(full_name), rpm_threshold_versions(is_signed_off),
           rpm_alert_events(kind, created_at)),
         rpm_tasks(id, kind, since), rpm_patient_thresholds(rule)`,
      )
      .eq("id", id)
      .order("created_at", { referencedTable: "rpm_medicines" })
      .order("created_at", { referencedTable: "rpm_checkins", ascending: false })
      .limit(rules.windowDays, { referencedTable: "rpm_checkins" })
      .order("day", { referencedTable: "rpm_watch_daily", ascending: false })
      .limit(rules.windowDays, { referencedTable: "rpm_watch_daily" })
      .order("opened_at", { referencedTable: "rpm_alerts", ascending: false })
      .limit(ALERT_LIST_LIMIT, { referencedTable: "rpm_alerts" })
      .is("rpm_tasks.closed_at", null)
      .order("since", { referencedTable: "rpm_tasks" })
      .maybeSingle(),
  );
  if (!patient) {
    throw new AppError(404, NOT_FOUND);
  }
  await writeAudit(supabase, "Opened patient page", patient.code);
  const canEditEmail = careData(await supabase.rpc("rpm_email_editable", { p_patient_id: id })) as boolean;

  const doctor = one<{ full_name: string }>(patient.doctor);
  const team = one<{ name: string }>(patient.rpm_care_teams);
  const family = one<{ name: string; relationship: string; email: string | null }>(patient.rpm_family_members);
  const health = one<{
    breathlessness: number;
    conditions: string[];
    oxygen: string;
    smoking: string;
    updated_at: string;
  }>(patient.rpm_health_profiles);
  const age = ageOn(patient.date_of_birth);
  const days = patient.rpm_watch_daily as WatchRow[];
  const link = one<LinkRow>(patient.rpm_watch_links);
  const yesNo = (value: boolean) => (value ? "yes" : "no");
  const show = (value: number | null, unit = "") => (value === null ? "–" : `${value}${unit}`);

  return {
    id: patient.id,
    code: patient.code,
    name: patient.full_name,
    summary: [patient.code, age === null ? "" : `${age} y`, team?.name].filter(Boolean).join(" · "),
    email: patient.email ?? "",
    canEditEmail,
    isSettingUp: !patient.onboarded_at,
    isLinked: link?.linked ?? false,
    lastWatchData: lastData(link, days),
    baseline: await readBaseline(supabase, id),
    limits: limitsLabel(patient.rpm_patient_thresholds as { rule: string }[]),
    alerts: (patient.rpm_alerts as unknown as AlertRow[]).map((row) => toAlert(row, lookups)),
    tasks: (patient.rpm_tasks as TaskRow[]).map((row) => toTask(row, rules)),
    details: [
      { label: "Date of birth", value: patient.date_of_birth ? dayLabel(patient.date_of_birth) + " " + patient.date_of_birth.slice(0, 4) : "Not entered" },
      { label: "Gender", value: labelOf(lookups.gender, patient.gender) },
      { label: "City or town", value: patient.city || "Not entered" },
      { label: "Email", value: patient.email || "Not entered" },
      { label: "Reminder time", value: labelOf(lookups.reminder_time, patient.reminder_time.slice(0, 5)) },
      { label: "Doctor", value: doctor?.full_name ?? "Not assigned" },
      { label: "Watch on loan", value: patient.watch_loan || "Not entered" },
      {
        label: "Family member",
        value: family
          ? [`${family.name} (${family.relationship})`, family.email].filter(Boolean).join(" · ")
          : "Not added",
      },
    ],
    health: health
      ? [
          { label: "Gets breathless", value: labelOf(lookups.breathlessness, String(health.breathlessness)) },
          { label: "Other conditions", value: health.conditions.join(", ") },
          { label: "Oxygen at home", value: labelOf(lookups.oxygen, health.oxygen) },
          { label: "Smoking", value: labelOf(lookups.smoking, health.smoking) },
          { label: "Last changed", value: formatWhen(health.updated_at) },
        ]
      : [],
    medicines: (patient.rpm_medicines as { name: string; schedule: string }[]).map((item) => ({
      label: item.name,
      value: item.schedule,
    })),
    checkins: (patient.rpm_checkins as CheckinRow[]).map((row) => ({
      id: row.id,
      at: formatWhen(row.created_at),
      answers: [
        `Breathing: ${labelOf(lookups.breathing, row.breathing, NO_DATA)}`,
        `phlegm changed: ${yesNo(row.phlegm_changed)}`,
        `rescue inhaler more: ${yesNo(row.inhaler_more)}`,
        `fever: ${yesNo(row.fever)}`,
      ].join(" · "),
      spo2: row.spo2,
      byFamily: row.by_family,
      note: row.note ?? "",
    })),
    watchDays: days.map((row) => ({
      day: dayLabel(row.day),
      spo2: show(row.spo2_overnight, "%"),
      restingHr: show(row.resting_hr),
      breathingRate: show(row.breathing_rate),
      sleep: row.sleep_minutes === null ? "–" : formatDuration(row.sleep_minutes),
      steps: show(row.steps),
    })),
  };
}

export async function getNewPatientOptions(): Promise<NewPatientOptions> {
  const { supabase, careTeamId } = await requireClinician();
  const lookups = await readLookups(supabase);
  const [team, doctors] = await Promise.all([
    supabase.from("rpm_care_teams").select("name").eq("id", careTeamId).single(),
    supabase
      .from("rpm_staff")
      .select("id, full_name")
      .eq("care_team_id", careTeamId)
      .eq("role", "doctor")
      .eq("status", "active")
      .order("full_name"),
  ]);
  return {
    careTeam: careData(team)!.name,
    doctors: careData(doctors)!.map((row) => ({ id: row.id, name: row.full_name })),
    reminderTimes: lookups.reminder_time.filter((option) => option.isActive),
  };
}

/** The reminder times a new patient may be given, for the endpoint's check. */
export async function reminderTimes() {
  const { supabase } = await requireClinician();
  return activeValues((await readLookups(supabase)).reminder_time);
}

/** Only while the patient has no login; the database checks that and records the change. */
export async function setPatientEmail(rawId: string, email: string): Promise<PatientDetail> {
  const id = patientId(rawId);
  const { supabase } = await requireClinician();
  careData(await supabase.rpc("rpm_set_patient_email", { p_patient_id: id, p_email: email }));
  return getPatient(id);
}

/** The database assigns the code unless staff gave one, records the sign-up link and writes the audit row in one step. */
export async function addPatient(input: NewPatientInput): Promise<CreatedPatient> {
  const { supabase } = await requireClinician();
  const id = careData(
    await supabase.rpc("rpm_add_patient", {
      p_full_name: input.name,
      p_email: input.email,
      p_date_of_birth: input.dateOfBirth,
      p_reminder_time: input.reminderTime,
      p_doctor_id: input.doctorId,
      p_watch_loan: input.watchLoan || null,
      p_patient_code: input.patientCode || null,
    }),
  ) as string;
  const { code } = careData(await supabase.from("rpm_patients").select("code").eq("id", id).single())!;
  return { id, code };
}
