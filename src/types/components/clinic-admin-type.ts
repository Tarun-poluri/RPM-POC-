import type { CareTeam, TeamData } from "@/types/team-type";
import type { OnCallData, OnCallStaff } from "@/types/on-call-type";
import type { AuditData } from "@/types/audit-type";

export interface AccessProps {
  initialData: AuditData;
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

export interface ClinicEmailFormProps {
  team: CareTeam;
}
