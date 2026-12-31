import type { TeamData } from "@/types/team-type";
import type { OnCallData, OnCallStaff } from "@/types/on-call-type";
import type { AuditEntry } from "@/utils/mock-data/admin";

export interface AccessProps {
  entries: AuditEntry[];
}

export interface OnCallProps {
  initialData: OnCallData;
}

export interface ShiftFormProps {
  /** The active nurses and doctors. */
  staff: OnCallStaff[];
}

export interface HolidayFormProps {
  /** Today in India, YYYY-MM-DD. */
  today: string;
}

export interface TeamProps {
  initialData: TeamData;
}
