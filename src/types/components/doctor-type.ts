import type { QueueItem } from "@/utils/mock-data/staff";

export interface DoctorAlertProps {
  outcomes: string[];
}

export type LimitRow = {
  measure: string;
  source: string;
  clinicDefault: string;
  custom?: { above: number; days: number };
};

export interface DoctorTodayProps {
  needsYou: QueueItem[];
  reviews: QueueItem[];
  stats: { label: string; value: string; note?: string }[];
}
