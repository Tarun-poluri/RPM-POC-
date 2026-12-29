import type { URGENT_ALERT, QueueGroup } from "@/utils/mock-data/staff";
import type { Trend } from "@/types/ui-type";

export interface NurseAlertProps {
  alert: typeof URGENT_ALERT;
  trends: Trend[];
  outcomes: string[];
}

export interface NurseTodayProps {
  queue: QueueGroup[];
}
