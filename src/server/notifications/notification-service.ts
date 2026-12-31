import "server-only";
import { careData, formatWhen } from "@/server/care/context";
import { readCareRules, readSettings, stepText, taskText } from "@/server/clinic/settings";
import { AppError } from "@/server/errors/app-error";
import { requirePatient, unwrap } from "@/server/patient/context";
import { requireClinician, requirePlatformAdmin, requireStaff } from "@/server/staff/context";
import { getOnCall } from "@/server/staff/on-call-service";
import { createClient } from "@/server/supabase";
import type { Notice, NotificationData } from "@/types/notification-type";
import {
  CLINIC_ADMIN_PATH,
  DOCTOR_PATH,
  MESSAGE_CHANNELS,
  NOTIFICATION_LIST_LIMIT,
  NOTIFICATION_READ_LIMIT,
  NURSE_PATH,
  PLATFORM_ADMIN_PATH,
  alertPath,
  patientPath,
} from "@/utils/constant";
import { patientNotices } from "./patient-notices";

type Client = Awaited<ReturnType<typeof createClient>>;

/** A notice before it is known whether it was read. `time` orders the list. */
export type Draft = Omit<Notice, "isRead" | "at"> & { time: number; at?: string };

type Feed = {
  supabase: Client;
  userId: string;
  /** Worked out from other records; read marks are in `rpm_notice_reads`. */
  derived: Draft[];
  /** Staff alert notices, the newest, read or not. */
  alerts: (Draft & { isRead: boolean })[];
  /** Every unread alert notice, listed or not. */
  unreadAlerts: string[];
};

const ALERT_PREFIX = "alert:";
const ID = /^[a-z-]+:[0-9a-zA-Z:.+-]{1,90}$/;

type AlertNoticeRow = {
  id: string;
  step: string;
  patient_code: string;
  created_at: string;
  read_at: string | null;
  /** Null when row-level security hides the patient from the reader. */
  rpm_patients: { id: string } | null;
  alert_id: string;
  rpm_alerts: { level: "urgent" | "review" } | null;
};

type TaskRow = {
  id: string;
  kind: string;
  created_at: string;
  patient_id: string;
  rpm_patients: { code: string } | null;
};

/** A nurse's or doctor's alert notices, and the care team's open tasks. */
async function clinicianNotices(): Promise<Pick<Feed, "supabase" | "derived" | "alerts" | "unreadAlerts">> {
  const { supabase, member } = await requireClinician();
  const patients = member.role === "doctor" ? DOCTOR_PATH.PATIENTS : NURSE_PATH.PATIENTS;
  const [settings, rules] = await Promise.all([readSettings(supabase), readCareRules(supabase)]);
  const [newest, unread, tasks] = await Promise.all([
    supabase
      .from("rpm_notifications")
      .select("id, step, patient_code, created_at, read_at, alert_id, rpm_patients(id), rpm_alerts(level)")
      .order("created_at", { ascending: false })
      .limit(NOTIFICATION_LIST_LIMIT),
    supabase.from("rpm_notifications").select("id").is("read_at", null).limit(NOTIFICATION_READ_LIMIT),
    supabase
      .from("rpm_tasks")
      .select("id, kind, created_at, patient_id, rpm_patients(code)")
      .is("closed_at", null)
      .order("created_at", { ascending: false })
      .limit(NOTIFICATION_READ_LIMIT),
  ]);

  return {
    supabase,
    alerts: (careData(newest) as unknown as AlertNoticeRow[]).map((row) => ({
      id: `${ALERT_PREFIX}${row.id}`,
      tone: row.rpm_alerts?.level ?? (row.step.startsWith("urgent") ? "urgent" : "review"),
      text: `${stepText(row.step, settings)}: ${row.patient_code}`,
      time: Date.parse(row.created_at),
      href: row.rpm_patients ? alertPath(patients, row.alert_id) : null,
      isRead: row.read_at !== null,
    })),
    unreadAlerts: (careData(unread) as { id: string }[]).map((row) => `${ALERT_PREFIX}${row.id}`),
    derived: (careData(tasks) as unknown as TaskRow[]).map((row) => ({
      id: `task:${row.id}`,
      tone: "info",
      text: `${taskText(row.kind, rules)}: ${row.rpm_patients?.code ?? "a patient"}`,
      time: Date.parse(row.created_at),
      href: patientPath(patients, row.patient_id),
    })),
  };
}

/** Rota days with nobody on call, and care teams patients cannot write to. No clinical data. */
async function clinicAdminNotices() {
  const onCall = await getOnCall();
  const { supabase } = await requireStaff();
  const teams = unwrap(
    await supabase.from("rpm_care_teams").select("id, name, clinic_email, created_at").order("name"),
  ) as { id: string; name: string; clinic_email: string | null; created_at: string }[];

  const gaps: Draft[] = onCall.days
    .filter((day) => day.gaps.length)
    .map((day, index) => ({
      id: `on-call:${day.day}`,
      tone: day.isToday ? "urgent" : "review",
      text: `Nobody is on call on ${day.label}: ${day.gaps.join(", ")}`,
      // True now, so listed first, the soonest day at the top.
      time: onCall.fetchedAt - index,
      at: day.isToday ? "Today" : day.label,
      href: CLINIC_ADMIN_PATH.ON_CALL,
    }));
  const noEmail: Draft[] = teams
    .filter((team) => !team.clinic_email)
    .map((team) => ({
      id: `clinic-email:${team.id}`,
      tone: "info",
      text: `${team.name} has no clinic email, so its patients cannot write to it.`,
      time: Date.parse(team.created_at),
      href: CLINIC_ADMIN_PATH.HOME,
    }));
  return { supabase, derived: [...gaps, ...noEmail] };
}

/** Failed messages and missed engine heartbeats. No clinical data. */
async function platformNotices() {
  const { supabase } = await requirePlatformAdmin();
  const [failed, alarms] = await Promise.all([
    supabase.rpc("rpm_failed_messages"),
    supabase
      .from("rpm_engine_alarms")
      .select("id, raised_at")
      .order("raised_at", { ascending: false })
      .limit(NOTIFICATION_LIST_LIMIT),
  ]);
  const messages = careData(failed) as {
    id: string;
    patient_code: string;
    channel: string;
    attempts: number;
    created_at: string;
  }[];
  const derived: Draft[] = [
    ...messages
      // A channel no longer used cannot be retried, so the Status screen leaves it out too.
      .filter((row) => row.channel in MESSAGE_CHANNELS)
      .map((row) => ({
        id: `message:${row.id}:${row.attempts}`,
        tone: "review" as const,
        text: `${MESSAGE_CHANNELS[row.channel]} to patient code ${row.patient_code} failed.`,
        time: Date.parse(row.created_at),
        href: PLATFORM_ADMIN_PATH.HOME,
      })),
    ...(careData(alarms) as { id: string; raised_at: string }[]).map((row) => ({
      id: `alarm:${row.id}`,
      tone: "urgent" as const,
      text: "The alert engine missed its heartbeat.",
      time: Date.parse(row.raised_at),
      href: PLATFORM_ADMIN_PATH.HOME,
    })),
  ];
  return { supabase, derived };
}

/** The caller's notices by role. Every read uses their session, so row-level security picks the rows. */
async function readFeed(): Promise<Feed> {
  // The verified token names the role; each branch then checks the account's record itself.
  const session = await createClient();
  const { data } = await session.auth.getUser();
  if (!data.user) {
    throw new AppError(401, "Please sign in again.");
  }
  const userId = data.user.id;
  const none = { userId, alerts: [], unreadAlerts: [] };

  if (data.user.app_metadata?.role === "patient") {
    const context = await requirePatient();
    return { ...none, supabase: context.supabase, derived: await patientNotices(context) };
  }
  const { member } = await requireStaff();
  if (member.role === "clinic_admin") {
    return { ...none, ...(await clinicAdminNotices()) };
  }
  if (member.role === "platform_admin") {
    return { ...none, ...(await platformNotices()) };
  }
  return { userId, ...(await clinicianNotices()) };
}

/** The ids among `drafts` that the caller has read. */
async function readKeys({ supabase, derived }: Feed) {
  if (!derived.length) {
    return new Set<string>();
  }
  const rows = unwrap(
    await supabase
      .from("rpm_notice_reads")
      .select("key")
      .in(
        "key",
        derived.map((draft) => draft.id),
      ),
  ) as { key: string }[];
  return new Set(rows.map((row) => row.key));
}

function toData(feed: Feed, read: Set<string>): NotificationData {
  const derived = feed.derived.map((draft) => ({ ...draft, isRead: read.has(draft.id) }));
  const newestFirst = (a: Draft, b: Draft) => b.time - a.time;
  const items = [...feed.alerts, ...derived.sort(newestFirst).slice(0, NOTIFICATION_LIST_LIMIT)]
    .sort(newestFirst)
    .map(({ time, at, ...notice }) => ({ ...notice, at: at ?? formatWhen(new Date(time).toISOString()) }));

  return {
    items,
    unread: feed.unreadAlerts.length + derived.filter((draft) => !draft.isRead).length,
    fetchedAt: Date.now(),
  };
}

export async function listNotifications(): Promise<NotificationData> {
  const feed = await readFeed();
  return toData(feed, await readKeys(feed));
}

/** Marks the named notices, or all of them, as read. An id that is not the caller's is ignored. */
export async function readNotifications(body: Record<string, unknown>): Promise<NotificationData> {
  const { ids, all } = body;
  const isList =
    Array.isArray(ids) &&
    ids.length > 0 &&
    ids.length <= NOTIFICATION_READ_LIMIT &&
    ids.every((id) => typeof id === "string" && ID.test(id));
  if (all !== true && !isList) {
    throw new AppError(400, "Choose the notices to mark as read.");
  }
  const feed = await readFeed();
  const read = await readKeys(feed);
  const isWanted = (id: string) => all === true || (ids as string[]).includes(id);

  const alerts = feed.unreadAlerts.filter(isWanted);
  if (alerts.length) {
    careData(
      await feed.supabase.rpc("rpm_read_notifications", { p_ids: alerts.map((id) => id.slice(ALERT_PREFIX.length)) }),
    );
  }
  const keys = feed.derived.map((draft) => draft.id).filter((id) => isWanted(id) && !read.has(id));
  if (keys.length) {
    unwrap(
      await feed.supabase.from("rpm_notice_reads").upsert(
        keys.map((key) => ({ user_id: feed.userId, key })),
        { onConflict: "user_id,key", ignoreDuplicates: true },
      ),
    );
  }
  return listNotifications();
}
