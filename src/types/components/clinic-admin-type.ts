import type { TeamData } from "@/types/team-type";
import type { AuditEntry, Shift } from "@/utils/mock-data/admin";
import type { KeyValue } from "@/types/ui-type";

export interface AccessProps {
  entries: AuditEntry[];
}

export interface OnCallProps {
  shifts: Shift[];
  doctors: string[];
  holidays: KeyValue[];
}

export interface TeamProps {
  initialData: TeamData;
}
