import "server-only";
import { unwrap } from "@/server/patient/context";
import type { createClient } from "@/server/supabase";
import type { CareRules, ClinicSettings } from "@/types/clinic-type";
import { NOTIFICATION_STEPS, TASK_KINDS } from "@/utils/constant";

type Client = Awaited<ReturnType<typeof createClient>>;

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The row the engine reads too, so screens and escalation cannot differ. */
export async function readSettings(supabase: Client): Promise<ClinicSettings> {
  const row = unwrap(await supabase.from("rpm_clinic_settings").select("*").single())!;
  const clock = (value: string) => value.slice(0, 5);
  return {
    workingDays: row.working_days,
    workingStarts: clock(row.working_starts),
    workingEnds: clock(row.working_ends),
    reviewDoctorAt: clock(row.review_doctor_at),
    urgentDoctorMinutes: row.urgent_doctor_minutes,
    urgentOnCallMinutes: row.urgent_on_call_minutes,
    demoUrgentDoctorMinutes: row.demo_urgent_doctor_minutes,
    demoUrgentOnCallMinutes: row.demo_urgent_on_call_minutes,
    urgentReminderMinutes: row.urgent_reminder_minutes,
    syncNudgeHours: row.sync_nudge_hours,
    onCallDayStarts: clock(row.on_call_day_starts),
    ackTargetMinutes: row.ack_target_minutes,
    ackTargetPercent: row.ack_target_percent,
    falseAlarmTargetPercent: row.false_alarm_target_percent,
  };
}

/** From the newest thresholds version, which the engine applies. Nurses and doctors only. */
export async function readCareRules(supabase: Client): Promise<CareRules> {
  const { rules } = unwrap(
    await supabase
      .from("rpm_threshold_versions")
      .select("rules")
      .order("version", { ascending: false })
      .limit(1)
      .single(),
  )!;
  const { baseline, dataGapHours, missedCheckinDays } = rules as {
    baseline: { windowDays: number; minDays: number };
    dataGapHours: number;
    missedCheckinDays: number;
  };
  return { windowDays: baseline.windowDays, minDays: baseline.minDays, dataGapHours, missedCheckinDays };
}

/** "9:00" from "09:00". */
export const shortTime = (value: string) => value.replace(/^0/, "");

/** "11 am" from "11:00". */
export function spokenTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  const clock = hours % 12 || 12;
  return `${minutes ? `${clock}:${String(minutes).padStart(2, "0")}` : clock} ${hours < 12 ? "am" : "pm"}`;
}

/** "Monday to Friday", or the days named when they do not run on. */
export function workingDaysText(days: number[]) {
  const sorted = [...days].sort((a, b) => a - b);
  const names = sorted.map((day) => WEEKDAYS[day - 1]);
  const runsOn = sorted.every((day, i) => !i || day === sorted[i - 1] + 1);
  return runsOn && names.length > 2 ? `${names[0]} to ${names.at(-1)}` : names.join(", ");
}

/** What each escalation step tells the person it reaches, with the clinic's timings. */
export function stepText(step: string, settings: ClinicSettings) {
  if (step === "review_doctor") {
    return `Review alert not acknowledged by ${spokenTime(settings.reviewDoctorAt)}`;
  }
  if (step === "urgent_reminder") {
    return `Your alert is still open ${settings.urgentReminderMinutes} minutes after you acknowledged it`;
  }
  return NOTIFICATION_STEPS[step] ?? "Alert";
}

/** A nurse task in words, with the limits the engine used to open it. */
export function taskText(kind: string, rules: CareRules) {
  if (kind === "data_gap") {
    return `${TASK_KINDS.data_gap} for ${rules.dataGapHours} hours`;
  }
  if (kind === "missed_checkins") {
    return `${TASK_KINDS.missed_checkins} for ${rules.missedCheckinDays} days or more`;
  }
  return TASK_KINDS[kind] ?? "Task";
}
