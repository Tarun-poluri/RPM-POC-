import "server-only";
import { careData, formatWhen } from "@/server/care/context";
import { AppError } from "@/server/errors/app-error";
import { requireStaff } from "@/server/staff/context";
import type { NotificationData } from "@/types/notification-type";
import { NOTIFICATION_LIST_LIMIT, NOTIFICATION_STEPS } from "@/utils/constant";

type Row = {
  id: string;
  step: string;
  patient_code: string;
  created_at: string;
  /** Null when row-level security hides the patient from the reader. */
  rpm_patients: { id: string } | null;
  alert_id: string;
  rpm_alerts: { level: "urgent" | "review" } | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The caller's unread notices. Row-level security returns their own only. */
export async function listNotifications(): Promise<NotificationData> {
  const { supabase } = await requireStaff();
  const result = await supabase
    .from("rpm_notifications")
    .select("id, step, patient_code, created_at, alert_id, rpm_patients(id), rpm_alerts(level)", { count: "exact" })
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATION_LIST_LIMIT);
  const rows = careData(result) as unknown as Row[];

  return {
    items: rows.map((row) => ({
      id: row.id,
      level: row.rpm_alerts?.level ?? (row.step.startsWith("urgent") ? "urgent" : "review"),
      text: `${NOTIFICATION_STEPS[row.step] ?? "Alert"}: ${row.patient_code}`,
      at: formatWhen(row.created_at),
      alertId: row.rpm_patients ? row.alert_id : null,
    })),
    unread: result.count ?? rows.length,
    fetchedAt: Date.now(),
  };
}

export async function readNotifications(ids: unknown): Promise<NotificationData> {
  const isList = Array.isArray(ids) && ids.length > 0 && ids.length <= NOTIFICATION_LIST_LIMIT;
  if (!isList || !ids.every((id) => typeof id === "string" && UUID.test(id))) {
    throw new AppError(400, "Choose the notices to mark as read.");
  }
  const { supabase } = await requireStaff();
  careData(await supabase.rpc("rpm_read_notifications", { p_ids: ids }));
  return listNotifications();
}
