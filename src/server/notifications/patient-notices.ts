import "server-only";
import { readSettings } from "@/server/clinic/settings";
import { unwrap, type PatientContext } from "@/server/patient/context";
import { dayKey, daysAgo, formatDate } from "@/server/patient/dates";
import { NOTIFICATION_CHECKIN_DAYS, NOTIFICATION_LIST_LIMIT, PATIENT_PATH } from "@/utils/constant";
import type { Draft } from "./notification-service";

const HOUR_MS = 3_600_000;

type Link = { linked: boolean; linked_at: string | null; unlinked_at: string | null; last_synced_at: string | null };

const note = (id: string, text: string, time: number, href: string): Draft => ({ id, tone: "info", text, time, href });

/** The first setup step still to do. */
async function setupStep({ supabase, patient }: PatientContext): Promise<Draft> {
  const [consents, health] = await Promise.all([
    supabase.from("rpm_consents").select("kind").eq("patient_id", patient.id).is("withdrawn_at", null),
    supabase.from("rpm_health_profiles").select("patient_id").eq("patient_id", patient.id).maybeSingle(),
  ]);
  let step = { key: "watch", text: "connect your watch", href: PATIENT_PATH.WATCH };
  if (new Set((unwrap(consents) as { kind: string }[]).map((row) => row.kind)).size < 2) {
    step = { key: "consent", text: "give your consent", href: PATIENT_PATH.CONSENT };
  } else if (!patient.gender) {
    step = { key: "details", text: "add your details", href: PATIENT_PATH.DETAILS };
  } else if (!unwrap(health)) {
    step = { key: "health", text: "answer the health questions", href: PATIENT_PATH.HEALTH };
  }
  return note(`setup:${step.key}`, `Finish setting up: ${step.text}.`, Date.parse(patient.created_at), step.href);
}

/** The watch is not connected, or has not sent anything for a while. */
async function watchNotice({ supabase, patient }: PatientContext): Promise<Draft | null> {
  const [linkRow, dayRow] = await Promise.all([
    supabase
      .from("rpm_watch_links")
      .select("linked, linked_at, unlinked_at, last_synced_at")
      .eq("patient_id", patient.id)
      .maybeSingle(),
    supabase
      .from("rpm_watch_daily")
      .select("day")
      .eq("patient_id", patient.id)
      .order("day", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const link = unwrap(linkRow) as Link | null;
  const lastDay = unwrap(dayRow) as { day: string } | null;
  if (!link?.linked) {
    const since = Date.parse(link?.unlinked_at ?? patient.setup_completed_at);
    return note(`watch:${since}`, "Your watch is not connected.", since, PATIENT_PATH.LINK_WATCH);
  }
  // As the engine decides it (`private.add_tasks`): the last sync, else the end of the last day with readings.
  const dayEnd = lastDay ? Date.parse(`${lastDay.day}T00:00:00+05:30`) + 24 * HOUR_MS : 0;
  const synced = link.last_synced_at ? Date.parse(link.last_synced_at) : dayEnd;
  const since = Math.max(synced, link.linked_at ? Date.parse(link.linked_at) : 0);
  const due = since + (await readSettings(supabase)).syncNudgeHours * HOUR_MS;
  if (!since || due > Date.now()) {
    return null;
  }
  return note(`sync:${since}`, "Open the Garmin Connect app to sync your watch.", due, PATIENT_PATH.HOME);
}

/** A patient's own events. Plain words only: nothing here says how they are doing. */
export async function patientNotices(context: PatientContext): Promise<Draft[]> {
  const { supabase, patient } = context;
  if (!patient.setup_completed_at) {
    return [await setupStep(context)];
  }
  const [checkins, watch] = await Promise.all([
    supabase
      .from("rpm_checkins")
      .select("id, created_at")
      .eq("patient_id", patient.id)
      .gte("created_at", `${daysAgo(NOTIFICATION_CHECKIN_DAYS - 1)}T00:00:00+05:30`)
      .order("created_at", { ascending: false })
      .limit(NOTIFICATION_LIST_LIMIT),
    watchNotice(context),
  ]);
  const rows = unwrap(checkins) as { id: string; created_at: string }[];
  const notices = rows.map((row) =>
    note(`checkin:${row.id}`, "Your check-in was received.", Date.parse(row.created_at), PATIENT_PATH.PROGRESS),
  );

  const today = daysAgo(0);
  const due = Date.parse(`${today}T${patient.reminder_time.slice(0, 5)}:00+05:30`);
  if (Date.now() >= due && !rows.some((row) => dayKey(new Date(row.created_at)) === today)) {
    const label = formatDate(new Date(due), { day: "numeric", month: "long" });
    notices.push(note(`due:${today}`, `Your check-in for ${label} is waiting.`, due, PATIENT_PATH.CHECKIN));
  }
  return watch ? [...notices, watch] : notices;
}
